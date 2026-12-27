// 转会经历与现役名单去重（用法：node tests/moves.js，先运行 python build_web.py）
const { load } = require('./harness.js');
let _s = 20261227;
Math.random = () => { _s = (_s + 0x6D2B79F5) >>> 0; let t = _s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const run = load();
let fails = 0;
const ok = (c, m) => { if (!c) fails++; console.log(`  ${c ? '✓' : '✗'} ${m}`); };

const dup = run(`(()=>{ const seen={}, d=[]; for(const r of Object.values(ROSTER)) for(const t of [...(r.teams||[]),...(r.invites||[])]) for(const p of t.players){ const k=p.id.toLowerCase(); if(seen[k]) d.push(p.id+':'+seen[k]+'/'+t.short); seen[k]=t.short; } return d; })()`);
ok(!dup.length, '同一选手 ID 不在两支现役队伍重复出现 ' + dup);
const sob = run(`(()=>{ newGame('G2'); return Object.values(S.players).filter(p=>p.tag==='Soboro').map(p=>p.team); })()`);
ok(sob.join() === 'FNC', 'Soboro 只在 FNC：' + sob);

const r = run(`(()=>{ newGame('G2'); const last=p=>playerMoves(p)[0]; const o={};
  o.none=Object.values(S.players).filter(p=>p.moves).length;
  const p=P(T('SK').lineup.TOP), g=P(T('G2').lineup.TOP);
  signPlayer(p.pid,'FNC',10,2028,{fee:300}); o.buy=last(p);
  p.team=null; T('FNC').roster=T('FNC').roster.filter(x=>x!==p.pid);
  signPlayer(p.pid,'FNC',10,2028); o.back=p.moves.length;
  p.team=null; T('FNC').roster=T('FNC').roster.filter(x=>x!==p.pid);
  signPlayer(p.pid,'KC',10,2028); o.free=last(p);
  signPlayer(g.pid,'SK',10,2028,{swap:true}); o.swap=last(g);
  const k=genRookie(2026,'MID'); signPlayer(k.pid,'KC',10,2028); o.rookie=last(k);
  const old=JSON.parse(JSON.stringify(S)); Object.values(old.players).forEach(x=>{ delete x.club; delete x.moves; });
  const m=migrateSave(old); o.mig=m.players[p.pid].club+'/'+(m.players[p.pid].moves||[]).length; return o; })()`);
ok(r.none === 0, '新档开局没有转会记录');
ok(JSON.stringify(r.buy) === JSON.stringify({ y: 2026, from: 'SK', to: 'FNC', k: 'buy', fee: 300 }), '付费转会：' + JSON.stringify(r.buy));
ok(r.back === 1, '离队后签回原队不新增记录');
ok(r.free.from === 'FNC' && r.free.to === 'KC' && r.free.k === 'free', '自由签约保留上一支队伍：' + JSON.stringify(r.free));
ok(r.swap.k === 'swap' && r.swap.from === 'G2', '交换：' + JSON.stringify(r.swap));
ok(r.rookie.k === 'new' && r.rookie.from === null, '新秀首次加盟');
ok(r.mig === 'KC/0', '旧存档升级后从当前战队开始记录：' + r.mig);

const custom = run(`(()=>{ newGame('G2',{custom:{name:'Test',short:'TST',seatShort:'G2'}}); const p=Object.values(S.players).find(x=>x.tag==='Caps'); signPlayer(p.pid,S.user,10,2028); return playerMoves(p)[0]; })()`);
ok(custom.from === 'G2' && custom.to === 'TST', '自建战队：原队名保留 ' + JSON.stringify(custom));

const season = run(`(()=>{ newGame('G2'); finishRosterSetup(); while(curEvent().type!=='off'){ const ev=curEvent(); if(ev.type==='window') ev.done=true; else { startEvent(); simUntilUser(true); } advanceEvent(); } finishOffseason();
  const all=Object.values(S.players).filter(p=>p.moves); return {n:all.length, kinds:[...new Set(all.flatMap(p=>p.moves.map(m=>m.k)))], bad:all.filter(p=>p.team && playerMoves(p)[0].to!==teamName(p.team)).map(p=>p.pid), size:JSON.stringify(all.map(p=>p.moves)).length}; })()`);
ok(season.n > 0 && season.kinds.includes('buy') && !season.bad.length, '完整赛季后最近一条与现役战队一致 ' + JSON.stringify(season));
const classic = run(`(()=>{ newClassicGame(''); const t=Object.values(S.teams).find(t=>t.region==='LCK'&&t.roster.length), p=P(t.roster[0]); const n=(p.moves||[]).length; classicRename(t,{short:'NEW'}); return {club:p.club, same:(p.moves||[]).length===n}; })()`);
ok(classic.club === 'NEW' && classic.same, '经典模式改名不算转会');
console.log(fails ? `\n✗ ${fails} 项失败` : '\n✓ 转会经历测试全部通过'); process.exit(fails ? 1 : 0);
