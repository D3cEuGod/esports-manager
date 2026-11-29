# 经典模式数据合成：rosters2013.txt + debuts.txt + debuts_west.json + transfers.txt + years.json + champ_release.json -> classic.json
# 由 build_web.py 自动调用；也可单独运行：python data/classic/build_classic.py
import os, json, glob

here = os.path.dirname(os.path.abspath(__file__))
data_dir = os.path.dirname(here)
ROLES = {'TOP', 'JUG', 'MID', 'ADC', 'SUP'}


def parse_player(tok):
    parts = tok.split()
    if len(parts) < 5 or parts[1] not in ROLES:
        return None
    p = {'id': parts[0].replace('_', ' '), 'role': parts[1],
         'birth': None if parts[2] == '?' else int(parts[2]),
         'rating': int(parts[3]), 'peak': int(parts[4])}
    for extra in parts[5:]:
        if extra == 'sub':
            p['sub'] = True
        elif extra.startswith('nat='):
            p['nat'] = extra[4:]
    return p


def lines(path, inline_comment=False):
    for raw in open(path, encoding='utf-8'):
        s = raw.strip()
        if not s or s.startswith('#'):
            continue
        if inline_comment:
            s = s.split('#', 1)[0].strip()
        if s:
            yield s


def boost_kr_2013(p, reg, tier):
    # 2013 名单：LCK 队伍按 tier 加成，非 LCK 的 nat=KR 同样 +3；每人只加一次
    if reg == 'LCK':
        bonus = 3 if tier <= 2 else 2
    elif p.get('nat') == 'KR':
        bonus = 3
    else:
        return
    p['rating'] = min(98, p['rating'] + bonus)
    p['peak'] = min(98, max(p['peak'] + 1, p['rating']))


def boost_kr_debut(d):
    # 新人：赛区是 LCK 或 nat=KR 的，出道能力 +3，巅峰 +2（上限 98）；每人只加一次
    if d.get('region') == 'LCK' or d.get('nat') == 'KR':
        d['rating'] = min(98, d['rating'] + 3)
        d['peak'] = min(98, max(d['peak'] + 2, d['rating']))


def validate_transfers(start, debuts, years, transfers):
    # 校验所有真实转会的选手 ID、出道年份以及目标年份的队伍简称（含历史改名）
    player_year = {}
    for v in start.values():
        for t in v['teams']:
            for p in t['players']:
                player_year[p['id'].lower()] = 2013
    for d in debuts:
        player_year.setdefault(str(d['id']).lower(), int(d['year']))

    # 按 years.json 推演每年各赛区活跃队伍（含 aliases）
    teams = []
    for reg, v in start.items():
        for t in v['teams']:
            teams.append({'short': t['short'], 'region': reg, 'aliases': [], 'defunct': False})

    def find_team(short, regs=None, use_aliases=False):
        cand = [t for t in teams if not t['defunct'] and (regs is None or t['region'] in regs)]
        for t in cand:
            if t['short'] == short:
                return t
        if use_aliases:
            for t in cand:
                if short in t['aliases']:
                    return t
        return None

    def rename_team(t, new_short):
        if new_short and new_short != t['short']:
            if t['short'] not in t['aliases']:
                t['aliases'].append(t['short'])
            t['short'] = new_short

    by_year = {}
    for tr in transfers:
        by_year.setdefault(tr['year'], []).append(tr)

    missing_players, missing_teams = [], []
    all_years = sorted({int(y) for y in years.keys()} | set(by_year.keys()))
    for y in all_years:
        cy = years.get(str(y), {})
        for old_short, d in (cy.get('renames') or {}).items():
            t = find_team(old_short)
            if t:
                rename_team(t, d.get('short'))
        for reg, spec in (cy.get('regions') or {}).items():
            lst = spec['teams'] if isinstance(spec, dict) else spec
            regs = ['LPL', 'LSPL'] if reg == 'LPL' else [reg]
            keep = set()
            for d in lst:
                t = find_team(d['short'], regs)
                if not t and d.get('from'):
                    t = find_team(d['from'], None if d.get('anyRegion') else regs)
                    if t:
                        rename_team(t, d['short'])
                if not t:
                    t = {'short': d['short'], 'region': reg, 'aliases': [], 'defunct': False}
                    teams.append(t)
                t['region'] = reg
                keep.add(id(t))
            for t in teams:
                if not t['defunct'] and t['region'] == reg and id(t) not in keep:
                    if reg == 'LPL' and (not isinstance(spec, dict) or spec.get('toLSPL', True)):
                        t['region'] = 'LSPL'
                    else:
                        t['defunct'] = True
                        t['region'] = 'DEFUNCT'
        for short in cy.get('lplExits') or []:
            t = find_team(short, ['LPL', 'LSPL'])
            if t:
                t['defunct'] = True
                t['region'] = 'DEFUNCT'
        for d in cy.get('lplEntrants') or []:
            t = find_team(d['short'], ['LPL', 'LSPL'])
            if not t:
                teams.append({'short': d['short'], 'region': 'LPL', 'aliases': [], 'defunct': False})
            else:
                t['region'] = 'LPL'

        for tr in by_year.get(y, []):
            regs = ['LPL', 'LSPL'] if tr['region'] == 'LPL' else [tr['region']]
            if not find_team(tr['team'], regs, use_aliases=True):
                missing_teams.append(f"{y} {tr['region']} {tr['team']}")
            for pid in tr['players']:
                dy = player_year.get(pid.lower())
                if dy is None:
                    missing_players.append(f"{y} {tr['team']}: {pid} (not found)")
                elif dy > y:
                    missing_players.append(f"{y} {tr['team']}: {pid} (debut {dy} > {y})")
    return missing_teams, missing_players


def build():
    start, seen = {}, set()
    reg = None
    for s in lines(os.path.join(here, 'rosters2013.txt')):
        if s.startswith('@'):
            reg = s[1:]
            start.setdefault(reg, {'teams': []})
            continue
        short, name, cn, tier_str, plist = (s.split('|') + [''] * 5)[:5]
        tier = int(tier_str or 3)
        players = []
        for tok in plist.split(';'):
            p = parse_player(tok.strip()) if tok.strip() else None
            if not p:
                continue
            key = p['id'].lower()
            if key in seen:
                continue
            seen.add(key)
            boost_kr_2013(p, reg, tier)
            players.append(p)
        start[reg]['teams'].append({'short': short, 'name': name, 'cn': cn or name, 'tier': tier, 'players': players})

    debuts, dseen = [], set(seen)
    for s in lines(os.path.join(here, 'debuts.txt')):
        head, plist = s.split('|', 1)
        year, region, team = head.split()
        for tok in plist.split(';'):
            p = parse_player(tok.strip())
            if not p or p['id'].lower() in dseen:
                continue
            dseen.add(p['id'].lower())
            p.update({'year': int(year), 'region': region, 'team': team})
            boost_kr_debut(p)
            debuts.append(p)
    wp = os.path.join(here, 'debuts_west.json')
    if os.path.exists(wp):
        for d in json.load(open(wp, encoding='utf-8')):
            if d.get('role') not in ROLES or str(d['id']).lower() in dseen:
                continue
            dseen.add(str(d['id']).lower())
            entry = {'id': d['id'], 'role': d['role'], 'birth': d.get('birthYear'), 'rating': int(d.get('rating') or 66),
                     'peak': int(d.get('peak') or d.get('rating') or 66), 'nat': d.get('nat'), 'year': int(d['debutYear']),
                     'region': d['region'], 'team': d.get('team')}
            boost_kr_debut(entry)
            debuts.append(entry)
    debuts.sort(key=lambda d: (d['year'], d['region']))

    transfers = []
    tp = os.path.join(here, 'transfers.txt')
    if os.path.exists(tp):
        for s in lines(tp, inline_comment=True):
            head, plist = s.split('|', 1)
            year, region, team = head.split()
            pids = [tok.replace('_', ' ') for tok in plist.split() if tok.strip()]
            if pids:
                transfers.append({'year': int(year), 'region': region, 'team': team, 'players': pids})
    transfers.sort(key=lambda x: (x['year'], x['region'], x['team']))

    years = json.load(open(os.path.join(here, 'years.json'), encoding='utf-8'))['years']
    # 2026 起与现行名单对齐：各赛区队伍名单取 data/*.json（LCP 在 2025 年改名时就对齐）
    current = {}
    for f in sorted(glob.glob(os.path.join(data_dir, '*.json'))):
        j = json.load(open(f, encoding='utf-8'))
        if 'region' in j and 'teams' in j:
            current[j['region']] = [{'short': t['short'], 'name': t['name'], 'cn': t.get('cn') or t['name']} for t in j['teams']]
    y26 = years.setdefault('2026', {})
    y26.setdefault('regions', {})
    for r, lst in current.items():
        if r == 'LCP':
            years.setdefault('2025', {}).setdefault('regions', {})['LCP'] = lst
        else:
            y26['regions'].setdefault(r, lst)

    missing_teams, missing_players = validate_transfers(start, debuts, years, transfers)
    if missing_teams or missing_players:
        print('[classic] transfers 校验发现缺失：',
              'missing_teams=', missing_teams,
              'missing_players=', missing_players)

    champ = json.load(open(os.path.join(here, 'champ_release.json'), encoding='utf-8'))
    out = {'start': start, 'debuts': debuts, 'transfers': transfers, 'years': years, 'champRelease': champ}
    json.dump(out, open(os.path.join(here, 'classic.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    return out


if __name__ == '__main__':
    o = build()
    print('2013 teams', {r: len(v['teams']) for r, v in o['start'].items()},
          'players', sum(len(t['players']) for v in o['start'].values() for t in v['teams']),
          'debuts', len(o['debuts']),
          'transfers', len(o['transfers']),
          'transfer_moves', sum(len(x['players']) for x in o['transfers']))
