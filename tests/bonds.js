// 羁绊词条：同队首发满 1 年生效、随队员转会、拆散半年过期、王朝班底需世界赛冠军
const { load } = require('./harness.js');
const run = load();
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('  ✗ ' + m); } else console.log('  ✓ ' + m); };
run(`newGame('BLG')`);
const seeded = run(`Object.keys(S.mates).length`);
ok(seeded > 0, `开局为长期磨合的同队首发记满 1 年（${seeded} 对）`);
const t1 = run(`teamBondTags('T1').tags.map(t=>t.label)`);
console.log('    T1 开局词条', t1);
// 清空后构造：某队五人互相满 1 年
run(`S.mates={}; globalThis.L=T('BLG').lineup; globalThis.ids=ROLES.map(r=>L[r]);
  for(let i=0;i<5;i++) for(let j=i+1;j<5;j++) S.mates[pairKey(ids[i],ids[j])]={y:1};`);
let tags = run(`teamBondTags('BLG').tags.map(t=>t.key)`);
ok(['bot','midjg','topjg','jgsup','five'].every(k=>tags.includes(k)) && !tags.includes('four'), '五人满 1 年：五个位置组合词条 + 原班五人组（不重复四人铁核）：' + tags);
const b = run(`teamBondTags('BLG')`);
ok(b.early <= 1.5 && b.mid <= 1.5 && b.late <= 1.5, `加成封顶 1.5（${b.early}/${b.mid}/${b.late}）`);
run(`for(let i=0;i<5;i++) for(let j=i+1;j<5;j++) S.mates[pairKey(ids[i],ids[j])].y=2`);
tags = run(`teamBondTags('BLG').tags.map(t=>t.key)`);
ok(!tags.includes('dynasty') && tags.includes('vet2'), '满 2 年但没拿世界赛：无王朝班底，有老搭档');
run(`S.honors.push({year:S.year-1, ev:'worlds', champ:'BLG', champRoster:ids.slice()})`);
tags = run(`teamBondTags('BLG').tags.map(t=>t.key)`);
ok(tags.includes('dynasty'), '两年内一起夺得世界赛：王朝班底');
// 不满一年：无词条
run(`S.mates={}; for(let i=0;i<5;i++) for(let j=i+1;j<5;j++) S.mates[pairKey(ids[i],ids[j])]={y:0.5}`);
ok(run(`teamBondTags('BLG').tags.length`) === 0, '同队半年：无词条');
// 随队员转会 & 拆散过期
run(`S.mates={}; globalThis.adc=L.ADC; globalThis.sup=L.SUP; S.mates[pairKey(adc,sup)]={y:1};
  globalThis.dst=Object.keys(S.teams).find(k=>k!=='BLG' && k!==S.user && T(k).region==='LPL');
  for(const pid of [adc,sup]){ const p=P(pid); T('BLG').roster=T('BLG').roster.filter(x=>x!==pid); for(const r of ROLES) if(T('BLG').lineup[r]===pid) delete T('BLG').lineup[r]; p.team=dst; T(dst).roster.push(pid); T(dst).lineup[p.role]=pid; }
  refreshMates();`);
ok(run(`teamBondTags(dst).tags.some(t=>t.key==='bot')`), '两人一起转会：下路双人组带到新队');
run(`{ const p=P(sup); T(dst).roster=T(dst).roster.filter(x=>x!==sup); delete T(dst).lineup.SUP; p.team='BLG'; T('BLG').roster.push(sup); T('BLG').lineup.SUP=sup; } refreshMates();`);
ok(run(`S.mates[pairKey(adc,sup)] && S.mates[pairKey(adc,sup)].sep!=null`), '拆散后进入半年倒计时');
ok(run(`playerMateTags(adc).some(m=>m.split && m.expiry)`), '选手资料显示前搭档过期时间');
run(`S.evIdx=Math.min(S.events.length-1, S.evIdx + Math.ceil(S.events.length/2)); refreshMates();`);
ok(run(`!S.mates[pairKey(adc,sup)]`), '拆散半年后词条过期');
// 赛季推进累计
run(`S.mates={}; accrueMates(); accrueMates();`);
ok(run(`mateYears(T('BLG').lineup.MID, T('BLG').lineup.JUG)`) >= 1, '两个半季累计满 1 年');
console.log(fails ? `\n✗ ${fails} 项失败` : '\n✓ 全部通过');
process.exit(fails ? 1 : 0);
