// 经典模式（2013 起）全流程测试：node tests/classic.js（先运行 python build_web.py）
// 自动模拟 2013 → 2027，校验每年 LPL 队伍数、国际赛事出现年份、英雄上线年份、真实新人、退役池与复出、降级换队。
const { load } = require('./harness.js');
const SEED = +(process.env.SEED || 20131101);
let _s = SEED >>> 0;
Math.random = () => { _s = (_s + 0x6D2B79F5) >>> 0; let t = _s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const run = load();
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('  ✗ ' + m); } else console.log('  ✓ ' + m); return c; };

run(`newClassicGame('OMG')`);
ok(run(`S.year===2013 && !!S.classic && T(S.user).short==='OMG'`), '2013 开档，执掌 OMG');
ok(run(`S.lplOrder.length`) === 8, '2013 LPL 8 支队伍');
ok(run(`!CH["Kai'Sa"] && !CH['Jinx']===false`), '2013 没有卡莎，有金克丝');
ok(run(`!S.events.some(e=>e.type==='msi')`), '2013 没有 MSI');
ok(run(`Object.values(S.players).some(p=>p.tag==='Faker' && T(p.team)?.region==='LCK')`), 'Faker 在 2013 韩国赛区');

// 韩国选手能力校准 & debuts 数据校正断言
const krCheck = run(`(function(){
  const faker = Object.values(S.players).find(p=>p.tag==='Faker');
  const avg = reg => {
    const ps = Object.values(S.teams).filter(t=>t.region===reg).flatMap(t=>starters(t.key));
    return ps.reduce((s,p)=>s+p.rating, 0) / ps.length;
  };
  const deb = CLASSIC.debuts || [];
  return {
    fakerRating: faker?.rating,
    lckAvg: avg('LCK'), lplAvg: avg('LPL'),
    showmakerYear: deb.find(d=>d.id==='ShowMaker')?.year,
    ningBirth: deb.find(d=>d.id==='Ning')?.birth,
    kaiwing2020: deb.some(d=>d.id==='Kaiwing' && d.year===2020),
    kaiwing2015: deb.some(d=>d.id==='Kaiwing' && d.year===2015 && d.team==='HKE'),
    canna2020: deb.some(d=>d.id==='Canna' && d.year===2020 && d.team==='T1'),
  };
})()`);
ok(krCheck.fakerRating >= 94, `Faker 2013 能力 ≥ 94（实际 ${krCheck.fakerRating}）`);
ok(krCheck.lckAvg - krCheck.lplAvg >= 2, `2013 LCK 首发均分高于 LPL 至少 2 点（LCK ${krCheck.lckAvg.toFixed(2)} vs LPL ${krCheck.lplAvg.toFixed(2)}）`);
ok(krCheck.showmakerYear === 2019, `ShowMaker 的 debutYear 是 2019（实际 ${krCheck.showmakerYear}）`);
ok(krCheck.ningBirth === 1998, `Ning 的出生年是 1998（实际 ${krCheck.ningBirth}）`);
ok(!krCheck.kaiwing2020 && krCheck.kaiwing2015, '不存在 Kaiwing 的 2020 新人记录，已修正为 2015 HKE');
ok(krCheck.canna2020, 'Canna 为 2020 T1 真实新人');

const EXPECT_LPL = { 2014: 8, 2015: 12, 2016: 12, 2017: 12, 2018: 14, 2019: 16, 2020: 17, 2021: 17, 2024: 17, 2025: 16, 2026: 14 };
const seen = {};
const transferChecks = {};
for (let y = 2013; y <= 2026; y++) {
  const r = run(`(function(){
    const log=[]; let guard=0;
    while(guard++<200){
      const ev=curEvent();
      if(isRosterSetup(ev)){ autoLineup(S.user); finishRosterSetup(); continue; }
      if(ev.type==='window'){ ev.done=true; advanceEvent(); continue; }
      if(ev.type==='off'){ finishOffseason(); break; }
      startEvent();
      let n=0; while(!ev.done && n++<6000){ const it=nextReadyMatch(); if(!it) break; simSeries(it.m,false); afterMatch(it.st,it.m); }
      if(!ev.done) return {stuck: ev.type+' si='+ev.si+' phase='+(ev.res&&ev.res.phase)};
      log.push({type:ev.type, name:eventInfo(ev).name, champ:ev.res.champ||null});
      advanceEvent();
    }
    const teamOf = tag => { const p=Object.values(S.players).find(x=>x.real && x.tag===tag); return p && p.team ? T(p.team)?.short : null; };
    return {log, year:S.year, lpl:S.lplOrder.length, lplReal:Object.values(S.teams).filter(t=>t.region==='LPL').length,
      types:S.events.map(e=>e.type), kaisa:!!CH["Kai'Sa"], pool:retiredPool().length,
      deftTeam:teamOf('Deft'), crispTeam:teamOf('Crisp'), scoutTeam:teamOf('Scout'),
      uziOnUser:Object.values(S.players).some(p=>p.real && p.tag==='Uzi' && p.team===S.user),
      uziHintNews:S.news.some(n=>n.y===S.year && /现实中.*Uzi.*加盟了你的队伍/.test(n.t)),
      aliasRng:classicFindTeam('SHR',['LPL','LSPL'])?.short || null};
  })()`);
  if (!ok(!r.stuck, `${y} 赛季全部赛事跑完${r.stuck ? '（卡在 ' + r.stuck + '）' : ''}`)) break;
  seen[y] = r.log;
  const ny = r.year;
  if (EXPECT_LPL[ny]) ok(r.lpl === EXPECT_LPL[ny] && r.lplReal === EXPECT_LPL[ny], `${ny} LPL ${EXPECT_LPL[ny]} 支队伍（实际 ${r.lpl}/${r.lplReal}）`);
  if (ny === 2015) {
    transferChecks.deft2015 = r.deftTeam;
    transferChecks.uziOnUser2015 = r.uziOnUser;
    transferChecks.uziHint2015 = r.uziHintNews;
    transferChecks.aliasRng2015 = r.aliasRng;
  }
  if (ny === 2017) transferChecks.scout2017 = r.scoutTeam;
  if (ny === 2018) transferChecks.crisp2018 = r.crispTeam;
  if (ny === 2017) ok(!r.kaisa, '2017 还没有卡莎');
  if (ny === 2018) ok(r.kaisa, '2018 卡莎上线');
  if (ny === 2015) ok(r.types.includes('msi'), '2015 起有 MSI');
  if (ny === 2018) ok(!r.types.includes('c_promo'), '2018 联盟化后没有升降级赛');
  if (ny === 2024) ok(r.types.includes('ewc') && !r.types.includes('fst'), '2024 有 EWC、没有先锋赛');
  if (ny === 2025) ok(r.types.includes('fst') && r.types.filter(t => /^lpl_s/.test(t)).length === 3, '2025 起先锋赛 + LPL 三赛段');
}
ok((seen[2020] || []).some(e => e.type === 'msi' && /MSC/.test(e.name)), '2020 季中赛叫 MSC');
ok(!(seen[2013] || []).some(e => e.type === 'msi') && !(seen[2014] || []).some(e => e.type === 'msi'), '2013–2014 没有 MSI');
ok(transferChecks.deft2015 === 'EDG', `2015 赛季开始时 Deft 在 EDG（实际 ${transferChecks.deft2015}）`);
ok(!transferChecks.uziOnUser2015 && transferChecks.uziHint2015, '2015 真实转会不强塞玩家队（OMG）并发出提示新闻');
ok(transferChecks.aliasRng2015 === 'RNG', `aliases 历史简称查找生效（SHR → ${transferChecks.aliasRng2015}）`);
ok(transferChecks.scout2017 === 'EDG', `2017 赛季开始时 Scout 在 EDG（实际 ${transferChecks.scout2017}）`);
ok(transferChecks.crisp2018 === 'FPX', `2018 赛季（FPX 建队）开始时 Crisp 在 FPX（实际 ${transferChecks.crisp2018}）`);

// 真实新人与 2025 起随机新秀
ok(run(`Object.values(S.players).some(p=>p.tag==='Chovy' && p.real && p.debutYear===2018)`), 'Chovy 在 2018 年作为真实新人登场');
ok(run(`Object.values(S.players).some(p=>p.tag==='ShowMaker' && p.real && p.debutYear===2019)`), 'ShowMaker 在 2019 年作为真实新人登场');
ok(run(`Object.values(S.players).some(p=>p.tag==='Ning' && p.real && (S.year-p.age)===1998)`), 'Ning 游戏内年龄对应 1998 年出生');
ok(run(`!Object.values(S.players).some(p=>p.tag==='Kaiwing' && p.debutYear===2020)`), '不存在 2020 年出道的 Kaiwing');
ok(run(`Object.values(S.players).filter(p=>p.real && p.debutYear>2024).length===0`), '2025 年后没有真实新人');
ok(run(`Object.values(S.players).filter(p=>!p.real && p.age<=20 && !p.retired).length>0`), '2025 年后有随机新秀');

// 退役池：一整个赛年没人签就退役；可以签回复出，能力 -3
ok(run(`retiredPool().length>0`), '退役池里有人');
const cb = run(`(function(){ const me=T(S.user); while(me.roster.length>=ROSTER_MAX){ const p=P(me.roster.at(-1)); me.roster.pop(); p.team=null; }
  const p=retiredPool().sort((a,b)=>b.rating-a.rating)[0]; const before=p.rating; const r=classicComeback(p.pid, S.user);
  return {ok:r.ok, d:before-p.rating, team:p.team, retired:p.retired}; })()`);
ok(cb.ok && cb.d === 3 && cb.team === run('S.user') && !cb.retired, `退役池复出成功并扣 3 点能力（${JSON.stringify(cb)}）`);
ok(run(`(function(){ const p=Object.values(S.players).find(p=>p.retired && !p.retirePool && !p.legend); return !p || !classicComeback(p.pid, S.user).ok; })()`), '彻底退役的选手不能复出');

// 玩家选 RNG 前身（2013 用 RYL 开档）：2014 年 Xiaohu、Mlxg 出道后等待玩家决定去留（带 homeTeam，不被 AI 签走）；
// 留下 Xiaohu（满员时须先放走一人），把 Mlxg 放进自由市场
run(`newClassicGame('RYL')`);
const rylCheck = run(`(function(){
  T(S.user).roster.map(P).forEach(p=>{ p.contract=2015; });
  finishOffseason();
  Object.values(S.teams).filter(t=>t.key!==S.user).forEach(t=>ensureRoster(t.key));
  aiTransfers(20);
  const xh = Object.values(S.players).find(p=>p.real && p.tag==='Xiaohu');
  const mx = Object.values(S.players).find(p=>p.real && p.tag==='Mlxg');
  const pending = classicPendingRookies().map(p=>p.tag);
  const waitOk = p => !!p && !p.team && p.homeTeam===S.user && p.debutYear===2014;
  const before = {xhWait:waitOk(xh), mxWait:waitOk(mx), pending};
  const t=T(S.user); while(t.roster.length<ROSTER_MAX){ const f=freeAgents().find(p=>!p.homeTeam); signPlayer(f.pid,S.user,f.salary,S.year+1); }
  const needDrop = classicRookieDecide(xh.pid, true).need==='drop';
  const drop = t.roster.map(P).filter(p=>!Object.values(t.lineup).includes(p.pid))[0] || P(t.roster[0]);
  const kept = classicRookieDecide(xh.pid, true, drop.pid).ok;
  const rel = classicRookieDecide(mx.pid, false).ok;
  return {
    year:S.year, short:T(S.user).short, aliases:T(S.user).aliases||[], ...before, needDrop, kept, rel,
    xhTeam:xh.team, mxTeam:mx.team, mxHome:mx.homeTeam||null, dropTeam:drop.team, left:classicPendingRookies().length,
    waitNews:S.news.some(n=>/青训新人.*Xiaohu.*等待你决定/.test(n.t)),
    keepNews:S.news.some(n=>/青训新人.*Xiaohu.*留在了你的队伍/.test(n.t)),
    relNews:S.news.some(n=>/青训新人.*Mlxg.*自由市场/.test(n.t))
  };
})()`);
ok(rylCheck.short === 'SHR' && rylCheck.aliases.includes('RYL'), `2014 RYL 改名 SHR 并保留旧简称 aliases（${JSON.stringify(rylCheck.aliases)}）`);
ok(rylCheck.xhWait && rylCheck.mxWait && rylCheck.pending.includes('Xiaohu') && rylCheck.pending.includes('Mlxg'),
  `玩家选 RYL：2014 Xiaohu、Mlxg 等待玩家决定去留且不被 AI 签走（${JSON.stringify(rylCheck)}）`);
ok(rylCheck.needDrop && rylCheck.kept && rylCheck.xhTeam === run('S.user') && !rylCheck.dropTeam && rylCheck.rel && !rylCheck.mxTeam && !rylCheck.mxHome && rylCheck.left === 0,
  `留下新秀（满员须先放走一人）与放进自由市场都生效（${JSON.stringify(rylCheck)}）`);
ok(rylCheck.waitNews && rylCheck.keepNews && rylCheck.relNews, '玩家队青训新人待定/留下/放走新闻正常生成');

// 被降级的队伍的真实新人仍然出现在该队（且支持改名）
run(`newClassicGame('OMG')`);
const relCheck = run(`(function(){
  // 将 RYL 降级到 LSPL（同时 2014 年 RYL 会改名为 SHR），释放原中单以腾出位置容纳 2014 新人 Xiaohu、Mlxg
  const ryl = classicFindTeam('RYL', ['LPL']);
  const yg = classicFindTeam('YG', ['LSPL']);
  const oldMid = ryl.roster.find(id=>P(id)?.role==='MID');
  if(oldMid){ ryl.roster = ryl.roster.filter(x=>x!==oldMid); P(oldMid).team=null; delete ryl.lineup.MID; }
  S.classic.pendingPromo = { up:[yg.key], down:[ryl.key] };
  finishOffseason();
  const xh = Object.values(S.players).find(p=>p.real && p.tag==='Xiaohu');
  const mx = Object.values(S.players).find(p=>p.real && p.tag==='Mlxg');
  return { region:ryl.region, short:ryl.short, xhTeam:xh?.team, mxTeam:mx?.team, rylKey:ryl.key };
})()`);
ok(relCheck.region === 'LSPL' && relCheck.short === 'SHR' && relCheck.xhTeam === relCheck.rylKey && relCheck.mxTeam === relCheck.rylKey,
  `被降级到 LSPL 且改名的队伍仍正常获得真实新人（${JSON.stringify(relCheck)}）`);

// 降级换队
run(`newClassicGame('WE')`);
const sw = run(`(function(){ T(S.user).region='LSPL'; const other=S.lplOrder.find(k=>k!==S.user && T(k).region==='LPL'); const r=classicSwitchTeam(other); return {ok:r.ok, user:S.user, other}; })()`);
ok(sw.ok && sw.user === sw.other, '降级后可以改去执教另一支 LPL 队伍');

// 现行模式不受影响：开现行档后英雄池完整、仍是 2026
run(`newGame('BLG')`);
ok(run(`S.year===2026 && !S.classic && !!CH["Kai'Sa"] && CHAMP_KEYS.length===CHAMP_KEYS_ALL.length`), '之后开现行档：2026、英雄池完整');

console.log(fails ? `\nFAIL: ${fails} 项未通过` : '\nPASS: 经典模式全流程');
process.exit(fails ? 1 : 0);
