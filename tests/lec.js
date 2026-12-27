// 执教 LEC 战队：完整赛季、名额、财务与存档（用法：node tests/lec.js，先运行 python build_web.py）
const { load } = require('./harness.js');
let _s = +(process.env.SEED || 20261227) >>> 0;
Math.random = () => { _s = (_s + 0x6D2B79F5) >>> 0; let t = _s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const run = load();
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('  ✗ ' + m); } };

const start = run(`(()=>{ newGame('G2'); const f=freeAgents().filter(isForeign);
  return {user:S.user, league:S.league, region:T('G2').region, budget:T('G2').budget, erl:Object.values(S.teams).filter(t=>t.region==='ERL').map(t=>t.key),
    foreign:starters('G2').filter(isForeign).length, probs:lineupProblems('G2'), types:S.events.map(e=>e.type)}; })()`);
ok(start.user === 'G2' && start.league === 'LEC' && start.region === 'LEC', '可执教 G2');
ok(start.budget === 3000, `G2 开局预算 3000 万（${start.budget}）`);
ok(start.erl.join() === 'LR,KCB', 'Versus 两支邀请队');
ok(start.foreign === 5 && !start.probs.length, 'LEC 首发外援不限');
ok(!start.types.some(t => /^lpl/.test(t)), '赛程没有 LPL 逐场赛事');

for (const forceErl of [false, true]) {
  const r = run(`(()=>{ newGame('G2'); finishRosterSetup(); const out={};
    const sim=simSeries;
    if(${forceErl}) simSeries=(m,k)=>{ const x=sim(m,k); if(curEvent().type==='lec_s1' && m.l==='LR'){ m.l=m.w; m.w='LR'; m.s.reverse(); } return x; };
    const y=S.year;
    while(curEvent().type!=='off'){ const ev=curEvent();
      if(ev.type==='window'){ ev.done=true; advanceEvent(); continue; }
      startEvent(); simUntilUser(true); if(!ev.done) throw new Error('未完成 '+ev.type);
      out[ev.type]={n:ev.stages.map(s=>s.matches.length), bo:ev.stages.map(s=>[...new Set(s.matches.map(m=>m.bo))].sort().join('/')), final:ev.res.final, champ:ev.res.champ, seeds:ev.res.seeds, teams:ev.res.teams, bye:ev.res.bye, playin:ev.res.playin, unique:ev.res.final?new Set(ev.res.final).size:null};
      if(ev.type==='worlds') out.slots=ev.res.slots;
      if(ev.type==='lec_s1') out.budgets=[T('G2').budget,T('BLG').budget];
      advanceEvent(); }
    simSeries=sim;
    out.lpl=['s1','s2','s3'].map(s=>S.rr.LPL[s].length);
    finishOffseason(); out.hist=S.history[0]; out.year=S.year; out.next=S.events.map(e=>e.type)[0]; out.user=T('G2').region;
    out.honor=S.honors.filter(h=>h.year===y).map(h=>h.ev+(h.region||'')+(h.split||''));
    out.mig=migrateSave(JSON.parse(JSON.stringify(S))).league; out.bad=Object.values(S.teams).filter(t=>!Number.isFinite(t.budget)).length; return out; })()`);
  const tag = forceErl ? '邀请队夺冠：' : '';
  ok(r.lec_s1.n.join() === '66,14' && r.lec_s1.bo.join() === '1,3/5' && r.lec_s1.unique === 12, tag + 'Versus 12 队 BO1 + 8 队双败 ' + JSON.stringify(r.lec_s1));
  for (const k of ['lec_s2', 'lec_s3']) ok(r[k].n.join() === '45,8' && r[k].bo.join() === '3,5' && r[k].unique === 10, tag + k + ' 10 队 BO3 + 6 队双败');
  ok(r.fst.teams.includes(r.lec_s1.champ), tag + 'Versus 冠军去先锋赛');
  if (forceErl) ok(r.lec_s1.champ === 'LR', 'LR 夺冠');
  const msi = [...r.msi.bye, ...r.msi.playin];
  ok(msi.length === 11 && r.lec_s2.final.slice(0, 2).every(t => msi.includes(t)), tag + '春季赛前二去 MSI');
  ok(r.worlds.seeds.LEC.join() === r.lec_s3.final.slice(0, r.slots.LEC).join(), tag + '夏季赛名次决定世界赛种子');
  ok(r.worlds.seeds.LPL.length === r.slots.LPL, tag + 'LPL 后台名次补齐世界赛名额');
  ok(r.hist.lec.join() === [r.lec_s1, r.lec_s2, r.lec_s3].map(e => e.champ).join() && r.hist.lpl.length === 3 && r.hist.lpl.every(Boolean), tag + '历史冠军');
  ok(['lec_s1', 'lec_s2', 'lec_s3', 'leagueLPLs1', 'leagueLCKs3'].every(x => r.honor.filter(h => h === x).length === 1) && !r.honor.some(h => h.startsWith('leagueLEC')), tag + '荣誉记录不重复');
  ok(r.year === 2027 && r.next === 'lec_s1' && r.user === 'LEC' && r.mig === 'LEC' && !r.bad, tag + '跨年与存档');
}
// 连续多个赛季不出错
const multi = run(`(()=>{ newGame('FNC'); finishRosterSetup(); for(let i=0;i<2;i++){ while(curEvent().type!=='off'){ const ev=curEvent(); if(ev.type==='window') ev.done=true; else { startEvent(); simUntilUser(true); } advanceEvent(); } finishOffseason(); }
  return {year:S.year, short:Object.values(S.teams).filter(t=>lineupProblems(t.key).length).map(t=>t.key), erl:['LR','KCB'].map(k=>[Math.round(teamOvr(k)),T(k).budget])}; })()`);
ok(multi.year === 2028 && !multi.short.filter(k => k !== 'FNC').length, '连续 2 个赛季：' + JSON.stringify(multi));
console.log('  2 季后', JSON.stringify(multi));
// LPL 档不受影响
const lpl = run(`(()=>{ newGame('BLG'); return {l:S.league, erl:!!T('LR'), t:S.events.map(e=>e.type).join()}; })()`);
ok(lpl.l === undefined && !lpl.erl && lpl.t.includes('lpl_rf') && !lpl.t.includes('lec'), 'LPL 档保持原样');
console.log(fails ? `\n✗ ${fails} 项失败` : '\n✓ LEC 测试全部通过'); process.exit(fails ? 1 : 0);
