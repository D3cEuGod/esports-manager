// ================= 经典模式（2013 起，v2.2） =================
// 从 2013 年开档：每年按真实历史切换 LPL 队伍数与赛制、各赛区队名、国际赛事（MSI 2015 起，2020 为 MSC，
// EWC 2024 起，先锋赛与 LPL 三赛段 2025 起），2026 年起回到现行赛程。
// 真实新人按出道年份加入（2024 年为止），2025 年起改为随机新秀；休赛期按历史关键转会名单执行 AI 转会（玩家执教的队伍不受影响）；
// 一整个赛年无人签约的选手退役进入退役池，可被签回复出（能力 -3），退役满 3 年或年满 33 岁彻底退役。
// 本文件只在 S.classic 存在时生效，现行模式（2026 开档）行为不变。
const CLASSIC = window.CLASSIC || { years:{}, start:{}, debuts:[], transfers:[], champRelease:{} };
const CLASSIC_START_YEAR = 2013;
const CLASSIC_LAST_REAL_DEBUT = 2024;   // 2025 起随机新秀
const CLASSIC_MODERN_FROM = 2026;       // 2026 起用现行赛程
const CLASSIC_COMEBACK_PENALTY = 3;
const CLASSIC_POOL_YEARS = 3;
const CLASSIC_POOL_MAX_AGE = 33;
const isClassic = () => !!(typeof S!=='undefined' && S && S.classic);

// 每年配置：持续性设置（赛制、名额、赛区名）沿用最近一次设定；改名/扩军/名单只在当年生效
const CLASSIC_ONE_SHOT = new Set(['renames','regions','lplEntrants','lplExits']);
const _cfgCache = {};
function classicCfg(y){
  y = y ?? S.year;
  if(_cfgCache[y]) return _cfgCache[y];
  const out={regionNames:{}};
  for(const k of Object.keys(CLASSIC.years||{}).map(Number).sort((a,b)=>a-b)){
    if(k>y) break;
    const o=CLASSIC.years[k];
    for(const [key,v] of Object.entries(o)){
      if(CLASSIC_ONE_SHOT.has(key)) continue;
      if(key==='regionNames') Object.assign(out.regionNames, v);
      else if(key==='lpl') out.lpl=Object.assign({}, out.lpl||{}, v);
      else out[key]=v;
    }
  }
  return (_cfgCache[y]=out);
}
function classicRegionName(r, y){
  if(!isClassic()) return r;
  return (classicCfg(y).regionNames||{})[r] || r;
}
// 早年电竞圈的钱更少：2013 约为现在的 25%，2019 起恢复
const CLASSIC_MONEY = {2013:.25, 2014:.35, 2015:.45, 2016:.6, 2017:.72, 2018:.86};
function classicMoney(y){ if(!isClassic()) return 1; y=y??S.year; return y>=2019 ? 1 : (CLASSIC_MONEY[y] ?? .25); }

// ---------- 英雄上线年份 ----------
const CH_ALL = Object.assign({}, CH);
const CHAMP_KEYS_ALL = CHAMP_KEYS.slice();
const PRO_HEROES_ALL = Object.fromEntries(Object.entries(PROFESSIONAL_HEROES).map(([r,a])=>[r,a.slice()]));
function champReleased(c, y){ const r=(CLASSIC.champRelease||{})[c]; return !r || r<=y; }
function applyChampGate(){
  // 先完整恢复，再按存档年份移除未上线英雄（数组/对象原地修改，内核所有引用同步生效）
  for(const k of Object.keys(CH)) if(!CH_ALL[k]) delete CH[k];
  Object.assign(CH, CH_ALL);
  CHAMP_KEYS.length=0; CHAMP_KEYS.push(...CHAMP_KEYS_ALL);
  for(const r of Object.keys(PRO_HEROES_ALL)){ PROFESSIONAL_HEROES[r].length=0; PROFESSIONAL_HEROES[r].push(...PRO_HEROES_ALL[r]); }
  if(!isClassic()) return;
  const y=S.year;
  const gone=CHAMP_KEYS_ALL.filter(c=>!champReleased(c,y));
  if(!gone.length) return;
  const g=new Set(gone);
  gone.forEach(c=>delete CH[c]);
  const keep=CHAMP_KEYS_ALL.filter(c=>!g.has(c)); CHAMP_KEYS.length=0; CHAMP_KEYS.push(...keep);
  for(const r of Object.keys(PROFESSIONAL_HEROES)){
    const a=PRO_HEROES_ALL[r].filter(c=>!g.has(c));
    PROFESSIONAL_HEROES[r].length=0; PROFESSIONAL_HEROES[r].push(...a);
  }
  if(S.meta) gone.forEach(c=>delete S.meta[c]);
  if(S.players) Object.values(S.players).forEach(p=>{
    if(Array.isArray(p.champs)) p.champs=p.champs.filter(x=>CH[x.c]);
    if(Array.isArray(p.trainTargets)) p.trainTargets=p.trainTargets.filter(c=>CH[c]);
  });
}
// 新英雄上线：给对位选手一点基础熟练度，避免完全没人会玩
function classicNewChampNews(y){
  const fresh=CHAMP_KEYS_ALL.filter(c=>(CLASSIC.champRelease||{})[c]===y);
  if(fresh.length) addNews(`🆕 ${y} 年新英雄上线：${fresh.map(c=>CH_ALL[c].cn||c).join('、')}。`);
}

// ---------- 开档 ----------
const CLASSIC_NAT = {LPL:'CN', LSPL:'CN', LCK:'KR', LEC:'EU', LCS:'US', CBLOL:'BR', LCP:'TW'};
function classicMakeTeam(reg, t){
  let key=t.short; let n=2;
  while(S.teams[key]) key=t.short+'_'+(n++);
  const tier=t.tier||3;
  const budgetReg = reg==='LSPL' ? 'LCS' : reg;
  S.teams[key] = { key, short:t.short, name:t.name||t.short, cn:t.cn&&t.cn!==t.name?t.cn:'', region:reg, tier,
    budget: Math.round(teamStartBudget(budgetReg, tier)*(reg==='LSPL'?0.5:1)*classicMoney()), roster:[], lineup:{} };
  return S.teams[key];
}
function classicMakePlayer(d, year, reg, vet){
  const baseId=String(d.id).trim();
  let pid=baseId, n=2;
  while(S.players[pid]) pid=baseId+'_'+(n++);
  const r=srand(hash('classic:'+pid));
  const age = d.birth ? year-d.birth : (vet ? 20+Math.floor(r()*4) : 18+Math.floor(r()*3));
  const nat = d.nat||CLASSIC_NAT[reg]||'--';
  const rating = Math.min(99, (d.rating || 70) + krBonus(nat));
  const pl = { pid, tag:baseId, name:d.name||baseId, role:d.role, nat,
    age, rating, team:null, form:initialForm(baseId), mental:0, mvpN:0, champs:[], sub:!!d.sub, real:true, debutYear:year };
  openingAttrs(pl);
  initPlayerRegionalData(pl);
  rollStartMood(pl);
  pl.pot = isPot99(pl) ? 99 : Math.round(clamp(Math.max((d.peak ? d.peak+krBonus(nat) : rating), rating), rating, 98));
  pl.ratingYearStart = pl.rating;
  pl.salary = fairSalary(pl);
  pl.contract = year + 1 + Math.floor(r()*2);
  S.players[pid]=pl;
  return pl;
}
function newClassicGame(userShort, opts={}){
  S = { ver:4, year:CLASSIC_START_YEAR, user:null, teams:{}, players:{}, events:[], evIdx:0,
        news:[], honors:[], history:[], points:{}, rr:{}, meta:{}, patchNo:1, uid:1, lplOrder:null,
        log:{}, bonds:{}, classic:{ start:CLASSIC_START_YEAR, archive:{} } };
  applyChampGate();
  const start=CLASSIC.start||{};
  for(const reg of [...REGIONS,'LSPL']){
    for(const t of (start[reg]?.teams||[])){
      const team=classicMakeTeam(reg, t);
      for(const d of t.players||[]){
        const pl=classicMakePlayer(d, CLASSIC_START_YEAR, reg, true);
        pl.team=team.key; team.roster.push(pl.pid);
      }
    }
  }
  const userKey = Object.values(S.teams).find(t=>t.region==='LPL' && t.short===userShort)?.key
               || Object.values(S.teams).find(t=>t.region==='LPL')?.key;
  S.user=userKey;
  S.playerDevelopment=1; S.moodVer=1; S.potVer=2; S.legendsVer=1; S.attrsVer=1;
  newPatch();
  Object.values(S.players).forEach(p=>genChampPool(p,srand(hash(p.pid)),S.meta));
  stampClubs();
  if(opts.custom) setupCustomTeam(userKey, opts.custom);
  Object.values(S.teams).forEach(t=>{ if(!(opts.custom && t.key===userKey)) ensureRoster(t.key); autoLineup(t.key); trimRoster(t.key); });
  initTeamBonds(); seedMates();
  S.lplOrder = Object.values(S.teams).filter(t=>t.region==='LPL').map(t=>t.key);
  classicBuildSeason({rosterSetup:true});
  addNews(opts.custom
    ? `欢迎来到经典模式 ${S.year} 赛季！你创建了 ${S.teams[userKey].name}，接替原 ${opts.custom.seatShort} 的 LPL 席位，从 0 名选手开始组队。`
    : `欢迎来到经典模式 ${S.year} 赛季！你执掌 ${teamName(userKey)}，从 S3 时代出发，一路打到今天。`);
  addNews(`📜 经典模式：每年按真实历史调整联赛规模与赛制；真实新人按出道年份登场，2025 年起改为随机新秀。`);
}

// ---------- 赛程 ----------
const CLASSIC_SPLIT_NAME = { s1:'春季赛', s2:'夏季赛' };
function classicSplitName(split, y){
  const c=classicCfg(y);
  return (c.lpl?.splitNames||{})[split] || (c.lpl?.splits===3 ? SPLIT_CN[split] : CLASSIC_SPLIT_NAME[split]) || split;
}
function classicBuildSeason({rosterSetup=false}={}){
  const y=S.year, c=classicCfg(y);
  S.lplOrder = (S.lplOrder||[]).filter(k=>T(k) && T(k).region==='LPL');
  Object.values(S.teams).filter(t=>t.region==='LPL' && !S.lplOrder.includes(t.key)).forEach(t=>S.lplOrder.push(t.key));
  if(y>=CLASSIC_MODERN_FROM) return _origBuildSeason({rosterSetup});
  const mk=(type, extra={})=>Object.assign({type, stages:[], si:0, done:false, started:false, res:{}}, extra);
  const ev=[];
  const splits=c.lpl?.splits||2;
  const sp=(s)=>mk('lpl_'+s, {classic:true, split:s, cfg:(c.lpl||{})[s]||{}});
  if(splits===3){
    ev.push(sp('s1'), mk('fst'), mk('window'), sp('s2'), mk('msi'), mk('ewc'), mk('window'), sp('s3'), mk('lpl_rf'), mk('worlds'), mk('off'));
  } else {
    ev.push(sp('s1'));
    if(c.msi) ev.push(mk('msi',{classic:true, cfg:c.msi}));
    ev.push(mk('window'), sp('s2'));
    if(c.ewc) ev.push(mk('ewc'));
    if(c.lpl?.promo) ev.push(mk('c_promo',{classic:true, cfg:{n:c.lpl.promo}}));
    ev.push(mk('lpl_rf',{classic:true}), mk('worlds',{classic:true, cfg:c.worlds||{}}), mk('off'));
  }
  ev.forEach(e=>{ e.info = classicEventInfo(e, y); });
  S.events=ev;
  if(rosterSetup) S.events.unshift({type:'window', rosterSetup:true, stages:[], si:0, done:false, started:false, res:{}});
  S.evIdx=0; S.points={}; S.lplOrder.forEach(k=>S.points[k]=0);
  S.rr={}; S.log={};
}
function classicEventInfo(e, y){
  const c=classicCfg(y), base=EVENT_INFO[e.type]||{};
  const nLpl=S.lplOrder.length;
  if(/^lpl_s/.test(e.type) && e.classic){
    const f=e.cfg||{};
    const reg = (f.groups||1)>1 ? `${nLpl}队分${f.groups}组，组内${f.rounds===2?'双':'单'}循环BO${f.bo||3}` : `${nLpl}队${f.rounds>=4?'四':f.rounds===2?'双':'单'}循环BO${f.bo||3}`;
    const po = `季后赛${f.playoffs||8}队${f.ptype==='DE'?'双败':'单败'}BO5`;
    return { name:`LPL ${classicSplitName(e.split,y)}`, date:e.split==='s1'?'1月 - 4月':'6月 - 8月', loc:'中国',
      fmt:`✅ ${reg}。✅ ${po}，种子靠前的队伍首轮轮空。${f.note?'⚠️ '+f.note:''}` };
  }
  if(e.type==='msi' && e.classic){
    const m=c.msi||{};
    return { name:m.name==='MSC'?'MSC 季中杯':'MSI 季中冠军赛', date:'5月', loc:m.loc||'',
      fmt: m.fmt==='msc' ? '✅ LPL 与 LCK 春季赛前四共 8 队，两组单循环BO1，各组前二进入淘汰赛BO5。'
        : m.fmt==='de8' ? '✅ 六大赛区春季冠军 + LPL/LCK 亚军共 8 队，双败淘汰BO5。⚠️ 入围赛简化。'
        : '✅ 六大赛区春季冠军，双循环BO1，前四进入淘汰赛BO5。⚠️ 入围赛与外卡赛区简化。' };
  }
  if(e.type==='worlds' && e.classic){
    const w=c.worlds||{};
    const sl=w.slots||{};
    const slotTxt=REGIONS.map(r=>`${classicRegionName(r,y)} ${sl[r]||0}`).join('、');
    const fmt = w.fmt==='swiss' ? '入围赛 → 瑞士轮16队 → 八强淘汰赛BO5' : w.fmt==='playin' ? '入围赛 → 小组赛16队（4组双循环BO1）→ 八强淘汰赛BO5' : '小组赛（4组双循环BO1）→ 八强淘汰赛BO5';
    return { name:`全球总决赛（S${y-2010}）`, date:'10月 - 11月', loc:w.loc||'', fmt:`✅ 名额：${slotTxt}。✅ ${fmt}。⚠️ 外卡赛区未纳入。` };
  }
  if(e.type==='lpl_rf' && e.classic){
    return { name:'LPL 世界赛资格赛', date:'9月', loc:'中国', fmt:`✅ 夏季赛冠军为一号种子，其余名额按全年积分；最后一个名额由积分紧随其后的两队BO5决出。` };
  }
  if(e.type==='c_promo'){
    return { name:'LPL 升降级赛', date:'8月', loc:'中国', fmt:`✅ LPL 夏季赛排名最后 ${e.cfg.n} 名对阵次级联赛前 ${e.cfg.n} 名，BO5 胜者下赛季进入 LPL。` };
  }
  if(e.type==='window') return null;
  if(e.type==='off') return null;
  return base.name ? { ...base } : null;
}

// ---------- 季后赛对阵（标准种子 + 头部轮空） ----------
function bracketOrder(B){ let o=[1]; while(o.length<B){ const n=o.length*2; o=o.flatMap(s=>[s, n+1-s]); } return o; }
function byeBracket(seeds, bo){
  const n=seeds.length; let B=1; while(B<n) B*=2;
  const order=bracketOrder(B).map(s=>s<=n?seeds[s-1]:null);
  const nodes=[], elim=[]; let level=order.map(t=>t?{team:t}:null), col=0, rid=0;
  const totalRounds=Math.log2(B);
  const roundName=k=>{ const left=totalRounds-k; return left===1?'决赛':left===2?'半决赛':left===3?'八强赛':left===4?'十六强赛':'首轮'; };
  for(let k=0;k<totalRounds;k++){
    const next=[]; const lost=[]; let row=0, played=false;
    for(let i=0;i<level.length;i+=2){
      const a=level[i], b=level[i+1];
      if(a && b){
        const id='R'+k+'_'+(rid++);
        nodes.push({id, a:a.team??a.ref, b:b.team??b.ref, bo, label:roundName(k), col, row:row++});
        next.push({ref:{w:id}}); lost.push({l:id}); played=true;
      } else next.push(a||b);
    }
    elim.unshift(...lost.reverse());
    if(played) col++;
    level=next.map(x=>x && x.ref ? {ref:x.ref} : x);
  }
  // 名次：冠军、亚军，再依次是更早出局的轮次
  const fin=nodes[nodes.length-1];
  const places=[{w:fin.id}, ...elim];
  nodes.forEach(nd=>{ nd.a = nd.a; nd.b = nd.b; });
  return {nodes, places, finalId:fin.id};
}
function playoffBracket(seeds, cfg){
  const bo=cfg.pbo||5;
  if(cfg.ptype==='DE' && seeds.length===8) return {nodes:de8Nodes(seeds,bo), places:DE8_PLACES, finalId:'GF'};
  return byeBracket(seeds, bo);
}

// ---------- LPL 赛段（经典） ----------
function classicGroups(teams, g, names){
  const out={}; const nm=names||(g===2?['东部赛区','西部赛区']:Array.from({length:g},(_,i)=>`${'ABCD'[i]}组`));
  nm.forEach(n=>out[n]=[]);
  teams.forEach((t,i)=>{ const row=Math.floor(i/g), c=i%g; out[nm[row%2?g-1-c:c]].push(t); });
  return out;
}
const CLASSIC_SPLIT = {
  init(ev){
    const f=ev.cfg||{}; const teams=S.lplOrder.slice();
    const g=f.groups||1;
    const groups = g>1 ? classicGroups(teams, g, f.groupNames) : {'常规赛':teams};
    const rounds=f.rounds||1;
    const st=mkRR('常规赛', groups, f.bo||3, Object.fromEntries(Object.keys(groups).map(k=>[k, rounds>=2])));
    if(rounds>=4){ // 早年双循环每轮两局：再追加一遍双循环
      const extra=mkRR('常规赛', groups, f.bo||1, Object.fromEntries(Object.keys(groups).map(k=>[k,true])));
      const off=Math.max(...st.matches.map(m=>m.rnd));
      extra.matches.forEach(m=>{ m.rnd+=off; m.label=m.label.replace(/第(\d+)轮/, (_,d)=>`第${+d+off}轮`); });
      st.matches.push(...extra.matches);
    }
    ev.stages.push(st);
  },
  next(ev){
    const f=ev.cfg||{}; const st=ev.stages[ev.si];
    if(ev.si===0){
      const gs=Object.keys(st.groups);
      const tables=gs.map(gn=>rrTable(st,gn).map(r=>r.t));
      // 多组时按组内名次交错排种子（各组第一 > 各组第二 …）
      const standing=[]; const maxL=Math.max(...tables.map(t=>t.length));
      for(let i=0;i<maxL;i++){ const tier=tables.map(t=>t[i]).filter(Boolean); standing.push(...tier); }
      ev.res.reg=standing;
      const n=Math.min(f.playoffs||8, standing.length);
      const br=playoffBracket(standing.slice(0,n), f);
      ev.res.finalId=br.finalId;
      ev.stages.push(mkBR('季后赛', br.nodes, br.places));
    } else {
      const top=brPlaces(st).filter(Boolean);
      const final=[...top, ...ev.res.reg.filter(t=>!top.includes(t))];
      ev.res.final=final; ev.res.champ=top[0]; ev.res.runner=top[1];
      ev.res.s3teams=final.slice();
      const table = ev.split==='s1' ? [80,50,30,30,20,20,10,10] : ev.split==='s2' ? [100,70,50,40,30,30,20,20] : [90,70,50,30,30,20,20];
      addPoints(ev.split==='s3' ? final.slice(1) : final, table);
      S.lplOrder=final; ev.done=true;
      const nm=`${S.year} LPL ${classicSplitName(ev.split)}`;
      recordHonor({ ev:'lpl_'+ev.split, name:nm, champ:top[0], runner:top[1], finalMatch:st.matches.find(m=>m.nid===ev.res.finalId) });
      addNews(`🏆 ${teamName(top[0])} 夺得${nm}冠军！`);
      splitEnd(ev.split, final);
    }
  }
};

// ---------- 升降级赛（2013–2017） ----------
EV.c_promo = {
  init(ev){
    const n=ev.cfg.n||1;
    const lplBottom=S.lplOrder.slice(-n).reverse().filter(k=>k!==S.user || T(k).region==='LPL');
    let lspl=regionRank('LSPL','s2').slice();
    if(T(S.user)?.region==='LSPL'){ lspl=[S.user, ...lspl.filter(k=>k!==S.user)]; }
    lspl=lspl.slice(0,n);
    const pairs=lplBottom.map((k,i)=>[k,lspl[i]]).filter(p=>p[0]&&p[1]);
    ev.res.pairs=pairs;
    ev.stages.push(mkBR('升降级赛', pairs.map(([a,b],i)=>({id:'P'+i,a,b,bo:5,label:'升降级赛 BO5',col:0,row:i})), pairs.map((_,i)=>({w:'P'+i}))));
  },
  next(ev){
    const st=ev.stages[0]; const up=[], down=[];
    ev.res.pairs.forEach(([lpl,lspl],i)=>{ const m=st.matches.find(x=>x.nid==='P'+i); if(m.w===lspl){ up.push(lspl); down.push(lpl); } });
    S.classic.pendingPromo={up, down};
    ev.done=true;
    if(up.length) addNews(`⬆️ 升降级赛结果：${up.map(teamName).join('、')} 升入 LPL，${down.map(teamName).join('、')} 降入次级联赛。`);
    else addNews('🛡️ 升降级赛结果：LPL 队伍全部保级成功。');
    if(down.includes(S.user)) addNews(`⚠️ ${teamName(S.user)} 降级了！下赛季将在次级联赛征战并直接参加升级赛；你也可以在首页选择改去执教另一支 LPL 队伍。`);
    if(up.includes(S.user)) addNews(`🎉 ${teamName(S.user)} 重返 LPL！`);
  }
};

// ---------- 世界赛资格赛（经典） ----------
function classicLplSeeds(n){
  const last=[...S.events].reverse().find(e=>/^lpl_s/.test(e.type) && e.done);
  const champ=last?.res?.champ;
  const rest=S.lplOrder.filter(t=>t!==champ).sort((a,b)=>(S.points[b]||0)-(S.points[a]||0));
  return {champ, rest};
}
const CLASSIC_RF = {
  init(ev){
    const n=Math.max(1,(classicCfg().worlds?.slots||{}).LPL||3);
    const {champ, rest}=classicLplSeeds(n);
    ev.res.slots=n; ev.res.seeds=[champ, ...rest.slice(0,Math.max(0,n-2))];
    if(n<2){ ev.res.seeds=[champ]; ev.res.skip=true; return; }
    ev.res.cands=[rest[n-2],rest[n-1]];
    ev.stages.push(mkBR('最后一个世界赛名额',[{id:'Q',a:rest[n-2],b:rest[n-1],bo:5,label:`争夺LPL${n}号种子`}],[{w:'Q'}]));
  },
  next(ev){ const w=brPlaces(ev.stages[0])[0]; ev.res.seeds.push(w); ev.done=true;
    addNews(`🌍 LPL世界赛代表确定：${ev.res.seeds.map((t,i)=>`${i+1}号种子 ${teamName(t)}`).join('，')}。`); }
};

// ---------- MSI / MSC（经典） ----------
function regionChamp(r, split){
  if(r==='LPL'){ const e=S.events.find(x=>x.type==='lpl_'+split); return e?.res?.final||[]; }
  return regionRank(r, split);
}
function classicPrize(pl, table){ intlPrize(pl, table); }
const CLASSIC_MSI = {
  init(ev){
    const m=ev.cfg||{};
    if(m.fmt==='msc'){
      const lpl=regionChamp('LPL','s1').slice(0,4), lck=regionChamp('LCK','s1').slice(0,4);
      const gA=[lpl[0],lck[1],lpl[2],lck[3]].filter(Boolean), gB=[lck[0],lpl[1],lck[2],lpl[3]].filter(Boolean);
      ev.res.teams=[...gA,...gB];
      ev.stages.push(mkRR('小组赛',{A组:gA,B组:gB},1,{}));
      ev.res.phase='groups2';
      return;
    }
    const teams=REGIONS.map(r=>regionChamp(r,'s1')[0]).filter(Boolean);
    if(m.fmt==='de8'){
      teams.push(regionChamp('LPL','s1')[1], regionChamp('LCK','s1')[1]);
      const s=teams.filter(Boolean).sort((a,b)=>(REGION_STR[T(b).region]-REGION_STR[T(a).region]) || (teamOvr(b)-teamOvr(a)));
      ev.res.teams=s;
      const seeds=[s[0],s[1],s[2],s[3],s[4],s[5],s[6],s[7]];
      ev.stages.push(mkBR('对阵图阶段',de8Nodes(seeds,5),DE8_PLACES));
      ev.res.phase='de8'; ev.res.finalId='GF';
      return;
    }
    ev.res.teams=teams;
    ev.stages.push(mkRR('小组赛',{小组赛:teams},1,{小组赛:true}));
    ev.res.phase='rr';
  },
  next(ev){
    const m=ev.cfg||{};
    if(ev.res.phase==='rr' || ev.res.phase==='groups2'){
      const st=ev.stages[0];
      let semis;
      if(ev.res.phase==='rr'){ const t=rrTable(st,'小组赛').map(r=>r.t); semis=[t[0],t[3],t[1],t[2]]; }
      else { const A=rrTable(st,'A组').map(r=>r.t), B=rrTable(st,'B组').map(r=>r.t); semis=[A[0],B[1],B[0],A[1]]; }
      const k=seNodes(semis,5,5);
      ev.stages.push(mkBR('淘汰赛',k.nodes,k.places));
      ev.res.phase='ko'; ev.res.finalId='F';
      return;
    }
    const st=ev.stages[ev.stages.length-1];
    const pl=brPlaces(st); ev.res.champ=pl[0]; ev.res.runner=pl[1]; ev.res.order=pl; ev.done=true;
    const nm=`${S.year} ${m.name==='MSC'?'MSC 季中杯':'MSI 季中冠军赛'}`;
    recordHonor({ ev:'msi', name:nm, champ:pl[0], runner:pl[1], finalMatch:st.matches.find(x=>x.nid===ev.res.finalId) });
    addNews(`🏆 ${teamName(pl[0])}（${classicRegionName(T(pl[0]).region)}）夺得${nm}冠军！`);
    awardEventTraits('msi', pl[0], pl.slice(-2));
    classicPrize(pl,[1000,500,250,250,100,100,60,60]);
  }
};

// ---------- 全球总决赛（经典） ----------
function classicWorldsSeeds(){
  const w=classicCfg().worlds||{}; const sl=w.slots||{};
  const seeds={LPL:(S.events.find(e=>e.type==='lpl_rf')?.res?.seeds||[]).slice(0,sl.LPL||0)};
  REGIONS.filter(r=>r!=='LPL').forEach(r=>seeds[r]=regionRank(r,'s2').slice(0,sl[r]||0));
  return seeds;
}
function drawGroups(teams, g){
  // teams 已按种子强弱排序；按档分组并尽量避免同赛区同组
  const G=Array.from({length:g},()=>[]);
  const pots=[]; for(let i=0;i<teams.length;i+=g) pots.push(shuffle(teams.slice(i,i+g)));
  for(const pot of pots){
    for(const t of pot){
      const open=G.map((x,i)=>i).filter(i=>G[i].length===Math.min(...G.map(x=>x.length)));
      const ok=open.filter(i=>!G[i].some(x=>T(x).region===T(t).region));
      G[(ok.length?ok:open)[0]].push(t);
    }
  }
  return G;
}
function seedSort(seeds){
  const out=[]; const maxN=Math.max(...REGIONS.map(r=>(seeds[r]||[]).length));
  for(let i=0;i<maxN;i++){
    REGIONS.slice().sort((a,b)=>REGION_STR[b]-REGION_STR[a]).forEach(r=>{ const t=(seeds[r]||[])[i]; if(t && !out.includes(t)) out.push(t); });
  }
  return out;
}
const CLASSIC_WORLDS = {
  init(ev){
    const w=ev.cfg||{}; const seeds=classicWorldsSeeds(); ev.res.seeds=seeds;
    const all=seedSort(seeds);
    if(w.fmt==='groups' || !w.fmt){
      ev.res.direct=all; ev.res.phase='groups';
      CLASSIC_WORLDS.groups(ev, all);
      return;
    }
    // 入围赛：每个赛区靠后的种子打入围；直通名额按 direct 配置
    const dir=w.direct||{}; const direct=[], playin=[];
    REGIONS.forEach(r=>(seeds[r]||[]).forEach((t,i)=>(i<(dir[r]??99)?direct:playin).push(t)));
    const need=16-direct.length;
    ev.res.direct=seedSort(Object.fromEntries(REGIONS.map(r=>[r,(seeds[r]||[]).filter(t=>direct.includes(t))])));
    ev.res.need=need;
    if(need<=0 || playin.length<=need){ ev.res.direct=[...ev.res.direct, ...playin]; ev.res.phase='main'; CLASSIC_WORLDS.main(ev); return; }
    const pi=playin.sort((a,b)=>teamOvr(b)-teamOvr(a));
    const groups=pi.length>=6 ? classicGroups(pi,2,['入围赛 A组','入围赛 B组']) : {'入围赛':pi};
    ev.stages.push(mkRR('入围赛', groups, 1, {}));
    ev.res.phase='playin';
  },
  groups(ev, teams){
    const g=drawGroups(teams, 4);
    const groups={}; g.forEach((x,i)=>groups[`${'ABCD'[i]}组`]=x);
    ev.stages.push(mkRR('小组赛', groups, 1, Object.fromEntries(Object.keys(groups).map(k=>[k,true]))));
    ev.res.phase='groups';
  },
  main(ev){
    const w=ev.cfg||{}; const teams=ev.res.direct;
    if(w.fmt==='swiss'){ ev.stages.push(mkSwiss('瑞士轮', teams.slice(0,16))); ev.res.phase='swiss'; }
    else CLASSIC_WORLDS.groups(ev, teams);
  },
  ko(ev, eight){
    const k=seNodes(eight,5,5);
    ev.stages.push(mkBR('淘汰赛（八强-决赛）',k.nodes,k.places)); ev.res.phase='ko';
  },
  next(ev){
    const st=ev.stages[ev.stages.length-1];
    if(ev.res.phase==='playin'){
      const gs=Object.keys(st.groups); const tables=gs.map(g=>rrTable(st,g).map(r=>r.t));
      const order=[]; const L=Math.max(...tables.map(t=>t.length));
      for(let i=0;i<L;i++) tables.forEach(t=>t[i]&&order.push(t[i]));
      const adv=order.slice(0,ev.res.need);
      addNews(`🌍 世界赛入围赛结束：${adv.map(teamName).join('、')} 晋级正赛。`);
      ev.res.direct=[...ev.res.direct, ...adv];
      CLASSIC_WORLDS.main(ev);
      return;
    }
    if(ev.res.phase==='groups'){
      const gs=Object.keys(st.groups); const t=gs.map(g=>rrTable(st,g).map(r=>r.t));
      const a=t[0]||[], b=t[1]||[], c=t[2]||[], d=t[3]||[];
      CLASSIC_WORLDS.ko(ev, [a[0],b[1],c[0],d[1],b[0],a[1],d[0],c[1]]);
      return;
    }
    if(ev.res.phase==='swiss'){
      const adv=st.teams.filter(t=>st.rec[t][0]===3).sort((a,b)=>st.rec[a][1]-st.rec[b][1]);
      let hi=adv.slice(0,4), lo=adv.slice(4).reverse(); const pairs=[];
      for(let i=0;i<40;i++){ const L=i?shuffle(lo):lo; if(hi.every((h,j)=>T(h).region!==T(L[j]).region)){lo=L;break;} }
      hi.forEach((h,i)=>pairs.push(h,lo[i]));
      CLASSIC_WORLDS.ko(ev, [pairs[0],pairs[1],pairs[4],pairs[5],pairs[2],pairs[3],pairs[6],pairs[7]]);
      return;
    }
    const pl=brPlaces(st); ev.res.champ=pl[0]; ev.res.runner=pl[1]; ev.done=true;
    const nm=`${S.year} 全球总决赛`;
    recordHonor({ ev:'worlds', name:nm, champ:pl[0], runner:pl[1], finalMatch:st.matches.find(m=>m.nid==='F') });
    addNews(`🏆🏆 ${teamName(pl[0])}（${classicRegionName(T(pl[0]).region)}）捧起召唤师杯，成为 S${S.year-2010} 全球总决赛冠军！`);
    awardEventTraits('worlds', pl[0], []);
    classicPrize(pl,[3000,1500,700,700,350,350,350,350]);
  }
};

// ---------- 事件分派：经典事件走经典实现，其余原样 ----------
function wrapEv(type, impl){
  const orig=EV[type];
  EV[type]={ init(ev){ return ev.classic ? impl.init(ev) : orig.init(ev); }, next(ev){ return ev.classic ? impl.next(ev) : orig.next(ev); } };
}
['lpl_s1','lpl_s2','lpl_s3'].forEach(t=>wrapEv(t, CLASSIC_SPLIT));
wrapEv('lpl_rf', CLASSIC_RF);
wrapEv('msi', CLASSIC_MSI);
wrapEv('worlds', CLASSIC_WORLDS);

// ---------- 引擎钩子 ----------
const _origBuildSeason = buildSeason;
buildSeason = function(opts){ return isClassic() ? classicBuildSeason(opts) : _origBuildSeason(opts); };
const _origEventInfo = eventInfo;
eventInfo = function(ev){ if(ev && ev.info && !isRosterSetup(ev)) return ev.info; return _origEventInfo(ev); };
const _origSkipPhase = eventSkipPhase;
eventSkipPhase = function(ev=curEvent()){
  if(!ev || !ev.classic || ev.done) return _origSkipPhase(ev);
  if(/^lpl_s/.test(ev.type)){
    if(!ev.started) return {label:'跳过常规赛', stopsAt:'季后赛', stages:[]};
    if(ev.si!==0 || ev.stages[0]?.kind!=='rr') return null;
    return {label:'跳过常规赛', stopsAt:'季后赛', stages:[ev.stages[0]]};
  }
  if(ev.type==='worlds' || ev.type==='msi'){
    if(!ev.started) return {label:ev.type==='msi'?'跳过小组赛':'跳过世界赛小组/瑞士轮', stopsAt:'淘汰赛', stages:[]};
    const st=ev.stages[ev.si];
    if(!st || ev.res.phase==='ko' || ev.res.phase==='de8') return null;
    if(st.kind==='rr' && st.name==='入围赛') return null;
    if(st.kind==='rr' || st.kind==='swiss') return {label:ev.type==='msi'?'跳过小组赛':'跳过世界赛小组/瑞士轮', stopsAt:'淘汰赛', stages:[st]};
  }
  return null;
};
const _origTransferWindowOpen = transferWindowOpen;
transferWindowOpen = function(){
  const ev=curEvent();
  if(isClassic() && ev && ev.classic && ev.type==='lpl_s1' && !ev.started && !isRosterSetup(S.events[S.evIdx-1])) return true;
  return _origTransferWindowOpen();
};
// 钱按年份打折：身价/工资、赛段收入、国际赛奖金
const _origPlayerValue = playerValue;
playerValue = function(p){ const v=_origPlayerValue(p); return isClassic() ? Math.max(3, Math.round(v*classicMoney())) : v; };
const _origSplitEnd = splitEnd;
splitEnd = function(split, order){
  if(!isClassic()) return _origSplitEnd(split, order);
  const before=Object.fromEntries(Object.values(S.teams).map(t=>[t.key,t.budget]));
  _origSplitEnd(split, order);
  const k=classicMoney();
  if(k<1) Object.values(S.teams).forEach(t=>{ if(before[t.key]!=null) t.budget=Math.round(before[t.key]+(t.budget-before[t.key])*k); });
};
const _origIntlPrize = intlPrize;
intlPrize = function(pl, table){ const k=classicMoney(); return _origIntlPrize(pl, k<1 ? table.map(x=>Math.round(x*k)) : table); };
// 停用的队伍不再补人
const _origEnsureRoster = ensureRoster;
ensureRoster = function(key){ const t=T(key); if(!t || t.defunct) return; return _origEnsureRoster(key); };
// 解散的队伍不能再签人（AI 自由球员签约、抢人、报价都经过这里）
const _origCanTeamFitForeign = canTeamFitForeign;
canTeamFitForeign = function(team, p){ if(!team || team.defunct || team.region==='DEFUNCT') return false; return _origCanTeamFitForeign(team, p); };
// 旧存档修复：已被签进解散队的选手放回自由市场
function classicFreeDefunctPlayers(){
  const freed=[];
  Object.values(S.teams).filter(t=>t.defunct && t.roster.length).forEach(t=>{
    t.roster.map(P).filter(Boolean).forEach(p=>{ if(p.team===t.key){ p.team=null; p.sub=false; freed.push(p); } });
    t.roster=[]; t.lineup={};
  });
  return freed;
}
SPLIT_CN.s1 = SPLIT_CN.s1 || '第一赛段';

// ---------- 休赛期（finishOffseason 在年份 +1 后调用） ----------
function classicOffseasonHook(prevYear){
  if(!isClassic()) return;
  const y=S.year;
  applyChampGate();
  classicNewChampNews(y);
  const freed=classicFreeDefunctPlayers();
  if(freed.some(p=>p.real)) addNews(`🔓 ${freed.filter(p=>p.real).slice(0,8).map(playerTag).join('、')} 所在的队伍已解散，现为自由球员。`);
  classicRetirementPass(y);
  classicTeamChanges(y);
  if(y<=CLASSIC_LAST_REAL_DEBUT) classicDebuts(y);
  if(y===CLASSIC_LAST_REAL_DEBUT+1) addNews('🌱 真实新人时代结束：从本赛季起，新秀均为随机生成。');
  classicTransfers(y);
  S.classic.squeezed=[];
}
// 一整个赛年无人签约 → 退役进入退役池；池中选手退役满 3 年或年满 33 岁彻底退役
function classicRetirementPass(y){
  const retired=[], expired=[], back=[];
  Object.values(S.players).forEach(p=>{
    if(p.legend) return;
    if(p.retired){
      if(p.retirePool && (y-(p.retiredYear||y)>=CLASSIC_POOL_YEARS || p.age>=CLASSIC_POOL_MAX_AGE)){ p.retirePool=false; expired.push(p); }
      else if(p.retirePool && p.rating>=74 && rnd()<0.12){ classicComeback(p.pid, null); back.push(p); }
      return;
    }
    if(p.team){ p.faSeasons=0; return; }
    p.faSeasons=(p.faSeasons||0)+1;
    if(p.faSeasons>=2){ p.retired=true; p.retirePool=true; p.retiredYear=y; p.faSeasons=0; retired.push(p); }
  });
  const notable=a=>a.filter(p=>p.real||p.rating>=72).sort((a,b)=>b.rating-a.rating);
  const r=notable(retired); if(r.length) addNews(`👋 一整年无人问津，${r.slice(0,10).map(playerTag).join('、')}${r.length>10?` 等 ${r.length} 人`:''} 宣布退役（进入退役池，仍可复出）。`);
  const b=notable(back); if(b.length) addNews(`🔙 ${b.map(playerTag).join('、')} 宣布复出，重新进入自由市场。`);
}
function retiredPool(){ return Object.values(S.players).filter(p=>p.retired && p.retirePool && !p.legend); }
function classicComeback(pid, teamKey){
  const p=P(pid); if(!p || !p.retired || !p.retirePool) return {ok:false, msg:'该选手无法复出。'};
  if(teamKey){
    const t=T(teamKey); if(!t) return {ok:false, msg:'队伍不存在。'};
    if(t.roster.length>=ROSTER_MAX) return {ok:false, msg:`阵容已满（最多 ${ROSTER_MAX} 人），先放走一名选手。`};
  }
  p.retired=false; p.retirePool=false; p.faSeasons=0; p.comebackYear=S.year;
  const target=Math.max(45, p.rating-CLASSIC_COMEBACK_PENALTY);
  const vals=Object.fromEntries(Object.entries(p.attrs||{}).map(([k,v])=>[k,v-CLASSIC_COMEBACK_PENALTY]));
  if(p.attrs) setAttrProfile(p, vals, target); else p.rating=target;
  p.rating=target; p.ratingYearStart=Math.min(p.ratingYearStart||target, target);
  p.salary=fairSalary(p);
  if(teamKey){
    signPlayer(pid, teamKey, p.salary, S.year+1);
    if(teamKey!==S.user) autoLineup(teamKey);
    addNews(`🔙 ${playerTag(p)} 宣布复出，加盟 ${teamName(teamKey)}（免转会费，能力 -${CLASSIC_COMEBACK_PENALTY}）。`);
  }
  return {ok:true, msg:`${playerTag(p)} 复出成功。`};
}
// 队伍变化：升降级、扩军、改名、退出
function classicFindTeam(short, regs, useAliases=true){
  const list = Object.values(S.teams).filter(t=>!t.defunct && (!regs || regs.includes(t.region)));
  return list.find(t=>t.short===short)
      || (useAliases ? list.find(t=>Array.isArray(t.aliases) && t.aliases.includes(short)) : undefined);
}
function classicRename(t, d){
  const old=t.short;
  if(d.short && d.short!==old){
    if(!Array.isArray(t.aliases)) t.aliases=[];
    if(!t.aliases.includes(old)) t.aliases.push(old);
    t.short=d.short;
  }
  if(d.name) t.name=d.name;
  if(d.cn!=null) t.cn=d.cn&&d.cn!==t.name?d.cn:'';
  t.roster.map(P).filter(Boolean).forEach(p=>{ p.club=teamName(t.key); });   // 改名不算转会
  return old;
}
function classicDisband(t){
  if(t.key===S.user) return false;
  t.roster.map(P).filter(Boolean).forEach(p=>{ p.team=null; p.sub=false; });
  t.roster=[]; t.lineup={}; t.defunct=true; t.formerRegion=t.region; t.region='DEFUNCT';
  return true;
}
function classicTeamChanges(y){
  const c=classicCfg(y); const cy=CLASSIC.years?.[y]||{}; const log=[];
  // 1) 升降级结果
  const pr=S.classic.pendingPromo;
  if(pr){ pr.up.forEach(k=>T(k)&&(T(k).region='LPL')); pr.down.forEach(k=>T(k)&&(T(k).region='LSPL')); S.classic.pendingPromo=null; }
  // 2) 改名（席位转让）
  for(const [from,d] of Object.entries(cy.renames||{})){
    const t=classicFindTeam(from, null, false); if(!t) continue;
    classicRename(t,d); log.push(`${from} → ${t.short}`);
  }
  // 3) 各赛区名单（authoritative：列出的就是当年该赛区全部队伍）
  for(const [reg, spec] of Object.entries(cy.regions||{})){
    const list=spec.teams||spec;
    const regs = reg==='LPL' ? ['LPL','LSPL'] : [reg];
    const keep=new Set();
    for(const d of list){
      let t=classicFindTeam(d.short, regs, false) || (d.from && classicFindTeam(d.from, d.anyRegion ? null : regs, false));
      if(t && t.key===S.user && t.region!==reg) t=null;
      if(t && d.from && t.short===d.from && d.short!==d.from) { classicRename(t,d); log.push(`${d.from} → ${d.short}`); }
      if(!t){ t=classicMakeTeam(reg, d); log.push(`${reg==='LPL'?'LPL':classicRegionName(reg,y)} 新军 ${t.short}`); }
      t.region=reg; if(d.name) t.name=d.name; if(d.cn) t.cn=d.cn!==t.name?d.cn:'';
      keep.add(t.key);
    }
    Object.values(S.teams).filter(t=>t.region===reg && !keep.has(t.key)).forEach(t=>{
      if(t.key===S.user){ return; }
      if(reg==='LPL' && spec.toLSPL!==false){ t.region='LSPL'; log.push(`${t.short} 离开 LPL`); }
      else if(classicDisband(t)) log.push(`${t.short} 解散`);
    });
  }
  // 4) 退出联赛的队伍（席位出售/解散）：选手全部成为自由球员
  for(const short of cy.lplExits||[]){
    const t=classicFindTeam(short, ['LPL','LSPL'], false); if(!t || t.key===S.user) continue;
    if(classicDisband(t)) log.push(`${t.short} 退出联赛`);
  }
  // 5) LPL 扩军：优先从次级联赛升入，否则新建
  for(const d of cy.lplEntrants||[]){
    let t=classicFindTeam(d.short, ['LPL','LSPL'], false);
    if(t && t.region==='LPL') continue;
    if(!t) t=classicMakeTeam('LPL', d); else { t.region='LPL'; if(d.name) t.name=d.name; }
    log.push(`LPL 扩军 ${t.short}`);
  }
  // 6) 按当年真实队伍数调整：不足从次级联赛按排名补，超出则把排名最末的队伍移入次级联赛
  const target=c.lpl?.teams;
  if(target){
    const lpl=()=>Object.values(S.teams).filter(t=>t.region==='LPL');
    const lsplRank=()=>{ const rk=(S.rr?.LSPL?.s2)||[]; return Object.values(S.teams).filter(t=>t.region==='LSPL').sort((a,b)=>{ const ia=rk.indexOf(a.key), ib=rk.indexOf(b.key); return (ia<0?99:ia)-(ib<0?99:ib) || teamOvr(b.key)-teamOvr(a.key); }); };
    let guard=0;
    while(lpl().length<target && guard++<30){
      const t=lsplRank()[0] || classicMakeTeam('LSPL',{short:`NEW${guard}`, name:`LPL 新军 ${guard}`, tier:4});
      t.region='LPL'; log.push(`${t.short} 升入 LPL`);
    }
    const order=(S.lplOrder||[]).filter(k=>T(k)&&T(k).region==='LPL');
    while(lpl().length>target && guard++<60){
      const worst=[...order].reverse().find(k=>k!==S.user && T(k).region==='LPL') || lpl().filter(t=>t.key!==S.user).sort((a,b)=>teamOvr(a.key)-teamOvr(b.key))[0]?.key;
      if(!worst) break; T(worst).region='LSPL'; log.push(`${T(worst).short} 移出 LPL`);
    }
  }
  // 7) 次级联赛至少保留 4 队，供升降级赛
  if(c.lpl?.promo){
    let n=Object.values(S.teams).filter(t=>t.region==='LSPL').length, i=1;
    while(n<4){ classicMakeTeam('LSPL',{short:`LS${i}`, name:`次级联赛 ${i} 队`, tier:5}); n++; i++; }
  }
  S.lplOrder=(S.lplOrder||[]).filter(k=>T(k)&&T(k).region==='LPL');
  Object.values(S.teams).filter(t=>t.region==='LPL'&&!S.lplOrder.includes(t.key)).forEach(t=>S.lplOrder.push(t.key));
  if(log.length) addNews(`🏟️ ${y} 赛季联赛变动：${log.join('；')}。LPL 共 ${S.lplOrder.length} 支队伍。`);
}
// 休赛期伊始提前准备玩家俱乐部下赛季的历史青训新人，供 S 赛结束后立刻确认去留
function classicPrepareUserYouth(nextYear){
  if(!S.classic || !S.user) return [];
  const me = T(S.user); if(!me) return [];
  const aliases = new Set([me.short, ...(me.aliases||[])].filter(Boolean));
  const cy = CLASSIC.years?.[nextYear] || {};
  for(const [from, d] of Object.entries(cy.renames || {})){
    if(aliases.has(from) && d && d.short) aliases.add(d.short);
  }
  for(const spec of Object.values(cy.regions || {})){
    const list = spec?.teams || spec || [];
    for(const d of list){
      if(d && d.from && aliases.has(d.from) && d.short) aliases.add(d.short);
    }
  }
  const list = (CLASSIC.debuts||[]).filter(d => d.year === nextYear && d.team && aliases.has(d.team));
  const pids = [];
  for(const d of list){
    if(Object.values(S.players).some(p => p.tag === d.id && p.real && p.role === d.role)) continue;
    const reg = d.region || me.region || 'LPL';
    const pl = classicMakePlayer(d, nextYear, reg, false);
    pl.rookie = true;
    pl.debutYear = nextYear;
    pl.youthPending = true;
    pl.homeTeam = S.user;
    genChampPool(pl, srand(hash(pl.pid)), S.meta);
    pids.push(pl.pid);
  }
  return pids;
}
// 真实新人登场：进入真实出道队（含玩家队、LSPL 降级队与历史改名队），满员或解散则成为自由球员
function classicDebuts(y){
  const list=(CLASSIC.debuts||[]).filter(d=>d.year===y);
  const joined=[], free=[];
  for(const d of list){
    if(Object.values(S.players).some(p=>p.tag===d.id && p.real && p.role===d.role)) continue;
    const reg=d.region||'LPL';
    const pl=classicMakePlayer(d, y, reg, false);
    pl.rookie=true;
    genChampPool(pl, srand(hash(pl.pid)), S.meta);
    const regs = reg==='LPL' ? ['LPL','LSPL'] : [reg];
    const t=d.team && (classicFindTeam(d.team, regs) || classicFindTeam(d.team));
    if(t && t.key===S.user){
      // 本队新秀：由玩家选择留下或放进自由市场（未决定前 AI 不会签他）
      pl.homeTeam = t.key;
      (S.classic.pendingRookies = S.classic.pendingRookies || []).push(pl.pid);
      joined.push(pl);
      addNews(`🌱 青训新人 ${playerTag(pl)}（${ROLE_CN[pl.role]}，能力 ${pl.rating}）出道，等待你决定留下还是放进自由市场。`);
    } else if(t){
      // 新秀照样进真实战队：比同位置首发强就顶替他（满员时把他挤到本赛区自由市场），
      // 否则当替补（满员时放走该队最弱的替补）。同一年同队多名新秀依次处理，本年新秀互不挤占。
      autoLineup(t.key);
      let guard=0;
      while(t.roster.length>=ROSTER_MAX && guard++<3){
        const cur=P(t.lineup[pl.role]);
        const fresh=cur && (cur.classicTransferYear===y || (cur.real && cur.debutYear===y));
        if(cur && pl.rating>cur.rating && !fresh) classicReleasePlayer(t, cur);
        else if(!classicReleaseBench(t, pl.role, y, true)) break;
        autoLineup(t.key);
      }
      // 挤不出位置（替补全是本年新人、首发是球星）时允许暂时多带 1 名替补，下个休赛期再精简
      if(t.roster.length<=ROSTER_MAX){ signPlayer(pl.pid, t.key, pl.salary, y+2); autoLineup(t.key); joined.push(pl); }
      else { releaseToRegionMarket(pl, reg); free.push(pl); }
    } else { releaseToRegionMarket(pl, reg); free.push(pl); }
  }
  const sq=S.classic.squeezed||[]; S.classic.squeezed=[];
  if(sq.length) addNews(`🔁 新秀上位，${sq.slice(0,8).join('、')}${sq.length>8?` 等 ${sq.length} 人`:''} 被挤出首发阵容，进入本赛区自由市场。`);
  if(list.length){
    const top=[...joined,...free].sort((a,b)=>b.pot-a.pot).slice(0,8);
    addNews(`🌟 ${y} 年新人登场：共 ${list.length} 名真实新秀出道，其中 ${free.length} 人进入自由市场。值得关注：${top.map(p=>`${playerTag(p)}（${ROLE_CN[p.role]}${p.team?' · '+teamName(p.team):' · 自由身'}）`).join('、')}。`);
  }
}
// 真实转会：按历史年份把真实选手转至目标队伍（玩家执教的队伍不受影响）
function classicReleaseBench(t, role, y, rookie=false){
  autoLineup(t.key);
  const startersSet = new Set(Object.values(t.lineup));
  const bench = t.roster.map(P).filter(p=>p && !startersSet.has(p.pid));
  // 优先放走本赛季没刚加盟的人（真实转会/真实新秀最后才考虑），同位置替补 > 任意替补 > 同位置首发 > 任何人
  const isFresh = p => p.classicTransferYear===y || (p.real && p.debutYear===y);
  const weakest = list => list.slice().sort((a,b)=>a.rating-b.rating)[0] || null;
  const all = t.roster.map(P).filter(Boolean);
  // 新秀：替补都是本年新人时，顶掉同位置首发（球星除外），不去动其他位置的首发
  const tiers = rookie
    ? [bench.filter(p=>p.role===role), bench, all.filter(p=>p.role===role && p.rating<=STAR_KEEP_RATING)]
    : [bench.filter(p=>p.role===role), bench, all.filter(p=>p.role===role), all];
  const drop = tiers.map(l=>weakest(l.filter(p=>!isFresh(p)))).find(Boolean)
            || (rookie ? null : tiers.map(l=>weakest(l)).find(Boolean));
  if(!drop) return false;
  classicReleasePlayer(t, drop);
  return true;
}
// 本队新秀的去留（界面弹窗调用）
function classicPendingRookies(){
  if(!S || !S.classic || !Array.isArray(S.classic.pendingRookies)) return [];
  S.classic.pendingRookies = S.classic.pendingRookies.filter(pid=>{ const p=P(pid); return p && !p.team && !p.retired && p.homeTeam===S.user; });
  return S.classic.pendingRookies.map(P);
}
function classicRookieDecide(pid, keep, dropPid){
  const p=P(pid), t=T(S.user); if(!p || !t) return {ok:false, msg:'找不到该新秀。'};
  if(keep){
    if(t.roster.length>=ROSTER_MAX){
      const d=dropPid && P(dropPid);
      if(!d || d.team!==S.user) return {ok:false, need:'drop', msg:`阵容已满（最多 ${ROSTER_MAX} 人），先选一名放走的选手。`};
      classicReleasePlayer(t, d);
      addNews(`👋 为了留下新秀，${playerTag(d)} 离开 ${teamName(S.user)}，进入本赛区自由市场。`);
    }
    signPlayer(p.pid, S.user, p.salary, S.year+2);
    addNews(`🌱 青训新人 ${playerTag(p)}（${ROLE_CN[p.role]}，能力 ${p.rating}）留在了你的队伍！`);
  } else {
    delete p.homeTeam;
    releaseToRegionMarket(p, t.region);
    addNews(`🌱 你把青训新人 ${playerTag(p)} 放进了自由市场。`);
  }
  S.classic.pendingRookies = (S.classic.pendingRookies||[]).filter(x=>x!==pid);
  return {ok:true};
}
// 被挤出队：进入本赛区自由市场（本休赛期只有本赛区的队能签）
function classicReleasePlayer(t, p){
  t.roster = t.roster.filter(x=>x!==p.pid);
  for(const r of ROLES) if(t.lineup[r]===p.pid) delete t.lineup[r];
  p.team = null; p.sub = false;
  releaseToRegionMarket(p, t.region);
  if(p.real && p.rating>=75) (S.classic.squeezed=S.classic.squeezed||[]).push(`${playerTag(p)}（${t.short}）`);
}
function classicTransfers(y){
  const list=(CLASSIC.transfers||[]).filter(tr=>tr.year===y);
  if(!list.length) return;
  const moved=[];
  const players=Object.values(S.players);
  for(const tr of list){
    const regs = tr.region==='LPL' ? ['LPL','LSPL'] : [tr.region];
    const t = classicFindTeam(tr.team, regs) || classicFindTeam(tr.team);
    if(!t) continue;
    for(const rawId of (tr.players||[])){
      const keyId=String(rawId).toLowerCase();
      const p=players.find(x=>x.real && !x.retired && String(x.tag||'').toLowerCase()===keyId);
      if(!p) continue;
      if(p.team===S.user) continue;
      if(typeof isUserHomeProtected==='function' && isUserHomeProtected(p)) continue;
      if(t.key===S.user){
        const loc = p.team ? teamName(p.team) : '自由市场';
        addNews(`📰 转会提示：现实中 ${playerTag(p)} 此时加盟了你的队伍，他在${loc}。`);
        continue;
      }
      if(p.team===t.key){ p.classicTransferYear=y; continue; }
      while(t.roster.length>=ROSTER_MAX){
        if(!classicReleaseBench(t, p.role, y)) break;
      }
      const from=p.team;
      signPlayer(p.pid, t.key, fairSalary(p), y+2);
      p.classicTransferYear=y;
      autoLineup(t.key);
      if(from && T(from)) autoLineup(from);
      moved.push(`${playerTag(p)}（${from?teamName(from):'自由身'} → ${teamName(t.key)}）`);
    }
  }
  if(moved.length){
    addNews(`🔀 ${y} 赛季真实转会：${moved.slice(0,10).join('、')}${moved.length>10?` 等 ${moved.length} 笔`:''}。`);
  }
}

// ---------- 降级后改执教另一支 LPL 队伍 ----------
function classicSwitchTeam(key){
  const t=T(key); if(!isClassic() || !t || t.region!=='LPL') return {ok:false, msg:'只能改去执教 LPL 队伍。'};
  if(T(S.user)?.region!=='LSPL') return {ok:false, msg:'只有队伍降级后才能换队。'};
  const old=S.user; S.user=key;
  addNews(`🧳 你离开 ${teamName(old)}，接手 LPL 队伍 ${teamName(key)}。`);
  return {ok:true, msg:`已改为执教 ${teamName(key)}。`};
}

// 读档：按存档年份恢复英雄上线状态
function classicOnLoad(){ applyChampGate(); }
// 开现行档前恢复完整英雄池；读档后按年份重新屏蔽未上线英雄
const _origNewGame = newGame;
newGame = function(...a){ S=null; applyChampGate(); return _origNewGame(...a); };
const _origMigrateSave = migrateSave;
migrateSave = function(s){
  const prev=S; S=s; applyChampGate(); if(s && s.classic && s.teams && s.players) classicFreeDefunctPlayers(); S=prev;
  return _origMigrateSave(s);
};
