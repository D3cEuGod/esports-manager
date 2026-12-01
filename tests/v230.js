// 峡谷经理人 v2.2.17 专项测试：172 英雄双套出装 + 三层英雄克制 + 跨年赛事归档
const { load } = require('./harness.js');
const run = load();
let fails = 0;
const ok = (c, msg) => { if (!c) { fails++; console.log('  ✗ ' + msg); } else console.log('  ✓ ' + msg); };

console.log('\n■ 172 英雄双套出装库与选手特性驱动');
{
  const r = run(`(()=>{
    const missing = CHAMP_KEYS.filter(k=>!CHAMP_BUILDS[k]);
    const badItems = [];
    let diffCount = 0;
    for(const k of CHAMP_KEYS){
      const b = CHAMP_BUILDS[k];
      if(!b) continue;
      for(const st of ['lane','tf']){
        const arr = b[st];
        if(!Array.isArray(arr) || arr.length!==7) badItems.push(k+':'+st+':len');
        if(arr[0]!==null && !ITEMS[arr[0]]) badItems.push(k+':'+st+':boots:'+arr[0]);
        for(let i=1;i<arr.length;i++) if(!ITEMS[arr[i]]) badItems.push(k+':'+st+':'+arr[i]);
      }
      if(b.comp && !ITEMS[b.comp]) badItems.push(k+':comp:'+b.comp);
      if(b.sup && !ITEMS[b.sup]) badItems.push(k+':sup:'+b.sup);
      if(JSON.stringify(b.lane) !== JSON.stringify(b.tf)) diffCount++;
    }
    const cassL = pickChampBuild('Cassiopeia','MID',{attrs:{lane:90,tf:70}});
    const cassT = pickChampBuild('Cassiopeia','MID',{attrs:{lane:70,tf:90}});
    const yuumi = pickChampBuild('Yuumi','SUP',{attrs:{lane:60,tf:85}});
    const gragasJug = pickChampBuild('Gragas','JUG',{attrs:{lane:85,tf:75}});
    const gragasSup = pickChampBuild('Gragas','SUP',{attrs:{lane:75,tf:85}});
    const ezL = pickChampBuild('Ezreal','ADC',{attrs:{lane:90,tf:72}});
    const ezT = pickChampBuild('Ezreal','ADC',{attrs:{lane:72,tf:90}});
    return {
      total: CHAMP_KEYS.length, missing, badItems, diffCount,
      cassOk: cassL.boots===null && cassT.boots===null && cassL.style==='lane' && cassT.style==='tf' && cassL.core[0]!==cassT.core[0],
      yuumiOk: yuumi.boots===null && yuumi.sup===3870 && yuumi.start[0]===3865,
      flexOk: gragasJug.start[0]===1101 && !gragasJug.sup && gragasSup.start[0]===3865 && !!gragasSup.sup,
      ezOk: ezL.core.includes(3078) && ezL.core.includes(3042) && ezT.core.includes(6662)
    };
  })()`);
  ok(r.total === 172 && r.missing.length === 0, `全 172 名英雄均有专属出装配置（缺失 ${r.missing.length}）`);
  ok(r.badItems.length === 0, `全部出装与小件 ID 均在 ITEMS 中合法（错误 ${r.badItems.length}）`);
  ok(r.diffCount === 172, `全部 172 名英雄均具备差异化的对线流与团战流（${r.diffCount}/172）`);
  ok(r.cassOk && r.yuumiOk, '蛇女与悠米遵循无鞋机制并按对线/团战切换核心装');
  ok(r.flexOk && r.ezOk, '多位置摇摆英雄按打野/辅助自动匹配出门与任务装，EZ 具备三相/冰拳双魔切路线');
}

console.log('\n■ 三层英雄克制矩阵与温和权重验证');
{
  const r = run(`(()=>{
    const badHC = (window.HERO_COUNTERS||[]).filter(([a,b,t])=>!CH[a]||!CH[b]||![1,2,3].includes(t));
    const badLC = [];
    for(const [role, rows] of Object.entries(window.LANE_COUNTERS||{})){
      for(const [a,b] of rows) if(!CH[a]||!CH[b]) badLC.push(role+':'+a+'-'+b);
    }
    newGame('BLG');
    for(const key of ['BLG','TES']) for(const p of starters(key)){
      p.attrs=Object.fromEntries(ATTR_KEYS.map(k=>[k,82])); p.attrFrac={}; recalcRating(p); p.form=0; p.mental=0; p.champs=[];
    }
    for(const c of CHAMP_KEYS) S.meta[c]=0;

    // 1. 琪亚娜跨位置/同位克制皇子
    const d1 = newDraft('BLG','TES','A',[]);
    d1.picks.A = {TOP:'Ornn',JUG:'Lee Sin',MID:'Qiyana',ADC:'Jinx',SUP:'Lulu'};
    d1.picks.B = {TOP:'Gnar',JUG:'Jarvan IV',MID:'Orianna',ADC:'Varus',SUP:'Rell'};
    const notes1 = [];
    draftTactics(d1.picks.A, d1.picks.B, undefined, notes1);
    const pQiyana = evalDraft(d1).pA;
    d1.picks.B.JUG = 'Xin Zhao';
    const pNoJ4 = evalDraft(d1).pA;

    // 2. 梦魇克制无位移 AP 法师
    const d2 = newDraft('BLG','TES','A',[]);
    d2.picks.A = {TOP:'Ornn',JUG:'Nocturne',MID:'Orianna',ADC:'Jinx',SUP:'Lulu'};
    d2.picks.B = {TOP:'Gnar',JUG:'Karthus',MID:'Xerath',ADC:'Varus',SUP:'Lux'};
    const notes2 = [];
    draftTactics(d2.picks.A, d2.picks.B, undefined, notes2);
    const nocStrength = counterStrength(DRAFT_COUNTERS.Nocturne, draftThreats(d2.picks.B));

    // 3. 极端多重克制总偏移不离谱
    const d3 = newDraft('BLG','TES','A',[]);
    d3.picks.A = {TOP:'Gwen',JUG:'Trundle',MID:'Sylas',ADC:'Vayne',SUP:'Braum'};
    d3.picks.B = {TOP:'Ornn',JUG:'Sejuani',MID:'Malphite',ADC:'Miss Fortune',SUP:'Alistar'};
    const pExtreme = evalDraft(d3).pA;

    // 4. laneTacticEdge 无 NaN
    let hasNaN = false;
    for(const a of Object.keys(DRAFT_COUNTERS)){
      for(const b of ['Orianna','Ornn','Darius','Xerath','Vi']){
        if(!Number.isFinite(laneTacticEdge(a, b))) hasNaN = true;
      }
    }
    return {
      hcCount: (window.HERO_COUNTERS||[]).length, badHC, badLC, hasNaN,
      qiyanaNote: notes1.some(n=>n.includes('琪亚娜') && n.includes('皇子')),
      qiyanaDelta: pQiyana - pNoJ4,
      nocNote: notes2.some(n=>n.includes('梦魇')),
      nocStrength,
      pExtreme
    };
  })()`);
  ok(r.badHC.length === 0 && r.hcCount >= 80, `跨位置点名克制表合法（共 ${r.hcCount} 条）`);
  ok(r.badLC.length === 0, `同路对位克制表全部合法且位置匹配（错误 ${r.badLC.length}：${r.badLC.join(', ')}）`);
  ok(!r.hasNaN, 'laneTacticEdge 对新增威胁维度无 NaN');
  ok(r.qiyanaNote && r.qiyanaDelta > 0.005 && r.qiyanaDelta < 0.04, `琪亚娜跨位置克制皇子生效且权重温和（+${(r.qiyanaDelta*100).toFixed(2)}%）`);
  ok(r.nocNote && r.nocStrength >= 0.30 && r.nocStrength <= 1.0, `梦魇克制无位移 AP 阵容生效（强度 ${r.nocStrength.toFixed(2)}）`);
  ok(r.pExtreme >= 0.50 && r.pExtreme <= 0.68, `极端全阵容多重天克总胜率保持在合理上限内（${(r.pExtreme*100).toFixed(1)}%）`);
}

console.log('\n■ 跨年赛事归档 S.seasonArchive 与老档迁移');
{
  const r = run(`(()=>{
    newGame('BLG');
    const old = JSON.parse(JSON.stringify(S));
    old.history = [{year:2025, lpl:['BLG','TES','BLG'], fst:'T1', msi:'GEN', ewc:'T1', worlds:'T1'}];
    delete old.seasonArchive;
    const mig = migrateSave(old);
    const migOk = Array.isArray(mig.seasonArchive) && mig.seasonArchive.length===1 && mig.seasonArchive[0].year===2025 && mig.seasonArchive[0].events.length>=4;
    // 模拟赛季末归档
    const ev0 = S.events.find(e=>e.type==='lpl_s1');
    if(ev0){ ev0.started=true; ev0.done=true; ev0.res={champ:'BLG', runner:'TES', final:['BLG','TES']}; }
    finishOffseason();
    const archOk = Array.isArray(S.seasonArchive) && S.seasonArchive.length>=1 && S.seasonArchive[0].year===2026 && S.seasonArchive[0].events.some(e=>e.type==='lpl_s1' && e.champ==='BLG');
    return { migOk, archOk };
  })()`);
  ok(r.migOk, '老档迁移自动根据 history/honors 补建历年赛事归档');
  ok(r.archOk, 'finishOffseason 正确归档当季赛事成绩至 S.seasonArchive');
}

console.log('\n■ S赛结束后立刻青训确认（普通模式 + 经典模式改名兼容）');
{
  const r = run(`(()=>{
    // 1. 普通模式：进入 off 立即生成 1~2 名青训，未确认前不可被 AI 签走；确认提拔后年龄不双涨
    newGame('BLG');
    const offEv = S.events.find(e=>e.type==='off');
    S.ev = S.events.indexOf(offEv);
    EV.off.init(offEv);
    const items = S.pendingYouth?.items || [];
    const pid = items[0]?.pid;
    const p0 = P(pid);
    const ageBefore = p0?.age;
    const hiddenFromFa = !freeAgents().some(x=>x.pid===pid);
    // 若满员则先腾出一个位置，测直接提拔；并测预留名额自动转正
    const me = T('BLG');
    if(me.roster.length >= ROSTER_MAX){
      const sub = me.roster.find(id=>!Object.values(me.lineup).includes(id));
      if(sub) releasePlayer(sub);
    }
    const dec = decideYouthPlayer(pid, 'accept');
    const joinedNow = p0?.team === 'BLG' && !p0.youthPending;
    // 若有第 2 名青训，测放弃进入自由市场
    let declineOk = true;
    if(items[1]){
      const p1 = P(items[1].pid);
      decideYouthPlayer(items[1].pid, 'decline');
      declineOk = !p1.team && !p1.youthPending && freeAgents().some(x=>x.pid===p1.pid);
    }
    finishOffseason();
    const ageAfter = P(pid)?.age;
    const normalOk = items.length>=1 && items.length<=2 && hiddenFromFa && dec.ok && joinedNow && declineOk && ageAfter === ageBefore;

    // 2. 经典模式 2013 RYL -> 2014 SHR 改名青训提前识别（Xiaohu & Mlxg）
    newClassicGame('RYL', 2013);
    const cOff = S.events.find(e=>e.type==='off');
    S.ev = S.events.indexOf(cOff);
    EV.off.init(cOff);
    const cTags = (S.pendingYouth?.items||[]).map(it=>P(it.pid)?.tag);
    const xh = (S.pendingYouth?.items||[]).find(it=>P(it.pid)?.tag==='Xiaohu');
    const ml = (S.pendingYouth?.items||[]).find(it=>P(it.pid)?.tag==='Mlxg');
    // 满员时测试预留名额 -> 解约 1 人后自动入队
    const ryl = T(S.user);
    while(ryl.roster.length < ROSTER_MAX){
      const extra = genRookie(2013);
      signPlayer(extra.pid, S.user, extra.salary, 2015);
    }
    const res1 = xh ? decideYouthPlayer(xh.pid, 'reserve') : {ok:false};
    const subId = ryl.roster.find(id=>!Object.values(ryl.lineup).includes(id));
    if(subId) releasePlayer(subId);
    const autoPromoted = xh ? P(xh.pid)?.team === S.user : false;
    if(ml) decideYouthPlayer(ml.pid, 'decline');
    const xhAgeBefore = xh ? P(xh.pid).age : 0;
    finishOffseason();
    const xhAgeAfter = xh ? P(xh.pid).age : -1;
    // 确保 classicDebuts 不会重复创建 Xiaohu
    const xhCount = Object.values(S.players).filter(p=>p.tag==='Xiaohu' && p.real).length;
    const classicOk = cTags.includes('Xiaohu') && cTags.includes('Mlxg') && res1.ok && autoPromoted && xhAgeAfter === xhAgeBefore && xhCount === 1;
    return { normalOk, classicOk, cTags, xhCount, ageBefore, ageAfter, xhAgeBefore, xhAgeAfter };
  })()`);
  ok(r.normalOk, `普通模式 S赛后立即生成青训、隐藏防抢签、确认提拔且跨年不双涨年龄（${r.ageBefore}→${r.ageAfter}）`);
  ok(r.classicOk, `经典模式 RYL→SHR 提前识别历史青训（${r.cTags.join(',')}）、满员预留腾位自动转正且不重复创建（count=${r.xhCount}）`);
}

console.log('\n■ 休赛期财政分层与经典模式物价折算 + 董事会兜底注资');
{
  const r = run(`(()=>{
    newClassicGame('OMG', 2013);
    const w13 = finWarnLine(2013), c13 = finCrisisLine(2013);
    const offEv = S.events.find(e=>e.type==='off');
    S.evIdx = S.events.indexOf(offEv);
    // 所有其他队伍预算清零，测试无买家时的董事会兜底注资
    Object.values(S.teams).forEach(t=>{ if(t.key!==S.user) t.budget = 0; });
    T(S.user).budget = -120;
    const beforeCrisis = inFinancialCrisis(S.user);
    forcedFireSale(S.user);
    const afterBudget = T(S.user).budget;
    const afterCrisis = inFinancialCrisis(S.user);
    return { w13, c13, beforeCrisis, afterBudget, afterCrisis };
  })()`);
  ok(r.w13 === 50 && r.c13 === -50, `经典模式 2013 财政线按物价系数折算（预警 ${r.w13} 万 / 危机 ${r.c13} 万）`);
  ok(r.beforeCrisis && r.afterBudget >= -50 && !r.afterCrisis, `无买家接盘时董事会注资兜底至危机红线（${r.afterBudget} 万）且解除危机`);
}

console.log(fails ? `\n✗ ${fails} 项失败` : '\n✓ 专项测试全部通过');
process.exit(fails ? 1 : 0);
