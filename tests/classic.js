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

const EXPECT_LPL = { 2014: 8, 2015: 12, 2016: 12, 2017: 12, 2018: 14, 2019: 16, 2020: 17, 2021: 17, 2024: 17, 2025: 16, 2026: 14 };
const seen = {};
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
    return {log, year:S.year, lpl:S.lplOrder.length, lplReal:Object.values(S.teams).filter(t=>t.region==='LPL').length,
      types:S.events.map(e=>e.type), kaisa:!!CH["Kai'Sa"], pool:retiredPool().length};
  })()`);
  if (!ok(!r.stuck, `${y} 赛季全部赛事跑完${r.stuck ? '（卡在 ' + r.stuck + '）' : ''}`)) break;
  seen[y] = r.log;
  const ny = r.year;
  if (EXPECT_LPL[ny]) ok(r.lpl === EXPECT_LPL[ny] && r.lplReal === EXPECT_LPL[ny], `${ny} LPL ${EXPECT_LPL[ny]} 支队伍（实际 ${r.lpl}/${r.lplReal}）`);
  if (ny === 2017) ok(!r.kaisa, '2017 还没有卡莎');
  if (ny === 2018) ok(r.kaisa, '2018 卡莎上线');
  if (ny === 2015) ok(r.types.includes('msi'), '2015 起有 MSI');
  if (ny === 2018) ok(!r.types.includes('c_promo'), '2018 联盟化后没有升降级赛');
  if (ny === 2024) ok(r.types.includes('ewc') && !r.types.includes('fst'), '2024 有 EWC、没有先锋赛');
  if (ny === 2025) ok(r.types.includes('fst') && r.types.filter(t => /^lpl_s/.test(t)).length === 3, '2025 起先锋赛 + LPL 三赛段');
}
ok((seen[2020] || []).some(e => e.type === 'msi' && /MSC/.test(e.name)), '2020 季中赛叫 MSC');
ok(!(seen[2013] || []).some(e => e.type === 'msi') && !(seen[2014] || []).some(e => e.type === 'msi'), '2013–2014 没有 MSI');

// 真实新人与 2025 起随机新秀
ok(run(`Object.values(S.players).some(p=>p.tag==='Chovy' && p.real && p.debutYear===2018)`), 'Chovy 在 2018 年作为真实新人登场');
ok(run(`Object.values(S.players).filter(p=>p.real && p.debutYear>2024).length===0`), '2025 年后没有真实新人');
ok(run(`Object.values(S.players).filter(p=>!p.real && p.age<=20 && !p.retired).length>0`), '2025 年后有随机新秀');

// 退役池：一整个赛年没人签就退役；可以签回复出，能力 -3
ok(run(`retiredPool().length>0`), '退役池里有人');
const cb = run(`(function(){ const me=T(S.user); while(me.roster.length>=ROSTER_MAX){ const p=P(me.roster.at(-1)); me.roster.pop(); p.team=null; }
  const p=retiredPool().sort((a,b)=>b.rating-a.rating)[0]; const before=p.rating; const r=classicComeback(p.pid, S.user);
  return {ok:r.ok, d:before-p.rating, team:p.team, retired:p.retired}; })()`);
ok(cb.ok && cb.d === 3 && cb.team === run('S.user') && !cb.retired, `退役池复出成功并扣 3 点能力（${JSON.stringify(cb)}）`);
ok(run(`(function(){ const p=Object.values(S.players).find(p=>p.retired && !p.retirePool && !p.legend); return !p || !classicComeback(p.pid, S.user).ok; })()`), '彻底退役的选手不能复出');

// 降级换队
run(`newClassicGame('WE')`);
const sw = run(`(function(){ T(S.user).region='LSPL'; const other=S.lplOrder.find(k=>k!==S.user && T(k).region==='LPL'); const r=classicSwitchTeam(other); return {ok:r.ok, user:S.user, other}; })()`);
ok(sw.ok && sw.user === sw.other, '降级后可以改去执教另一支 LPL 队伍');

// 现行模式不受影响：开现行档后英雄池完整、仍是 2026
run(`newGame('BLG')`);
ok(run(`S.year===2026 && !S.classic && !!CH["Kai'Sa"] && CHAMP_KEYS.length===CHAMP_KEYS_ALL.length`), '之后开现行档：2026、英雄池完整');

console.log(fails ? `\nFAIL: ${fails} 项未通过` : '\nPASS: 经典模式全流程');
process.exit(fails ? 1 : 0);
