# 经典模式数据合成：rosters2013.txt + debuts.txt + debuts_west.json + years.json + champ_release.json -> classic.json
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


def lines(path):
    for raw in open(path, encoding='utf-8'):
        s = raw.strip()
        if s and not s.startswith('#'):
            yield s


def build():
    start, seen = {}, set()
    reg = None
    for s in lines(os.path.join(here, 'rosters2013.txt')):
        if s.startswith('@'):
            reg = s[1:]
            start.setdefault(reg, {'teams': []})
            continue
        short, name, cn, tier, plist = (s.split('|') + [''] * 5)[:5]
        players = []
        for tok in plist.split(';'):
            p = parse_player(tok.strip()) if tok.strip() else None
            if not p:
                continue
            key = p['id'].lower()
            if key in seen:
                continue
            seen.add(key)
            players.append(p)
        start[reg]['teams'].append({'short': short, 'name': name, 'cn': cn or name, 'tier': int(tier or 3), 'players': players})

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
            debuts.append(p)
    wp = os.path.join(here, 'debuts_west.json')
    if os.path.exists(wp):
        for d in json.load(open(wp, encoding='utf-8')):
            if d.get('role') not in ROLES or str(d['id']).lower() in dseen:
                continue
            dseen.add(str(d['id']).lower())
            debuts.append({'id': d['id'], 'role': d['role'], 'birth': d.get('birthYear'), 'rating': int(d.get('rating') or 66),
                           'peak': int(d.get('peak') or d.get('rating') or 66), 'nat': d.get('nat'), 'year': int(d['debutYear']),
                           'region': d['region'], 'team': d.get('team')})
    debuts.sort(key=lambda d: (d['year'], d['region']))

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
    champ = json.load(open(os.path.join(here, 'champ_release.json'), encoding='utf-8'))
    out = {'start': start, 'debuts': debuts, 'years': years, 'champRelease': champ}
    json.dump(out, open(os.path.join(here, 'classic.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    return out


if __name__ == '__main__':
    o = build()
    print('2013 teams', {r: len(v['teams']) for r, v in o['start'].items()},
          'players', sum(len(t['players']) for v in o['start'].values() for t in v['teams']),
          'debuts', len(o['debuts']))
