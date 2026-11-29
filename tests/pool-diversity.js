
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {execFileSync}=require('node:child_process');

function load(ref) {
  const inputs=['data.js','traits.js','champs.js','engine.js','sim.js'];
  const source=inputs.map(name=>ref && ['champs.js','engine.js','sim.js'].includes(name)
    ? execFileSync('git',['show',ref+':src/'+name],{cwd:path.join(__dirname,'..'),encoding:'utf8'})
    : fs.readFileSync(path.join(__dirname,'..','src',name),'utf8'));
  // Execute the game in the native JS realm so the season test uses the same optimizations as the app.
  return vm.compileFunction(source.join('\n;\n')+'\nreturn code=>eval(code);',['window'])(globalThis);
}

const run=load();
const checks=run(`(()=>{
  Math.random=srand(20261128);
  newGame('TES');
  const cl=P('Clearlove2017');
  shiftRating(cl,4);
  cl.legendBaseRating=87;
  cl.ratingYearStart=88;
  shiftRating(cl,-1);
  cl.attrsYearStart={...cl.attrs};
  shiftRating(cl,1);
  const old=structuredClone(S), p=old.players.Bin;
  const hero=p.champs[0].c;
  p.champs=[{c:hero,p:55}];
  delete old.legendsVer;
  const m=migrateSave(old), c=m.players.Clearlove2017;
  const legacy=m.players.Bin.champs.length===1 && champProfVal(m.players.Bin,hero)===55 &&
    c.rating===87 && c.ratingYearStart===86 && c.legendBaseRating===85 &&
    JSON.stringify(c.champs)===JSON.stringify(cl.champs) && migrateSave(structuredClone(m)).players.Clearlove2017.rating===87;

  const novice={pid:'practice-test',role:'TOP',rating:72,attrs:{pool:75},champs:[],champLastPlayed:{}};
  const heroes=CHAMP_KEYS.slice(0,13);
  for(let i=0;i<12;i++){
    rememberChampProf(novice,heroes[i],i<5?70:40);
    if(i<5) novice.champLastPlayed[heroes[i]]=i===2?1:i+2;
  }
  publishMastery(novice,heroes[12],65);
  const replacement=novice.champs.length===12 && champProfVal(novice,heroes[2])===60 &&
    champProfVal(novice,heroes[12])===65 && novice.champs.filter(e=>e.p>=65).length===5;
  const gains=progressMastery(novice,90,10)<progressMastery(novice,65,10) &&
    progressMastery(novice,65,10)<progressMastery(novice,30,10);
  const picks=teamDraftTags('BLG');
  const style=picks.length===2 && picks[0]!==picks[1] && picks.join()===teamDraftTags('BLG').join();
  const champions=FRONTLINE_CHAMPS.has('Rammus') && RELIABLE_CONTROL.has('Zilean') &&
    AOE_FOLLOWUPS.has('Qiyana') && !isRanged('Qiyana') && isRanged('Quinn') && RANGED_TOP_FLEX.has('Kayle');
  return {legacy,replacement,gains,style,champions};
})()`);
for(const [name,ok] of Object.entries(checks)) assert.ok(ok,name);
console.log('PASS: legacy migration, mastery replacement, diminishing returns, team styles and new champions.');

const draftFixture=`(()=>{
  Math.random=srand(1626);
  newGame('TES');
  const keys=Object.keys(S.teams), random=srand(6215);
  const ovr=Object.fromEntries(keys.map(k=>[k,teamOvr(k)]));
  const total={n:0,sum:0,regions:{}};
  for(let i=0;i<1500;i++){
    const a=keys[Math.floor(random()*keys.length)];
    let b;
    do b=keys[Math.floor(random()*keys.length)]; while(a===b);
    const d=newDraft(a,b,random()<.5?'A':'B',[]);
    d.ctx={gameSeed:(i+1)*3571};
    autoDraftRest(d);
    // 按同一胜率刻度比较阵容强度：DRAFT_WIN_SCALE 随实况校准调整时，不把刻度变化误判为强度变化。
    const raw=evalDraft(d).pA, pA=1/(1+Math.exp(-Math.log(raw/(1-raw))*DRAFT_WIN_SCALE/__SCALE__));
    if(Math.abs(ovr[a]-ovr[b])>2){ total.n++; total.sum+=ovr[a]>ovr[b]?pA:1-pA; }
    for(const [key,p] of [[a,pA],[b,1-pA]]){
      const r=T(key).region;
      const x=total.regions[r]||(total.regions[r]={n:0,sum:0});
      x.n++; x.sum+=p;
    }
  }
  return total;
})()`;
const ref=process.argv[2]||'v2.1.18';
const baseline=load(ref);
const scale=run('DRAFT_WIN_SCALE'), scaled=draftFixture.replace('__SCALE__',String(scale));
const before=baseline(scaled), after=run(scaled);
const delta=(a,b)=>100*(b.sum/b.n-a.sum/a.n);
const strength={favorite:delta(before,after),...Object.fromEntries(Object.keys(before.regions).map(r=>[r,delta(before.regions[r],after.regions[r])]))};
console.log('1,500 paired AI drafts, pA delta (percentage points):',JSON.stringify(strength));

const seasonFixture=`(()=>{
  Math.random=srand(20261128);
  newGame('TES');
  const capture=()=>Object.fromEntries(Object.values(S.players).filter(p=>p.team&&!p.retired).map(p=>{
    const heroes=[...new Set([...p.champs.map(e=>e.c),...Object.keys(p.champPractice||{})])];
    return [p.pid,{role:p.role,mastered:heroes.filter(c=>champProfVal(p,c)>=65),signature:heroes.filter(c=>playerProfTier(p,c).tier===4).length}];
  }));
  const start=capture(), results=[], picked=Object.fromEntries(ROLES.map(r=>[r,{}]));
  const ai=autoDraftRest;
  autoDraftRest=d=>{
    ai(d);
    if(S.year===2026) for(const picks of [d.picks.A,d.picks.B]) for(const [r,c] of Object.entries(picks))
      picked[r][c]=(picked[r][c]||0)+1;
  };
  const yearLimit=2029;
  let guard=0;
  while(S.year<yearLimit && guard++<60){
    const ev=curEvent();
    if(isRosterSetup(ev)){ if(!finishRosterSetup().ok) throw Error('Roster setup failed'); continue; }
    if(ev.type==='off'){ finishOffseason(); continue; }
    if(ev.type==='window'){ ev.done=true; aiTransfers(4); advanceEvent(); continue; }
    startEvent();
    for(let next; (next=nextReadyMatch());) playAI(next);
    if(!ev.done) throw Error('Event never finished: '+ev.type);
    results.push(ev.type+':'+ev.res.champ);
    advanceEvent();
  }
  autoDraftRest=ai;
  if(S.year!==yearLimit) throw Error('Expected 3 seasons');
  const end=capture();
  const corpus=Object.keys(start).filter(pid=>end[pid]?.role===start[pid].role);
  const pct=Object.fromEntries(ROLES.map(r=>{
    const counts=Object.values(picked[r]).sort((a,b)=>b-a);
    return [r,counts.slice(0,5).reduce((s,n)=>s+n,0)/counts.reduce((s,n)=>s+n,0)];
  }));
  const stats=Object.fromEntries(ROLES.map(role=>{
    const group=corpus.filter(pid=>start[pid].role===role);
    const summary=source=>{
      let sum=0, pairs=0, mastered=0, signatures=0;
      for(const [i,pid] of group.entries()){
        const x=source[pid], a=new Set(x.mastered);
        mastered+=a.size;
        signatures+=x.signature;
        for(const pid2 of group.slice(i+1)){
          const b=source[pid2].mastered;
          const both=b.filter(c=>a.has(c)).length, either=a.size+b.length-both;
          sum+=either?both/either:0; pairs++;
        }
      }
      return {jaccard:sum/pairs,mastered:mastered/group.length,signatures:signatures/group.length};
    };
    return [role,{open:summary(start),end:summary(end),size:group.length}];
  }));
  return {pct,stats,results};
})()`;
const openingSeason=baseline(seasonFixture.replace('const yearLimit=2029;', 'const yearLimit=2027;'));
const season=run(seasonFixture);
console.log('Season one top-five pick shares (baseline, candidate):',JSON.stringify(openingSeason.pct),JSON.stringify(season.pct));
console.log('Three seasons, opening → final mastery:',JSON.stringify(season.stats));
console.log('Champions:',season.results.join(' / '));
assert.ok(Object.values(strength).every(x=>Math.abs(x)<=2),'favorite and region strength must stay within two percentage points');
assert.ok(Object.values(season.pct).every(x=>x<=.69),'top-five share must be around 65% or below in every role');
for(const [role,{open,end}] of Object.entries(season.stats)){
  assert.ok(end.jaccard<=1.3*open.jaccard,role+' Jaccard');
  assert.ok(Math.abs(end.mastered-open.mastered)<=1,role+' mastered');
  assert.ok(Math.abs(end.signatures-open.signatures)<=1,role+' signatures');
}
