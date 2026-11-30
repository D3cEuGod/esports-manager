const { load } = require('./harness.js');
const fs = require('node:fs');
const path = require('node:path');
const REALISM_BASELINE = {fastMs:4.15, seasonSec:17.2};

function measureRealism(run, n = 1000) {
  return run(`(()=>{
    const saved = S, previousRandom=Math.random;
    try {
      Math.random=srand(91725);
      newGame('BLG');
      const teams = Object.keys(S.teams);
      const random = srand(20261128);
      const gaps = [[0,0],[0,0],[0,0]];
      const leadFactors = Array.from({length:3},()=>[0,0,0,0,0,0]);
      const cs = [0,0,0,0,0], calibration = [], even15 = [], even20 = [];
      let dur = 0, kills = 0, team = 0, small = 0, arrived15 = 0, count10 = 0;
      for(let i=0;i<${n};i++){
        const a = Math.floor(random()*teams.length);
        const b = (a+1+Math.floor(random()*(teams.length-1)))%teams.length;
        const d = newDraft(teams[a],teams[b],random()<0.5?'A':'B',[]);
        d.ctx = {gameSeed:Math.floor(random()*4294967296)};
        autoDraftRest(d);
        const G = createGame5(d); G.quiet = true;
        const isEven = Math.abs(G.ev.pA - 0.5) <= 0.12;
        let gold15, gold20;
        while(!G.over){
          step5(G);
          if(G.t===600){
            count10++;
            for(const c of G.champs) cs[c.i%5]+=c.cs;
          }
          if(G.t===900){
            gold15 = G.rosters.A.reduce((a,c)=>a+c.tg,0)-G.rosters.B.reduce((a,c)=>a+c.tg,0);
            const gap=Math.abs(gold15), index=gap>=5000?2:gap>=3000?1:gap>=1000?0:-1;
            if(index>=0){
              const [a,b]=gold15>0?['A','B']:['B','A'];
              const x=G.team[a],y=G.team[b], f=leadFactors[index];
              f[0]+=gap;
              f[1]+=x.kills-y.kills;
              f[2]+=x.towers-y.towers;
              f[3]+=x.drakes.length-y.drakes.length;
              f[4]+=x.barons-y.barons;
              f[5]+=G.rosters[a].reduce((s,c)=>s+c.invest,0)-G.rosters[b].reduce((s,c)=>s+c.invest,0);
            }
          }
          if(G.t===1200){
            gold20 = G.rosters.A.reduce((a,c)=>a+c.tg,0)-G.rosters.B.reduce((a,c)=>a+c.tg,0);
          }
        }
        calibration.push([G.ev.pA, Number(G.winner==='A')]);
        if(gold15!==undefined){
          arrived15++;
          const gap = Math.abs(gold15);
          if(isEven) even15.push(gap);
          if(gap>=1000){
            const bucket = gaps[gap>=5000?2:gap>=3000?1:0];
            bucket[0]++;
            if((gold15>0)===(G.winner==='A')) bucket[1]++;
          }
        }
        if(gold20!==undefined && isEven) even20.push(Math.abs(gold20));
        dur+=G.t/60; kills+=G.team.A.kills+G.team.B.kills;
        team+=G.fightCounts?.team||0;
        small+=(G.fightCounts?.skirm||0)+(G.fightCounts?.gank||0);
      }
      calibration.sort((a,b)=>a[0]-b[0]);
      const average = rows => rows.reduce((s,[p,w])=>s+p-w,0)/rows.length;
      const quintiles = Array.from({length:5},(_,i)=>average(calibration.slice(i*${n}/5,(i+1)*${n}/5)));
      const share = (arr, lim) => arr.length ? arr.filter(x=>x<lim).length/arr.length : 0;
      const med = arr => { const s=arr.slice().sort((x,y)=>x-y); return s.length ? Math.round(s[s.length>>1]) : 0; };
      return {samples:${n}, gaps, leadRate:(gaps[1][0]+gaps[2][0])/arrived15, cs:cs.map(x=>x/(2*count10)),
        even:{n15:even15.length, med15:med(even15), lt1500_15:share(even15,1500), lt2000_15:share(even15,2000),
              n20:even20.length, med20:med(even20), lt1500_20:share(even20,1500), lt2000_20:share(even20,2000)},
        leadFactors:leadFactors.map((row,i)=>row.map(x=>x/gaps[i][0])),
        minutes:dur/${n}, kills:kills/${n}, team:team/${n}, small:small/${n},
        bias:Math.abs(average(calibration)), quintiles, quintileError:quintiles.reduce((a,b)=>a+Math.abs(b),0)/5};
    } finally { S = saved; Math.random=previousRandom; }
  })()`);
}

function measureSkill(run){
  return run(`(()=>{
    const saved=S, previousRandom=Math.random;
    try{
      Math.random=srand(91725);
      newGame('BLG');
      const d=newDraft('BLG','TES','A',[]);
      d.ctx={gameSeed:8321};
      autoDraftRest(d);
      let wins=0, cs=0, laneWins=0;
      for(let seed=1;seed<=2000;seed++){
        const G=createGame5(d,{seed});
        G.t=1000;
        G.phasePower={A:1,B:1};
        const strong=seed%2?'A':'B';
        for(let i=0;i<5;i++){
          const a=G.rosters.A[i], b=G.rosters.B[i];
          b.combat=a.combat; b.tags=a.tags; b.ranged=a.ranged; b.counter=a.counter;
          for(const c of [a,b]){
            c.sk=c.side===strong?90:80; c.react=80; c.mental=0;
            c.x=500; c.y=500; c.lvl=10; c.invest=6000;
          }
        }
        const F=startFight(G,G.rosters.A,G.rosters.B,'team',500,500,null);
        while(F.phase!=='over'){ G.t++; fightTick(G,F); }
        if(F.winner===strong) wins++;
      }
      for(let seed=1;seed<=250;seed++){
        const G=createGame5(d,{seed});
        const a=G.rosters.A[2],b=G.rosters.B[2];
        G.phasePower={A:1,B:1};
        b.combat=a.combat; b.tags=a.tags; b.ranged=a.ranged; a.counter=b.counter=0;
        const stronger=seed%2?a:b, weaker=stronger===a?b:a;
        stronger.sk=90; weaker.sk=80;
        for(const c of G.champs) if(c!==a&&c!==b) c.alive=false;
        for(let t=3;t<=600;t+=3){
          G.t=t;
          if(G.fights.length) { G.t=t-3; advanceFights(G); G.t=t; }
          a.pw=champPow(G,a,0); b.pw=champPow(G,b,0);
          tickChamp(G,a); tickChamp(G,b);
          farmWaves(G); laneTrades(G); lanesAndTowers(G);
        }
        cs+=stronger.cs-weaker.cs;
        if(stronger.cs-weaker.cs>=10 || stronger.tg-weaker.tg>=500) laneWins++;
      }
      return {fightWin:wins/2000, csEdge:cs/250, laneWin:laneWins/250};
    } finally { S=saved; Math.random=previousRandom; }
  })()`);
}

function checkRealism(run, ok){
  const r=measureRealism(run);
  const skill=measureSkill(run);
  const inRange=(n,lo,hi)=>n>=lo && n<=hi;
  const winRates=r.gaps.map(([n,w])=>w/n);
  console.log('  真实化指标',JSON.stringify({...r,...skill,winRates}));
  ok(r.bias<=0.03 && r.quintileError<=0.04,'T2：1000 局 BP 概率校准');
  ok(inRange(skill.fightWin,0.63,0.67),'T4：同经济等级，高 10 分的团战胜率为 63%–67%');
  // 每档样本只有几十到几百局，按二项分布标准误放宽 1.5σ，避免固定种子下的抽样噪声误判。
  const band=(i,lo,hi)=>{ const [n]=r.gaps[i], se=Math.sqrt(0.25/Math.max(1,n))*1.5; return inRange(winRates[i],lo-se,hi+se); };
  ok(inRange(r.leadRate,0.24,0.34)&&band(0,0.58,0.63)&&band(1,0.68,0.72)&&band(2,0.80,0.85),
    `T5：15 分钟经济领先占比（24%–34%）及三个分档胜率（${winRates.map(p=>(p*100).toFixed(1)+'%').join(' / ')}，样本 ${r.gaps.map(g=>g[0]).join('/')}）`);
  ok(inRange(r.even.lt2000_15,0.75,0.88) && inRange(r.even.lt1500_20,0.50,0.68) && r.even.lt1500_15>r.even.lt1500_20 && r.even.lt2000_15>r.even.lt2000_20,
    `T5b：势均力敌局 15→20 分钟焦灼曲线（15m <2k ${(r.even.lt2000_15*100).toFixed(1)}% / <1.5k ${(r.even.lt1500_15*100).toFixed(1)}%，20m <1.5k ${(r.even.lt1500_20*100).toFixed(1)}% / <2k ${(r.even.lt2000_20*100).toFixed(1)}%）`);
  ok(r.cs.every((v,i)=>inRange(v,[70,55,80,80,5][i],[85,70,95,95,20][i])) && inRange(skill.csEdge,6,10) && inRange(skill.laneWin,0.45,0.85),
    'T6：位置补刀均值、10 点能力补刀差及对线优势触发率');
  ok(inRange(r.minutes,28,34) && inRange(r.kills,22,32) && r.team>=2 && r.small>=4,'T7：时长、击杀、团战及遭遇战节奏');
  checkReplayAndSeries(run,ok);
  checkSolo(run,ok);
}

function checkSolo(run,ok){
  const distribution=run(`(()=>{
    const saved=S, previousRandom=Math.random;
    try{
      Math.random=srand(49191);
      newGame('BLG');
      const teams=Object.keys(S.teams), random=srand(82627);
      const result=[0,0,0,0];
      for(let i=0;i<600;i++){
        const a=Math.floor(random()*teams.length);
        const b=(a+1+Math.floor(random()*(teams.length-1)))%teams.length;
        const r=simSolo1v1(teams[a],teams[b],null,null,{seed:91771+i});
        const k=/火圈|缩圈|判定/.test(r.winReason)?2:/百刀|补刀/.test(r.winReason)?1:/塔/.test(r.winReason)?3:0;
        result[k]++;
      }
      return result.map(n=>n/600);
    } finally { S=saved; Math.random=previousRandom; }
  })()`);
  // v2.2.17：韩国选手 +2 后同位置强弱差拉大，补刀获胜变多（原基准 0.55 / 0.25 / 0.14 / 0.06）
  const expected=[0.54,0.31,0.10,0.05];
  console.log('  1v1 一血 / 补刀 / 缩圈 / 推塔', distribution.map(p=>(100*p).toFixed(1)+'%').join(' / '));
  ok(distribution.every((p,i)=>Math.abs(p-expected[i])<=0.045),'T9：30 秒兵线下的 1v1 胜因分布');
}

function checkReplayAndSeries(run,ok){
  const ui=fs.readFileSync(path.join(__dirname,'../src/ui.js'),'utf8');
  const start=ui.indexOf('function matchCtx('), end=ui.indexOf('// 回放：1v1',start);
  const r=run(`(()=>{
    ${ui.slice(start,end)}
    const saved=S;
    try{
      newGame('BLG');
      const snap=JSON.stringify(S);
      const d=newDraft('BLG','TES','A',[]);
      d.ctx={gameSeed:98213};
      autoDraftRest(d);
      const fast=playGame(d);
      S=JSON.parse(snap);
      const G=createGame5(d,{record:true});
      while(!G.over && !G.fights.length) step5(G);
      const midFight=G.fights.some(F=>F.phase!=='over');
      while(!G.over) step5(G);
      const {rec,...game}=game5Result(G);
      const verifyRec = (recObj, durSec) => {
        const active=new Set(), started=new Set();
        const intervals=new Map();
        let last=0, goodEvents=true, hadOverlap=false;
        for(const e of recObj.ev){
          if(e[0]<last) goodEvents=false;
          last=e[0];
          if(e[1]==='FS') {
            started.add(e[2]); active.add(e[2]);
            if(active.size>=2) hadOverlap=true;
            intervals.set(e[2], {start:e[0], end:durSec, members:e[6]||[]});
          }
          if(e[1]==='FE') {
            if(!active.delete(e[2])) goodEvents=false;
            const iv=intervals.get(e[2]); if(iv) iv.end=e[0];
          }
          if(e[1]==='FA' && !active.has(e[2])) goodEvents=false;
          if(e[1]==='K' && e[6]!==null && !active.has(e[6])) goodEvents=false;
        }
        const extra=recObj.fightFrames.match(/.{14}/g)||[];
        let prevT=-1, monoFrames=true, overlapCovered=true;
        const frameByT=new Map();
        for(const f of extra){
          const ft=dec2(f,0), fid=dec2(f,2);
          if(ft<=prevT || ft%3===0 || !started.has(fid)) monoFrames=false;
          prevT=ft;
          frameByT.set(ft, f);
        }
        if(hadOverlap){
          for(let sec=1;sec<durSec;sec++){
            if(sec%3===0) continue;
            let nAct=0;
            for(const iv of intervals.values()) if(sec>iv.start && sec<iv.end) nAct++;
            if(nAct>=2 && !frameByT.has(sec)) overlapCovered=false;
          }
        }
        const okFlag=goodEvents && active.size===0 && recObj.f.length===durSec/3+1 && extra.length>0 &&
          extra.length*14===recObj.fightFrames.length && monoFrames && overlapCovered;
        const rest=JSON.stringify({...recObj,fightFrames:'',ev:recObj.ev.filter(e=>!['FS','FA','FE'].includes(e[1]))
          .map(e=>e[1]==='K'?e.slice(0,6):e),feed:recObj.feed.map(x=>x.slice(0,5))});
        const expansion=JSON.stringify(recObj).length/rest.length-1;
        return {okFlag, expansion, hadOverlap};
      };
      const baseCheck=verifyRec(rec, G.t);
      const matchups=[['BLG','TES'],['JDG','AL'],['T1','GEN'],['HLE','DK'],['G2','FNC'],['WBG','IG']];
      let allRecOk=baseCheck.okFlag, maxExpansion=baseCheck.expansion, sumExpansion=baseCheck.expansion;
      let overlapSamples=baseCheck.hadOverlap?1:0, sampleCount=1;
      for(let s=0;s<11;s++){
        S=JSON.parse(snap);
        const [ta,tb]=matchups[s%matchups.length];
        const ds=newDraft(ta,tb,s%2?'B':'A',[]);
        ds.ctx={gameSeed:98220+s*137};
        autoDraftRest(ds);
        const Gs=createGame5(ds,{record:true});
        while(!Gs.over) step5(Gs);
        const rs=game5Result(Gs).rec;
        const chk=verifyRec(rs, Gs.t);
        if(!chk.okFlag) allRecOk=false;
        if(chk.expansion>maxExpansion) maxExpansion=chk.expansion;
        sumExpansion+=chk.expansion;
        if(chk.hadOverlap) overlapSamples++;
        sampleCount++;
      }
      const avgExpansion=sumExpansion/sampleCount;
      let series=true;
      for(let seed=1501;seed<=1504;seed++){
        const match=()=>({a:'BLG',b:'TES',bo:3,ctx:{simSeed:seed,intl:true,ko:true}});
        S=JSON.parse(snap);
        const expected=simSeries(match(),true);
        const settled=JSON.stringify([expected,S.players,S.bonds,S.log]);
        S=JSON.parse(snap);
        const m=match(), M={item:{m},games:[],wa:0,wb:0,locked:[]};
        let chooser=simSolo1v1(m.a,m.b,null,null,soloSimOpts(M)).winner;
        while(M.wa<2&&M.wb<2){
          const other=chooser==='A'?'B':'A';
          const cp=chooser==='A'?m.a:m.b, op=other==='A'?m.a:m.b;
          const blue=aiChooseSide(cp,op,M.locked,matchCtx(M).gameSeed)==='blue'?chooser:other;
          const d=setDraftCtx(M,newDraft(m.a,m.b,blue,M.locked));
          autoDraftRest(d);
          const game=playGame(d);
          M.games.push(game);
          if(game.w==='A') M.wa++; else M.wb++;
          M.locked.push(...Object.values(game.picks.A).filter(Boolean),...Object.values(game.picks.B).filter(Boolean));
          chooser=game.w==='A'?'B':'A';
        }
        finishSeries(m,M.wa,M.wb,M.games,true);
        if(settled!==JSON.stringify([m,S.players,S.bonds,S.log])) series=false;
      }
      return {same:midFight && JSON.stringify(game)===JSON.stringify(fast),recOk:allRecOk,overlapSamples,avgExpansion,maxExpansion,series};
    } finally { S=saved; }
  })()`);
  ok(r.same && r.recOk && r.overlapSamples>0,`T1：快模与开团后快进的结算、录像时间线与重叠战斗恢复一致（重叠样本 ${r.overlapSamples}/12）`);
  ok(r.series,'T3：AI 系列赛和界面逐局路径一致');
  ok(r.avgExpansion<=0.30 && r.maxExpansion<=0.30,`录像新增空间不超过 30%（12 局均值 ${(r.avgExpansion*100).toFixed(1)}%，最大 ${(r.maxExpansion*100).toFixed(1)}%）`);
}

if(require.main===module){
  let failed=0;
  checkRealism(load(),(cond,msg)=>{
    console.log(`  ${cond?'✓':'✗'} ${msg}`);
    if(!cond) failed++;
  });
  process.exitCode=failed?1:0;
}
module.exports = {measureRealism, measureSkill, checkRealism, checkSolo, REALISM_BASELINE};
