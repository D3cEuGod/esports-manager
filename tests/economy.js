// v2.1.22 转会经济：预算、自建战队、6 人阵容上限、豪门换血、冠军成长、30 岁衰退、夺冠涨薪
const assert=require('node:assert/strict');
const {load}=require('./harness.js');
const run=load();
const r=run(`(()=>{
  Math.random=srand(2222);
  const out={};
  // 1. 预算下调：LPL 一档 5000 万
  newGame('BLG');
  out.budgetBLG=T('BLG').budget; out.budgetLGD=T('LGD').budget;
  out.capAll=Object.values(S.teams).every(t=>t.roster.length<=ROSTER_MAX && lineupProblems(t.key).length===0);
  // 1b. 韩国队预算 +30%、韩国普通选手 +2、球星解约有人签、挂牌有人报价
  out.budgetT1=T('T1').budget;
  const krRaw=ROSTER.LCK.teams.flatMap(t=>t.players).find(p=>(p.rating||70)<83);
  out.krBoost=P(krRaw.id)?.rating-(krRaw.rating||70);
  { const me=T(S.user); me.budget+=99999;
    const toMid=()=>{ for(let g=0; g<200 && curEvent().type!=='window'; g++){ const ev=curEvent(); if(isRosterSetup(ev)){ finishRosterSetup(); continue; } startEvent(); simUntilUser(true); for(let k=0;k<300&&!ev.done&&nextReadyMatch();k++){const m=nextReadyMatch(); simSeries(m,false); afterMatch(ev.stages[ev.si],m);} if(ev.done) advanceEvent(); } };
    toMid();
    const faker=P('Faker'); me.roster.slice().filter(id=>!Object.values(me.lineup).includes(id)).forEach(id=>releasePlayer(id));
    makeOffer('Faker', Math.ceil(askPrice(faker,S.user)*2), null);
    out.bought=faker.team===S.user;
    out.fakerBids=bidsFor('Faker').length;
    releasePlayer('Faker');
    out.fakerSignedBy=faker.team; }
  // 2. 自建战队
  newGame('LGD',{custom:{name:'星河电竞',short:'XH',seatShort:'LGD'}});
  const me=T(S.user);
  out.custom={name:me.name, short:me.short, roster:me.roster.length, budget:me.budget, region:me.region, inLpl:S.lplOrder.includes('LGD')};
  const blocked=finishRosterSetup().ok===false;
  for(const role of ROLES){
    const fa=freeAgents().filter(p=>p.role===role).sort((a,b)=>b.rating-a.rating)[0];
    makeOffer(fa.pid,0,null);
  }
  const sub=freeAgents().sort((a,b)=>b.rating-a.rating)[0]; makeOffer(sub.pid,0,null);
  const extra=freeAgents().sort((a,b)=>b.rating-a.rating)[0];
  const capped=makeOffer(extra.pid,0,null);
  autoLineup(S.user);
  out.customFlow={blocked, six:me.roster.length===6, capBlocked:!capped.ok, setup:finishRosterSetup().ok};
  // 3. 跑 3 个赛季
  const ages=[], superLog=[]; let guard=0, seasons=0;
  const vet=Object.values(S.players).filter(p=>p.team && p.age>=30 && !p.retired).slice(0,6).map(p=>({pid:p.pid,age:p.age,pot:p.pot,r:p.rating}));
  let titleChecked=null;
  while(seasons<3 && guard++<400){
    const ev=curEvent();
    if(isRosterSetup(ev)){ finishRosterSetup(); continue; }
    if(ev.type==='off'){
      const before=S.news.length; finishOffseason(); seasons++;
      superLog.push(S.news.slice(0,S.news.length-before+5).find(n=>n.t.includes('银河战舰'))?.t||null);
      if(!Object.values(S.teams).filter(t=>t.key!==S.user).every(t=>t.roster.length<=ROSTER_MAX)) return {fail:'cap after off', year:S.year};
      continue;
    }
    if(ev.type==='window'){ ev.done=true; aiTransfers(4); advanceEvent(); continue; }
    startEvent();
    const h0=(S.honors||[]).length;
    simUntilUser(true);
    for(let k=0;k<200 && !ev.done && nextReadyMatch();k++){ const m=nextReadyMatch(); simSeries(m,false); afterMatch(ev.stages[ev.si],m); }
    if(!titleChecked && (S.honors||[]).length>h0){
      const h=S.honors[S.honors.length-1];
      const p=P(h.champRoster[0]);
      titleChecked={ev:h.ev, stacks:p.titleStacks||0, titles:(p.titles||[]).length, mul:titleValueMul(p)};
    }
    if(ev.done) advanceEvent(); else return {fail:'stuck', type:ev.type};
  }
  out.seasons=seasons; out.year=S.year; out.superLog=superLog; out.titleChecked=titleChecked;
  out.vets=vet.map(v=>({...v, now:P(v.pid).rating, dAge:declineAge(P(v.pid))}));
  out.capEnd=Object.values(S.teams).filter(t=>t.key!==S.user).every(t=>t.roster.length<=ROSTER_MAX);
  out.budgets=Object.fromEntries(['BLG','AL','T1','GEN','G2'].map(k=>[k,T(k).budget]));
  // 冠军成长：同样条件下 1 冠的成长是无冠的 1.1 倍，结算后清零
  const mk=()=>{ const p={pid:'g-test',role:'MID',age:25,rating:76,pot:84}; openingAttrs(p); p.development={games:12,performance:6}; return p; };
  const a=mk(), b=mk(), c=mk(); b.titleStacks=1; c.titleStacks=3; settlePlayerDevelopment(a); settlePlayerDevelopment(b); settlePlayerDevelopment(c);
  out.growth={plain:a.ratingDelta, boosted:b.ratingDelta, triple:c.ratingDelta, reset:b.titleStacks};
  // 4. 衰退起点
  out.decline=[90,85,82,77,70].map(pot=>declineAge({pot}));
  return out;
})()`);
console.log(JSON.stringify(r,null,1));
assert.ok(!r.fail, JSON.stringify(r));
assert.equal(r.budgetBLG,5000); assert.equal(r.budgetT1,6500); assert.equal(r.krBoost,4);  // 普通选手 +2（v2.2.8）+ 全体韩国选手 +2（v2.2.17）
assert.ok(r.bought && r.fakerBids>0 && r.fakerSignedBy && r.fakerSignedBy!=='BLG', JSON.stringify([r.bought,r.fakerBids,r.fakerSignedBy])); assert.ok(r.capAll,'cap at start');
assert.deepEqual([r.custom.roster,r.custom.budget,r.custom.short,r.custom.inLpl],[0,6000,'XH',true]);
assert.ok(r.customFlow.blocked && r.customFlow.six && r.customFlow.capBlocked && r.customFlow.setup, JSON.stringify(r.customFlow));
assert.equal(r.seasons,3); assert.ok(r.capEnd);
assert.ok(r.superLog.some(Boolean),'superteam chase');
assert.ok(r.titleChecked && r.titleChecked.titles>=1 && r.titleChecked.mul>1, JSON.stringify(r.titleChecked));
assert.ok(r.growth.boosted>r.growth.plain*1.09 && r.growth.reset===0 && r.growth.triple===r.growth.boosted, JSON.stringify(r.growth));
// 起点随潜力递减（另有职业寿命修正，整体平移）
assert.deepEqual(r.decline.map(x=>x-r.decline[0]),[0,0,-1,-2,-3]);
console.log('PASS: economy, custom team, roster cap, superteams, title growth, decline.');

// v2.3.0 分层财政危机：休赛期低于 200 万预警（无限制），低于 -200 万才触发限制与强制重组惩罚；AI 同样规则
const c=run(`(()=>{
  Math.random=srand(3131);
  newGame('BLG');
  const off=S.events.findIndex(e=>e.type==='off');
  S.events.slice(0,off).forEach(e=>e.done=true);
  S.evIdx=off-1; S.events[off-1].done=true;
  T('BLG').budget=-800; T('WE').budget=-500; T('TES').budget=100;
  advanceEvent();
  const aiFixed=T('WE').budget>=finCrisisLine() || T('WE').fireSaleYear===S.year;
  const warnOnly=inFinancialWarning('TES') && !inFinancialCrisis('TES');
  const crisis=inFinancialCrisis(), short=crisisShortfall();
  const targetP = Object.values(S.players).find(p=>p.team==='TES');
  const offerBlocked = targetP ? !makeOffer(targetP.pid, 100).ok : true;
  const highSalP = T('BLG').roster.map(P).find(p=>p && Math.round(fairSalary(p)*1.1) > finMinSalaryCap());
  const renewBlocked = highSalP ? !renewPlayer(highSalP.pid).ok : true;
  const before=T('BLG').roster.length;
  T('BLG').roster.map(P).filter(Boolean).forEach(p=>{ p.mental = 0; });
  const sold=forcedFireSale('BLG');
  const avgMental = T('BLG').roster.map(P).filter(Boolean).reduce((s,p)=>s+(p.mental||0),0) / Math.max(1, T('BLG').roster.length);
  const after={budget:T('BLG').budget, roster:T('BLG').roster.length, legal:lineupProblems('BLG').length===0, crisis:inFinancialCrisis(), avgMental};
  return {aiFixed, warnOnly, crisis, short, offerBlocked, renewBlocked, before, sold:sold.length, after};
})()`);
console.log(JSON.stringify(c));
assert.ok(c.aiFixed && c.warnOnly && c.crisis && c.short===600 && c.offerBlocked && c.renewBlocked && c.sold>0 && c.after.budget>=-200 && c.after.roster>=5 && c.after.legal && !c.after.crisis && c.after.avgMental<=-1.0, JSON.stringify(c));
console.log('PASS: tiered financial crisis (<200W warning, <-200W restrictions & forced restructuring) for player and AI teams.');
