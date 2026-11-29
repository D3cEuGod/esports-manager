// ================= 峡谷模拟内核（1v1 SOLO 对线 + 5v5 召唤师峡谷） =================
// 同一套代码两种跑法：极速后台（直接跑完）与实时观战（UI 按倍速逐秒 step）。
// 依赖 engine.js 的全局：CH、ROLES、P、lineupMap、champFit、matchRating、evalDraft、draftPower、
// compInfo、playerTag、teamName、rnd、randn、clamp、sigmoid、mentalTier、playerTraits、pressureOf
const SIM_VER = 1;
const SIM_RATE5 = 15;   // 5v5 观战 1x：1 秒 = 15 秒游戏时间
const SIM_RATE1 = 8;    // 1v1 观战 1x：1 秒 = 8 秒游戏时间

// ---------------- 装备库（Data Dragon 装备 id） ----------------
// [中文名, 价格, 类别]  类别：start 出门 / comp 小件 / boots 鞋 / core 成装 / sup 辅助任务装
const ITEMS = {
  1055:['多兰之刃',450,'start'], 1056:['多兰之戒',400,'start'], 1054:['多兰之盾',450,'start'],
  2003:['生命药水',50,'start'], 3865:['世界地图集',400,'start'],
  1101:['焰爪幼崽',450,'start'], 1102:['风行幼崽',450,'start'], 1103:['苔足幼崽',450,'start'],
  1036:['长剑',350,'comp'], 1052:['增幅典籍',400,'comp'], 1028:['红水晶',400,'comp'], 1004:['仙女护符',200,'comp'],
  1037:['十字镐',875,'comp'], 1058:['无用大棒',1200,'comp'], 1018:['灵巧披风',600,'comp'], 1001:['鞋子',300,'comp'],
  3006:['狂战士胫甲',1100,'boots'], 3020:['法师之靴',1100,'boots'], 3047:['铁板靴',1200,'boots'],
  3111:['水银之靴',1250,'boots'], 3158:['明朗之靴',900,'boots'], 3009:['轻灵之靴',1000,'boots'],
  // 射手
  3031:['无尽之刃',3450,'core'], 3087:['斯塔缇克电刃',2900,'core'], 6672:['海妖杀手',3000,'core'],
  3094:['疾射火炮',2650,'core'], 3036:['多米尼克领主的致意',3000,'core'], 3072:['饮血剑',3400,'core'],
  3046:['幻影之舞',2650,'core'], 3085:['卢安娜的飓风',2650,'core'], 6675:['纳沃利迅刃',2650,'core'],
  3508:['夺萃之镰',2900,'core'], 3026:['守护天使',3200,'core'], 6676:['收集者',3000,'core'], 3033:['凡性的提醒',3000,'core'],
  // 战士
  3078:['三相之力',3333,'core'], 6631:['挺进破坏者',3300,'core'], 3071:['黑色切割者',3000,'core'],
  3053:['斯特拉克的挑战护手',3200,'core'], 6333:['死亡之舞',3300,'core'], 3748:['巨型九头蛇',3300,'core'],
  3074:['贪欲九头蛇',3400,'core'], 3161:['朔极之矛',3100,'core'], 6694:['赛瑞尔达的怨恨',3000,'core'],
  3156:['玛莫提乌斯之噬',3100,'core'], 3065:['振奋盔甲',2900,'core'],
  // 刺客
  3142:['幽梦之灵',2800,'core'], 6692:['星蚀',2900,'core'], 6697:['狂妄',3000,'core'], 3814:['夜之锋刃',2800,'core'],
  6701:['机会',2700,'core'], 3179:['暗影阔剑',2400,'core'], 6696:['公理圆弧',3000,'core'],
  // 法师
  6655:['卢登的伙伴',2750,'core'], 3089:['灭世者的死亡之帽',3500,'core'], 3135:['虚空之杖',3000,'core'],
  4645:['影焰',3200,'core'], 3157:['中娅沙漏',3250,'core'], 3003:['大天使之杖',2900,'core'],
  6653:['兰德里的折磨',3000,'core'], 3165:['莫雷洛秘典',2950,'core'], 3102:['女妖面纱',3000,'core'],
  4646:['风暴狂涌',2900,'core'], 3116:['瑞莱的冰晶节杖',2600,'core'], 6657:['时光之杖',2600,'core'],
  3100:['巫妖之祸',2900,'core'], 4633:['峡谷制造者',3100,'core'], 3152:['海克斯科技火箭腰带',2600,'core'],
  // 坦克
  3068:['日炎圣盾',2700,'core'], 6665:['千变者贾修',3200,'core'], 3075:['荆棘之甲',2450,'core'],
  3143:['兰顿之兆',2700,'core'], 4401:['自然之力',2800,'core'], 3742:['亡者的板甲',2900,'core'],
  6662:['冰脉护手',2900,'core'], 3110:['冰霜之心',2500,'core'], 2502:['无终恨意',2800,'core'],
  8020:['深渊面具',2650,'core'], 3084:['心之钢',3000,'core'],
  // 辅助
  3870:['梦想制造者',400,'sup'], 3869:['天球对立',400,'sup'], 3877:['血之歌',400,'sup'], 3871:['扎扎克的世界尖刺',400,'sup'],
  3504:['炽热香炉',2200,'core'], 6617:['月石再生器',2200,'core'], 3107:['救赎',2300,'core'], 3222:['米凯尔的祝福',2300,'core'],
  6616:['流水法杖',2250,'core'], 2065:['舒瑞娅的战歌',2200,'core'], 3190:['钢铁烈阳之匣',2200,'core'],
  3050:['基克的聚合',2200,'core'], 3109:['骑士之誓',2300,'core'], 4005:['帝国指令',2250,'core'],
};
const ITEM_CN = id => ITEMS[id] ? ITEMS[id][0] : '';
const itemIconUrl = id => `https://ddragon.leagueoflegends.com/cdn/${window.DDRAGON_VER||'16.2.1'}/img/item/${id}.png`;

// 出装路线：start 出门、boots 鞋、core 成装顺序、comp 合成中显示的小件
const BUILDS = {
  adc:      {start:[1055,2003], boots:3006, comp:1036, core:[6672,3031,3036,3046,3072,3026]},
  adcrit:   {start:[1055,2003], boots:3006, comp:1036, core:[6675,3031,3046,3036,3072,3026]},
  apcarry:  {start:[1056,2003], boots:3020, comp:1052, core:[6655,4645,3089,3135,3157,3102]},
  apmage:   {start:[1056,2003], boots:3020, comp:1052, core:[6655,3157,3089,3135,4645,3102]},
  apburn:   {start:[1056,2003], boots:3020, comp:1052, core:[6653,3116,3089,3135,3157,3165]},
  apassn:   {start:[1056,2003], boots:3020, comp:1052, core:[4646,4645,3089,3135,3157,3100]},
  apfighter:{start:[1056,2003], boots:3111, comp:1052, core:[4633,6653,3157,3089,3135,3065]},
  adassn:   {start:[1055,2003], boots:3158, comp:1036, core:[3142,6697,3814,6694,6333,3156]},
  adfight:  {start:[1055,2003], boots:3047, comp:1037, core:[3078,3071,3053,6333,3065,3156]},
  adbrawl:  {start:[1054,2003], boots:3047, comp:1037, core:[6631,3071,3053,6333,3065,3748]},
  tank:     {start:[1054,2003], boots:3047, comp:1028, core:[3068,6665,3075,4401,3143,3742]},
  jugad:    {start:[1101], boots:3047, comp:1036, core:[3142,6692,6333,3053,3071,3156]},
  jugbr:    {start:[1101], boots:3047, comp:1037, core:[3078,3071,6333,3053,3065,3742]},
  jugtank:  {start:[1103], boots:3111, comp:1028, core:[3068,6665,4401,3075,3143,3742]},
  jugap:    {start:[1102], boots:3020, comp:1052, core:[6653,3157,3089,3135,3116,3102]},
  enchant:  {start:[3865,2003], boots:3158, comp:1004, sup:3870, core:[6617,3504,3107,3222,6616,2065]},
  tanksup:  {start:[3865,2003], boots:3047, comp:1028, sup:3869, core:[3190,3050,3109,3107,8020,6665]},
  adsup:    {start:[3865,2003], boots:3158, comp:1036, sup:3877, core:[3142,6697,3814,6694,6333,3156]},
  apsup:    {start:[3865,2003], boots:3020, comp:1052, sup:3871, core:[6653,4005,3116,3157,3165,3135]},
};
const MELEE_MID = new Set(['Yone','Yasuo','Akali','Sylas','Diana','Naafiri','Galio','Ambessa','Pantheon','Lissandra','Swain','Annie','Gragas','Rumble','Taliyah','Cho\'Gath','Neeko','LeBlanc','Twisted Fate',"Qiyana","Zed","Talon","Katarina","Fizz","Kassadin","Ekko","Irelia","Tryndamere"]);
const RANGED_X = new Set(['Jayce','Kennen','Gnar','Vayne','Corki','Ezreal','Zoe','Twisted Fate','LeBlanc','Neeko','Taliyah','Swain','Annie','Lissandra','Nidalee','Karthus','Kindred','Graves','Zyra','Brand','Hwei','Mel','Ashe','Senna','Seraphine','Ziggs','Smolder','Lillia',"Akshan","Quinn","Teemo","Kayle","Heimerdinger"]);
function isRanged(c){
  const ch = CH[c]; if(!ch) return false;
  if(RANGED_X.has(c)) return true;
  if(ch.roles.includes('ADC')) return true;
  if(ch.dmg==='AP' && ch.roles.includes('MID') && !MELEE_MID.has(c)) return true;
  if(ch.roles[0]==='SUP' && ch.tags.includes('protect') && !ch.tags.includes('engage')) return true;
  return false;
}
function archetype(c, role){
  const ch = CH[c]; if(!ch) return 'adfight';
  const t = new Set(ch.tags), ap = ch.dmg==='AP', ad = ch.dmg==='AD';
  const tanky = (t.has('engage')||t.has('protect')) && !t.has('scale') && !t.has('split') && !t.has('pick') || ['Ornn','Sion','K\'Sante','Malphite','Cho\'Gath','Zac','Sejuani','Maokai','Skarner','Amumu','Rell','Alistar','Leona','Nautilus','Braum','Tahm Kench','Taric','Poppy'].includes(c);
  if(role==='SUP'){
    if(tanky || (t.has('engage') && !t.has('poke'))) return 'tanksup';
    if(ad && !ch.roles.includes('ADC')) return 'adsup';
    if(ch.tags.includes('poke') && !ch.tags.includes('protect')) return 'apsup';
    return 'enchant';
  }
  if(role==='JUG'){
    if(tanky) return 'jugtank';
    if(ap) return 'jugap';
    if(t.has('pick') && !t.has('engage')) return 'jugad';
    return 'jugbr';
  }
  if(role==='ADC'){
    if(ap) return 'apmage';
    if(c==='Yunara'||c==='Yasuo'||c==='Yone'||c==='Tristana'||c==='Nilah') return 'adcrit';
    return 'adc';
  }
  if(role==='MID'){
    if(ad){ if(c==='Yone'||c==='Yasuo') return 'adcrit'; if(ch.roles.includes('ADC')) return 'adc'; return t.has('pick')?'adassn':'adfight'; }
    if(tanky) return 'tank';
    if(MELEE_MID.has(c) && (t.has('pick')||t.has('early'))) return 'apassn';
    if(t.has('scale')) return 'apcarry';
    return 'apmage';
  }
  // TOP
  if(tanky) return 'tank';
  if(ap) return t.has('scale')||t.has('split') ? 'apfighter' : 'apburn';
  if(ch.roles.includes('ADC')) return 'adc';
  if(t.has('split')||t.has('pick')) return 'adfight';
  return 'adbrawl';
}

// ---------------- 紧凑编码（回放存储用） ----------------
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const B64I = (()=>{ const m={}; for(let i=0;i<64;i++) m[B64[i]]=i; return m; })();
const enc1 = v => B64[clamp(Math.round(v),0,63)];
const enc2 = v => { v = clamp(Math.round(v),0,4095); return B64[v>>6] + B64[v&63]; };
const dec1 = (s,i) => B64I[s[i]]||0;
const dec2 = (s,i) => ((B64I[s[i]]||0)<<6) | (B64I[s[i+1]]||0);
const hyp = (x,y) => Math.sqrt(x*x + y*y);   // 比 Math.hypot 快很多
const fmtSec = sec => { sec = Math.max(0, Math.floor(sec)); return `${String(Math.floor(sec/60)).padStart(2,'0')}:${String(sec%60).padStart(2,'0')}`; };
function wpick(arr, wfn, random){
  let tot = 0; const w = arr.map(x=>{ const v=Math.max(0.0001, wfn(x)); tot+=v; return v; });
  let r = random()*tot;
  for(let i=0;i<arr.length;i++){ r-=w[i]; if(r<=0) return arr[i]; }
  return arr[arr.length-1];
}
const pickOne = (a, random) => a[Math.floor(random()*a.length)];
const matchRandom = seed => srand(seed ?? (rnd()*0x100000000 >>> 0));

// =====================================================================
//                       1v1 SOLO 中路对线状态机
// =====================================================================
// 位置 s ∈ [0,1]：0 = A 方防御塔一侧，1 = B 方防御塔一侧；A 塔在 0.06，B 塔在 0.94
const SOLO_TW = {A:0.06, B:0.94};
const SOLO_LAST_TICK = 12*60 - 1;
const XP_LV = [0,0,280,660,1140,1720,2400,3180,4060,5040,6120,7300,8580,9960,11440,13020,14700,16480,18360];
const lvlOf = xp => { let l=1; while(l<18 && xp>=XP_LV[l+1]) l++; return l; };

function attrOffset(p, key){ return p?.attrs ? p.attrs[key]-p.rating : 0; }
function soloFighter(side, pl, c, role, random){
  const ch = CH[c];
  const react=attrOffset(pl,'react');
  const mr=(pl ? matchRating(pl,pl.role,{}) : 70)+champFit(pl,c,pl?pl.role:role)*.8
    + .55*attrOffset(pl,'lane')+.15*react;
  const tags = new Set(ch.tags);
  const ranged = isRanged(c);
  const arche = archetype(c, ranged && role!=='SUP' ? (ch.roles.includes('ADC')?'ADC':'MID') : (role==='SUP'?'MID':role));
  const b = BUILDS[arche] || BUILDS.adfight;
  const start = b.start[0] >= 1101 && b.start[0] <= 1103 ? (ch.dmg==='AP'?1056:1055) : (b.start[0]===3865 ? (ch.dmg==='AP'?1056:1055) : b.start[0]);
  const tr = playerTraits(pl);
  return {
    side, pid: pl?pl.pid:null, tag: playerTag(pl), role: pl?pl.role:role, champ:c, cn: ch.cn, mr, react, ranged, tags, arche, build:b, tr,
    mental: mentalTier(pl),
    s: side==='A'?0.38:0.62, hp:1, mp:1, lvl:1, xp:0, cs:0, gold:500-ITEMS[start][1]-50*2, items:[start], pots:2, potT:0,
    flash:0, sum2: (tags.has('early')||tags.has('pick')) ? 'ig' : (ranged ? 'bar' : 'ig'), s2cd:0,
    recall:0, away:0, trd: 4+random()*4, comboCd:0, invested: ITEMS[start][1], dead:false, mood:0
  };
}
function soloMaxHp(f){ return 560 + 92*(f.lvl-1) + (f.items.includes(1054)?110:f.items.includes(1055)?80:f.items.includes(1056)?70:0) + (f.invested>1200?150:0); }
// 单位时间伤害（相对数值）：等级 + 装备 + 发挥 + 英雄前期强度
function soloDps(f){
  const early = (f.tags.has('early')?0.12:0) + (f.tags.has('pick')?0.06:0) - (f.tags.has('scale')?0.05:0);
  return (55 + 9*f.lvl) * (1 + f.invested/3200) * Math.exp((f.mr-80)/38) * (1+early) * (f.lvl>=6 ? 1.12 : 1);
}

function simSolo1v1(teamA, teamB, pickA, pickB, opts){
  const game = createSolo(teamA, teamB, pickA, pickB, opts);
  while(!game.over) soloStep(game);
  return soloResult(game);
}
function createSolo(teamA, teamB, pickA, pickB, opts){
  const luA = lineupMap(teamA), luB = lineupMap(teamB);
  const pa = pickA || defaultSoloPick(teamA);
  const pb = pickB || defaultSoloPick(teamB);
  const plA = (pa.pid && P(pa.pid)) || luA[pa.role] || Object.values(luA)[0];
  const plB = (pb.pid && P(pb.pid)) || luB[pb.role] || Object.values(luB)[0];
  const cA = pa.champ && CH[pa.champ] ? pa.champ : defaultSoloPick(teamA).champ;
  const cB = pb.champ && CH[pb.champ] ? pb.champ : defaultSoloPick(teamB).champ;
  const random = matchRandom(opts?.seed);
  const g = {
    random, kind:'solo', teamA, teamB, t:90, over:false, winner:null, winReason:'',
    F:{A:soloFighter('A', plA, cA, pa.role, random), B:soloFighter('B', plB, cB, pb.role, random)},
    wave:0.5, waveT:29, waveN:0, tw:{A:1, B:1}, ring:0, log:[], fx:null, fxT:0,
    first:{lv2:null, lv6:null},
    rec: opts && opts.record ? [] : null
  };
  g.F.A.maxhp = soloMaxHp(g.F.A); g.F.B.maxhp = soloMaxHp(g.F.B);
  soloLog(g, null, '对线开始', `双方中路碰面！${teamName(teamA)} ${g.F.A.tag}（${g.F.A.cn}）对阵 ${teamName(teamB)} ${g.F.B.tag}（${g.F.B.cn}），谁能拿下选边权？`);
  if(g.rec) soloRecord(g);
  return g;
}
function soloLog(g, side, tag, text, hl){ g.log.push({t:fmtSec(g.t), sec:g.t, side, tag, text, hl:!!hl}); }
const oppSide = s => s==='A'?'B':'A';

function soloStep(g){
  if(g.over) return;
  g.t += 1;
  const A = g.F.A, B = g.F.B;
  // 兵线：每 30 秒一波，cs/经验结算；兵线推进看双方清线能力与谁在线上
  g.waveT += 1;
  for(const f of [A,B]){
    if(f.flash>0) f.flash--; if(f.s2cd>0) f.s2cd--; if(f.trd>0) f.trd--; if(f.comboCd>0) f.comboCd--;
    if(f.potT>0){ f.potT--; f.hp = Math.min(1, f.hp + 8/f.maxhp*1); }
    if(f.recall>0){ f.recall--; if(f.recall===0){ soloBase(g, f); } }
    else if(f.away>0){ f.away--; if(f.away===0){ f.s = f.side==='A'?0.3:0.7; soloLog(g, f.side, '回到线上', `${f.tag} 补给完毕重新回到中路${f.items.length>2?`，身上多了 ${ITEM_CN(f.items[f.items.length-1])}`:''}。`); } }
    // 回蓝回血
    if(f.recall===0 && f.away===0) { f.mp = Math.min(1, f.mp + 0.012); f.hp = Math.min(1, f.hp + 0.0018); }
  }
  const presA = A.recall===0 && A.away===0, presB = B.recall===0 && B.away===0;
  // The fire ring has priority on its opening tick.
  if(g.waveT >= 30 && g.t!==600){
    g.waveT = 0; g.waveN++;
    const cannon = g.waveN % 3 === 0;
    const minions = 6 + Number(cannon);
    for(const [f,o,pres] of [[A,B,presA],[B,A,presB]]){
      if(!pres){ continue; }
      const harass = clamp((o.hp - f.hp)*0.25 + (o.ranged && !f.ranged ? 0.06 : 0), -0.05, 0.25);
      const eff = clamp(0.849 + (f.mr-78)/90 - harass + randn(g.random)*0.04 - (f.mental<0 && g.t>400 ? 0.04 : 0), 0.50, 0.99);
      for(let i=0;i<minions;i++) if(g.random()<eff){
        f.cs++;
        f.gold+=i<3?MINION.melee[0]:i<6?MINION.caster[0]:MINION.cannon[0]+minionUpgrade(g.t);
      }
      f.xp += 300 + (cannon?90:0);
    }
    if(!presA && presB){ g.tw.A = Math.max(0, g.tw.A - 0.2 - (B.lvl>=6?0.04:0)); g.wave = 0.12; soloLog(g, 'B', '推线磨塔', `${B.tag} 趁 ${A.tag} 不在线上把兵线推进塔下，猛点防御塔，剩余 ${Math.round(g.tw.A*100)}%。`); }
    else if(!presB && presA){ g.tw.B = Math.max(0, g.tw.B - 0.2 - (A.lvl>=6?0.04:0)); g.wave = 0.88; soloLog(g, 'A', '推线磨塔', `${A.tag} 趁 ${B.tag} 不在线上把兵线推进塔下，猛点防御塔，剩余 ${Math.round(g.tw.B*100)}%。`); }
    else if(presA && presB){
      const pushA = (A.ranged?1.15:1) * (A.tags.has('poke')?1.1:1) * Math.exp((A.mr-B.mr)/60) * (0.5+A.hp) ;
      const pushB = (B.ranged?1.15:1) * (B.tags.has('poke')?1.1:1) * (0.5+B.hp);
      g.wave = clamp(g.wave + (pushA-pushB)*0.16 + randn(g.random)*0.07, 0.2, 0.8);
      if(g.wave>=0.72){ g.tw.B = Math.max(0, g.tw.B - 0.051); if(g.tw.B>0 && g.random()<0.5) soloLog(g, 'A', '兵线压制', `${A.tag} 把兵线压进塔下，防御塔剩余 ${Math.round(g.tw.B*100)}%。`); }
      if(g.wave<=0.28){ g.tw.A = Math.max(0, g.tw.A - 0.051); if(g.tw.A>0 && g.random()<0.5) soloLog(g, 'B', '兵线压制', `${B.tag} 把兵线压进塔下，防御塔剩余 ${Math.round(g.tw.A*100)}%。`); }
    }
    // 升级与抢 2 / 抢 6
    for(const f of [A,B]){
      const nl = lvlOf(f.xp);
      if(nl !== f.lvl){
        const old = f.lvl; f.lvl = nl; const hpAbs = f.hp*f.maxhp; f.maxhp = soloMaxHp(f); f.hp = Math.min(1, (hpAbs + (nl-old)*92)/f.maxhp);
        if(nl>=2 && !g.first.lv2){ g.first.lv2 = f.side; f.mood = 6; soloLog(g, f.side, '抢二', `${f.tag} 率先升到 2 级，掌握换血主动权！`); }
        if(nl>=6 && !g.first.lv6){ g.first.lv6 = f.side; f.mood = 8; soloLog(g, f.side, '抢六', `${f.tag} 抢先拿到 6 级大招，${oppSide(f.side)==='A'?A.tag:B.tag} 必须小心了！`, true); }
      }
    }
    if(A.cs>=100 || B.cs>=100){
      const w = A.cs===B.cs ? (A.hp>=B.hp?'A':'B') : (A.cs>B.cs?'A':'B');
      return soloEnd(g, w, '率先百刀', `🌾 ${g.F[w].tag} 率先达成 100 补刀，稳健运营拿下 1v1 选边赛！`);
    }
    if(g.tw.A<=0) return soloEnd(g, 'B', '推平一塔', `🏰 ${B.tag} 持续压制点破中路一塔，赢下 1v1 选边赛！`);
    if(g.tw.B<=0) return soloEnd(g, 'A', '推平一塔', `🏰 ${A.tag} 持续压制点破中路一塔，赢下 1v1 选边赛！`);
  }
  // 位置：围绕兵线来回拉扯；远程站位更靠后
  for(const f of [A,B]){
    if(f.recall>0 || f.away>0) continue;
    const dir = f.side==='A' ? -1 : 1;
    const want = g.wave + dir*(f.ranged?0.09:0.05) + dir*(f.hp<0.4?0.06:0) - dir*(f.mood>0?0.03:0);
    f.s += clamp(want - f.s, -0.04, 0.04) + randn(g.random)*0.006;
    f.s = clamp(f.s, SOLO_TW.A+0.02, SOLO_TW.B-0.02);
    if(f.mood>0) f.mood--;
  }
  // 缩圈：10:00 之后双方被迫贴脸，并持续掉血
  if(g.t >= 600){
    if(g.ring===0){ g.ring=1; soloLog(g, null, '缩圈', '⏳ 10 分钟到！火圈开始收缩，双方被迫贴身肉搏！', true); }
    const elapsed = g.t - 600;
    for(const f of [A,B]){
      f.recall = 0; f.away = 0;
      f.s += (0.5 - f.s)*0.2;
      f.hp -= 0.004 + elapsed*0.00006;
    }
    if(A.hp<=0 || B.hp<=0 || g.t>=SOLO_LAST_TICK){
      const w = A.hp===B.hp ? (g.random()<0.5?'A':'B') : (A.hp>B.hp?'A':'B');
      g.F[w].hp = Math.max(0, g.F[w].hp);
      return soloEnd(g, w, '决死缩圈击杀', `🔥 火圈收缩终极一战！${g.F[w].tag} 顶住压力完成终结，为 ${teamName(w==='A'?g.teamA:g.teamB)} 赢下选边权！`);
    }
    // 火圈越小越容易爆发决战：10:00 刚开始缩圈时以拉扯为主，越接近 12:00 越可能强开
    if(g.t % 5 === 0 && g.random() < 0.1 + elapsed/140){
      if(soloAllIn(g, A.hp*g.random() > B.hp*g.random() ? 'A' : 'B', true)) return;
    }
  }
  if(presA && presB && g.ring===0){
    // 双方都在线：各自判断换血 / 抢级 All-in / 控线
    const order = g.random()<0.5 ? [A,B] : [B,A];
    for(const f of order){
      if(g.over) break;
      const o = g.F[oppSide(f.side)];
      if(f.recall||o.recall) continue;
      // 回城判断
      if(f.hp < 0.38 && (o.hp > f.hp + 0.2 || (f.pots===0 && f.potT===0)) && g.random() < 0.7 + f.mental*0.05){ f.recall = 8; soloLog(g, f.side, '回城补给', `${f.tag} 血量见底只能交出线权回城，${o.tag} 获得推线磨塔的机会。`); continue; }
      if(f.hp < 0.55 && f.pots>0 && f.potT===0){ f.pots--; f.potT = 15; }
      if(f.gold >= 1100 && g.wave > 0.6 === (f.side==='A') && f.hp<0.8 && g.random()<0.08){ f.recall = 8; soloLog(g, f.side, '回城出装', `${f.tag} 推完兵线果断回城，准备把 ${f.gold} 金币换成装备。`); continue; }
      // All-in 判定（击杀线）
      const killLine = soloDps(f)*2.55*(f.lvl>=6?1.35:1) + (f.sum2==='ig'&&f.s2cd===0 ? 0.14*o.maxhp : 0);
      const oHp = o.hp*o.maxhp + (o.sum2==='bar'&&o.s2cd===0 ? 140 : 0);
      const lvAdv = f.lvl - o.lvl + (f.mood>0?0.8:0);
      const aggr = 1 + (f.tags.has('early')?0.25:0) + (f.tags.has('pick')?0.15:0) + f.mental*0.06;
      if(f.comboCd===0 && (o.hp < 0.42 || (f.mood>0 && o.hp<0.6)) && oHp < killLine*aggr*(1+lvAdv*0.15) && f.hp > o.hp + 0.12 && f.mp>0.35){
        if(soloAllIn(g, f.side, false)) return;
        continue;
      }
      // 换血
      if(f.trd<=0 && f.mp > 0.25){
        const edge = (soloDps(f)/f.maxhp*o.maxhp)/(soloDps(o)) ;
        const want = sigmoid((edge-1)*3 + (f.ranged&&!o.ranged?0.5:0) + (f.tags.has('poke')?0.4:0) + lvAdv*0.4 + (f.hp-o.hp)*1.5 + f.mental*0.08 + randn(g.random)*0.6);
        if(g.random() < want*0.45){ soloTrade(g, f, o); }
        f.trd = 6 + Math.floor(g.random()*7);
      }
    }
  }
  if(!g.over && g.rec && (g.t%1===0)) soloRecord(g);
}
function soloBase(g, f){
  // 回到泉水：回满状态并购买装备
  f.hp = 1; f.mp = 1; f.pots = Math.max(f.pots, 1);
  const b = f.build;
  const buys = [];
  const tryBuy = (id) => { const c = ITEMS[id][1]; if(f.gold >= c){ f.gold -= c; f.invested += c; f.items.push(id); buys.push(ITEM_CN(id)); return true; } return false; };
  if(!f.items.some(id=>ITEMS[id][2]==='boots'||id===1001)) tryBuy(1001);
  while(f.gold >= 350 && f.items.length < 6){ if(!tryBuy(b.comp)) break; }
  f.maxhp = soloMaxHp(f);
  f.away = 16;
  if(buys.length) soloLog(g, f.side, '购买装备', `${f.tag} 购买了 ${buys.join('、')}。`);
}
function soloTrade(g, f, o){
  const dodge = clamp(0.18 + (o.mr-f.mr+.55*(o.react-f.react))/90 + (o.ranged?0.04:0), 0.05, 0.45);
  const hit = g.random() > dodge;
  const rel = soloDps(f)/Math.max(1,soloDps(o));
  const dmgF = hit ? 0.085*Math.pow(rel,0.8)*(0.6+g.random()*0.9) : 0.03;
  const retF = 0.085*Math.pow(1/rel,0.8)*(o.ranged&&!f.ranged ? 0.75 : f.ranged&&!o.ranged ? 0.4 : 0.6)*(0.5+g.random()*0.9);
  const dmg = dmgF*o.maxhp;
  o.hp = Math.max(0.04, o.hp - dmgF);
  f.hp = Math.max(0.04, f.hp - retF);
  f.mp = Math.max(0, f.mp - 0.18 - g.random()*0.1); o.mp = Math.max(0, o.mp - 0.06);
  g.wave = clamp(g.wave + (f.side==='A'?0.05:-0.05), 0.15, 0.85);
  g.fx = {k:'trade', s:(f.s+o.s)/2, side:f.side}; g.fxT = 2;
  const big = dmg/o.maxhp > 0.25;
  soloLog(g, f.side, hit?(big?'精准连招':'拉扯换血'):'技能落空',
    hit ? `${f.tag} ${pickOne(['抓住技能空档','卡住补刀时机','绕到兵线侧面','用一套技能'], g.random)}${big?'打出完整连招':'主动换血'}，${o.tag} 血量掉到 ${Math.round(o.hp*100)}%。`
        : `${f.tag} 的关键技能被 ${o.tag} 侧身躲开，反手被 ${o.tag} 消耗了一口。`);
}
// 全力 All-in：比较双方击杀所需时间，闪现 / 点燃 / 屏障 / 防御塔都会改变结局
function soloAllIn(g, side, forced){
  const f = g.F[side], o = g.F[oppSide(side)];
  const fDps = soloDps(f)*(f.lvl>=6?1.25:1), oDps = soloDps(o)*(o.lvl>=6?1.25:1);
  let fHp = f.hp*f.maxhp, oHp = o.hp*o.maxhp;
  const notes = [];
  if(f.sum2==='ig' && f.s2cd===0){ oHp -= 0.13*o.maxhp; f.s2cd = 180; notes.push('点燃'); }
  if(o.sum2==='bar' && o.s2cd===0){ oHp += 140; o.s2cd = 180; notes.push(`${o.tag} 交出屏障`); }
  if(o.sum2==='ig' && o.s2cd===0 && !forced){ fHp -= 0.13*f.maxhp; o.s2cd = 180; }
  // 塔下：靠近守方防御塔时进攻方会吃塔伤
  const nearTower = side==='A' ? f.s > 0.8 : f.s < 0.2;
  if(nearTower) fHp -= 180 + 20*f.lvl;
  const skill = (f.mr - o.mr)/14 + (f.mental - o.mental)*0.12*(0.5+pressureOf(null));
  const tf = oHp/Math.max(1,fDps) * Math.exp(-(randn(g.random)*0.32 + skill*0.12));
  const to = fHp/Math.max(1,oDps) * Math.exp(randn(g.random)*0.32);
  f.comboCd = 22; f.mp = Math.max(0, f.mp-0.4);
  g.fx = {k:'allin', s:(f.s+o.s)/2, side}; g.fxT = 3;
  // 势均力敌：双方交完技能各自后撤
  const ratio = to/Math.max(0.01, tf);
  if(!forced && ratio > 0.7 && ratio < 1.45 && g.random() < 0.5){
    f.hp = Math.max(0.06, f.hp - 0.18 - g.random()*0.12); o.hp = Math.max(0.06, o.hp - 0.18 - g.random()*0.12);
    soloLog(g, side, '激烈对拼', `${f.tag} 与 ${o.tag} 打出一波激烈对拼，双方都只剩 ${Math.round(Math.min(f.hp,o.hp)*100)}% 左右血量，各自后撤！`, true);
    return false;
  }
  if(tf < to){
    // 守方闪现逃生的机会
    if(o.flash===0 && !forced && tf > to*0.55 && g.random()<0.7){
      o.flash = 300; o.hp = Math.max(0.05, (o.hp*o.maxhp*0.25)/o.maxhp); f.hp = Math.max(0.08, f.hp - (oDps*tf*0.6)/f.maxhp);
      soloLog(g, side, '闪现逃生', `${f.tag} ${notes.length?notes.join('、')+'，':''}强开 All-in，${o.tag} 残血交闪现极限逃生！`, true);
      return false;
    }
    f.hp = clamp((fHp - oDps*tf*0.85)/f.maxhp, 0.03, 1);
    if(f.flash===0 && tf > to*0.8){ f.flash = 300; notes.unshift('闪现补伤害'); }
    soloEnd(g, side, forced?'决死缩圈击杀':'一血单杀', `💥 ${f.tag}（${f.cn}）${notes.length?notes.join('、')+'，':''}${forced?'在火圈中':''}打满爆发完成单杀！击倒 ${o.tag} 拿下一血！`);
    return true;
  } else {
    // 反杀
    if(f.flash===0 && to > tf*0.72 && g.random()<0.6 && !forced){
      f.flash = 300; f.hp = Math.max(0.05, f.hp*0.3); o.hp = Math.max(0.08, o.hp - (fDps*to*0.5)/o.maxhp);
      soloLog(g, side, '闪现撤退', `${f.tag} 主动开团却没打出伤害，及时交闪现撤离，血量只剩 ${Math.round(f.hp*100)}%。`, true);
      return false;
    }
    o.hp = clamp((oHp - fDps*to*0.85)/o.maxhp, 0.03, 1);
    soloEnd(g, o.side, forced?'决死缩圈击杀':'一血单杀', `🔁 ${f.tag} 强开反被 ${o.tag}（${o.cn}）${nearTower?'借助防御塔':'极限走位'}完成反杀！${o.tag} 拿下一血！`);
    return true;
  }
}
function soloEnd(g, w, reason, text){
  g.over = true; g.winner = w; g.winReason = reason;
  const l = g.F[oppSide(w)];
  if(/击杀|单杀/.test(reason)) { l.hp = 0; l.dead = true; }
  soloLog(g, w, reason, text, true);
  if(g.rec) soloRecord(g);
}
// 每秒一帧：位置/血/蓝/等级/补刀/金币/闪现/第二召唤师 + 兵线 + 塔血 + 特效
function soloRecord(g){
  const fr = [];
  for(const f of [g.F.A, g.F.B]) fr.push(enc1(f.s*63)+enc1(f.hp*63)+enc1(f.mp*63)+enc1(f.lvl)+enc2(f.cs)+enc2(Math.max(0,f.gold)/2)+enc1(Math.ceil(f.flash/5))+enc1(Math.ceil(f.s2cd/5))+enc1(f.recall>0?1:f.away>0?2:0)+enc1(f.items.length));
  fr.push(enc1(g.wave*63)+enc1(g.tw.A*63)+enc1(g.tw.B*63)+(g.fxT>0&&g.fx?enc1(g.fx.s*63)+(g.fx.k==='allin'?'b':'a')+g.fx.side:'...'));
  if(g.fxT>0) g.fxT--;
  g.rec.push(fr.join(''));
}
function soloResult(g){
  const A=g.F.A, B=g.F.B;
  const pub = f => ({ pid:f.pid, tag:f.tag, role:f.role, champ:f.champ, items:f.items.slice(), sum2:f.sum2, cs:f.cs, lvl:f.lvl });
  const res = {
    teamA:g.teamA, teamB:g.teamB, A:pub(A), B:pub(B), winner:g.winner, winReason:g.winReason,
    dur:g.t, frames:g.log.map(x=>({t:x.t, side:x.side, tag:x.tag, text:x.text})), log:g.log
  };
  if(g.rec) res.rec = { v:SIM_VER, start:90, f:g.rec, items:{A:A.items.slice(), B:B.items.slice()}, sum2:{A:A.sum2,B:B.sum2} };
  return res;
}
// 从录像解码某一秒的 1v1 画面
function soloFrameAt(rec, idx){
  const s = rec.f[clamp(idx,0,rec.f.length-1)];
  const f = o => ({ s:dec1(s,o)/63, hp:dec1(s,o+1)/63, mp:dec1(s,o+2)/63, lvl:dec1(s,o+3), cs:dec2(s,o+4), gold:dec2(s,o+6)*2, flash:dec1(s,o+8)*5, s2cd:dec1(s,o+9)*5, st:dec1(s,o+10), nItems:dec1(s,o+11) });
  const fx = s[27]!=='.' ? {s:dec1(s,27)/63, k:s[28]==='b'?'allin':'trade', side:s[29]} : null;
  return { t: rec.start + clamp(idx,0,rec.f.length-1), A:f(0), B:f(12), wave:dec1(s,24)/63, twA:dec1(s,25)/63, twB:dec1(s,26)/63, fx };
}

// =====================================================================
//                      5v5 召唤师峡谷分阶段模拟
// =====================================================================
// 坐标 0~1000（画布同比例），蓝色方基地左下，红色方基地右上；红方坐标 = 蓝方点对称 (1000-x, 1000-y)
const MAP5 = {
  lanes: {
    top: [[118,882],[92,640],[80,330],[96,140],[140,96],[330,80],[640,92],[882,118]],
    mid: [[118,882],[500,500],[882,118]],
    bot: [[118,882],[360,920],[670,908],[860,860],[908,670],[920,360],[882,118]],
  },
  fountain: {blue:[38,962], red:[962,38]},
  nexus: {blue:[112,888], red:[888,112]},
  nexusT: {blue:[[150,812],[188,850]], red:[[850,188],[812,150]]},
  dragon: [668,700], baron: [332,300],
  camps: {blue:[[252,468],[150,425],[258,560],[478,640],[522,742],[570,822]], red:[[748,532],[850,575],[742,440],[522,360],[478,258],[430,178]]},
  towerS: {outer:0.37, inner:0.25, inhibT:0.14, inhib:0.10},
};
(function prepLanes(){
  MAP5.laneLen = {};
  for(const k in MAP5.lanes){
    const pts = MAP5.lanes[k]; const cum=[0];
    for(let i=1;i<pts.length;i++){ const dx=pts[i][0]-pts[i-1][0], dy=pts[i][1]-pts[i-1][1]; cum.push(cum[i-1]+hyp(dx,dy)); }
    MAP5.laneLen[k] = cum;
  }
})();
function lanePt(lane, s){
  const pts = MAP5.lanes[lane], cum = MAP5.laneLen[lane];
  const L = cum[cum.length-1]*clamp(s,0,1);
  for(let i=1;i<pts.length;i++){
    if(L <= cum[i]){ const f=(L-cum[i-1])/Math.max(1e-6,cum[i]-cum[i-1]); return [pts[i-1][0]+(pts[i][0]-pts[i-1][0])*f, pts[i-1][1]+(pts[i][1]-pts[i-1][1])*f]; }
  }
  return pts[pts.length-1].slice();
}
const LANE_OF = {TOP:'top', JUG:null, MID:'mid', ADC:'bot', SUP:'bot'};
const LANES3 = ['top','mid','bot'];
const LANE_CARRY = {top:0,mid:2,bot:3};
// 2026 召唤师峡谷兵线。刷新时间和到达交战位置的时间分开记。
// Riot 26.1: melee and caster gold are fixed. Siege and super gold grow every 90 seconds.
// 位置经验系数：单人路（上单、中单）等级更高，辅助最低
const XP_ROLE = {TOP:1.10, JUG:1.0, MID:1.05, ADC:0.97, SUP:0.94};
const MINION = {melee:[20,60], caster:[14,30], cannon:[50,75], super:[50,95]};
const minionUpgrade = t => Math.max(0, Math.floor((t-30)/90));
const CAMP_START = [55,67,55,55,55,67];
const CAMP_RESPAWN = [300,135,135,135,300,135];
const CAMP_GOLD = [100,82,85,85,100,105];
const CAMP_XP = [205,170,175,180,205,190];
// Individual monsters contribute different amounts, summing to 4 for each full camp.
const CAMP_CS = [4,4,4,4,4,4];
const OBJECTIVE_CS = {scuttle:4, grubs:6, herald:4, drag:4, elder:4, baron:4};
const SCUTTLE_POINTS = [[415,380],[585,620]];
const SCUTTLE_START = 175;
const DRAKES = [['infernal','炼狱亚龙'],['ocean','海洋亚龙'],['mountain','山脉亚龙'],['cloud','云端亚龙'],['hextech','海克斯科技亚龙'],['chemtech','化学科技亚龙']];
const BRW = [10,10,12,12,14,16,20,25,28,32.5,35,37.5,40,42.5,45,47.5,50,52.5];
const SIM5 = { TF_LATE:0.55, TD:0.0075, FN_FIGHT:0.205, SK:74, IT:9000, EQUIP:0.56, LV:0.065, SPD:27, ENC:80, DT:3 };
// 推塔强度的参考曲线只取决于时间，所有对局共用。
const TOWER_NORM=Float64Array.from({length:3600/SIM5.DT+1},(_,i)=>{
  const t=i*SIM5.DT;
  // 中后期按真实规则分经验后英雄等级更高，参考曲线同步抬高约 2 级，推塔节奏不变
  return Math.exp(SIM5.LV*(Math.min(18,1+t/110)+clamp((t-840)/420,0,2.6))+Math.log1p(Math.min(16000,t*6.8)/SIM5.IT)*SIM5.EQUIP);
});
// c.mu：对线克制表带来的对线期加成（每档 1.5 分，只在对线期生效）
const skLane = c => c.sk+.55*(c.at?.lane||0)+.15*(c.at?.react||0)+(c.mu||0);
const skFight = (c, late) => c.sk+(late?SIM5.TF_LATE:0)*(c.at?.tf||0)+.15*(c.at?.react||0);
const skSkirm = c => c.sk+.70*(c.at?.react||0);
const MACRO_WEIGHT={TOP:.125,JUG:.30,MID:.20,ADC:.125,SUP:.25};
const reaction5 = c => c.react ?? c.sk;
const dist = (a,b) => hyp(a.x-b.x, a.y-b.y);

function buildTowers(){
  const out = [];
  for(const side of ['blue','red']){
    for(const lane of LANES3){
      [['outer',1],['inner',2],['inhibT',3],['inhib',4]].forEach(([k,tier])=>{
        const s0 = MAP5.towerS[k]; const s = side==='blue'? s0 : 1-s0;
        const [x,y] = lanePt(lane, s);
        out.push({id:out.length, side, lane, tier, s, x, y, hp:1, alive:true, plates: tier===1?5:0, resp:0});
      });
    }
    MAP5.nexusT[side].forEach(([x,y])=>out.push({id:out.length, side, lane:null, tier:5, x, y, hp:1, alive:true, plates:0, resp:0}));
    const [nx,ny] = MAP5.nexus[side];
    out.push({id:out.length, side, lane:null, tier:6, x:nx, y:ny, hp:1, alive:true, plates:0, resp:0});
  }
  return out;
}

// 创建一局 5v5 模拟：opts.record=true 时记录关键帧（观战回放用）
function createGame5(d, opts){
  opts = opts || {};
  const ev = evalDraft(d);
  const G = {
    kind:'g5', random:matchRandom(opts.seed ?? d.ctx?.gameSeed), d, ev, t:0, over:false, winner:null, rec: !!opts.record, quiet:false,
    champs:[], towers: buildTowers(), front:{top:0.5, mid:0.5, bot:0.5},
    obj:{ drag:{next:300, up:false, prog:0, by:null, type:null, mapType:null, n:0}, grubs:{next:480, up:false, prog:0},
          herald:{next:900, up:false, prog:0, until:1185}, baron:{next:1200, up:false, prog:0}, elder:{next:null, up:false, prog:0}, scuttle:{} },
    team:{}, feed:[], key:[], attrFeedCount:0, evs:[], frames:[], stats:[], gs:[], fx:[],
    nextWave:30, waveNumber:0, laneWaves:{top:[],mid:[],bot:[]},
    camps:{A:CAMP_START.slice(),B:CAMP_START.slice()}, fights:[], fightId:0, fightFrames:[],
    fightCounts:{lane:0,gank:0,skirm:0,team:0}, bountySide:null, bountyUntil:0,
    cs10:null, gold15:null, goldEdge:0, lanes:{top:{},mid:{},bot:{}},
    wards:{A:[], B:[]}, wardAt:120, scuttle:[SCUTTLE_START,SCUTTLE_START],
    firstBlood:null, firstTower:null, lastKill:{}, planT:0,
    stance:{A:opts.stanceA||'auto', B:opts.stanceB||'auto'}   // 预留：全队倾向（战术指令接口）
  };
  G.inhibitors=G.towers.filter(tower=>tower.tier===4);
  G.baseTowers=G.towers.filter(tower=>tower.tier>=5);
  for(const side of ['A','B']){
    const blue = d.blue===side;
    const lu = lineupMap(d[side]);
    const dp = side==='A' ? ev.a : ev.b;
    const oppSide = side==='A'?'B':'A';
    const oppRegion = T(d[oppSide])?.region || null;
    const sideCtx = oppRegion ? {...(d.ctx||{}), oppRegion} : d.ctx;
    const threats=draftThreats(d.picks[oppSide]);
    G.team[side] = { side, blue, color: blue?'blue':'red', key:d[side], name:teamName(d[side]), dp,
      drakes:[], soul:null, baronT:0, elderT:0, heraldT:0, grubs:0, kills:0, towers:0, barons:0, gankT: 200 + G.random()*65, roamT: 395 + G.random()*130,
      macro:0, setup:{}, split: null, focus:null, comp: dp.comp, tags: dp.comp.tags, calmT:0,
      // 临场发挥：本局浮动 + 系列赛共享浮动（见 engine.js FORM_SWING），叠加在全队阶段强度上
      dayForm: randn(G.random)*FORM_SWING.game + ((d.ctx && d.ctx.sform && d.ctx.sform[side]) || 0) };
    ROLES.forEach(r=>{
      const p = lu[r], c = d.picks[side][r];
      const sk = draftPlayerRating(p,r,sideCtx) + (c ? champFit(p,c,r)*DRAFT_FIT_WEIGHT : 0);
      const at={lane:attrOffset(p,'lane'),tf:attrOffset(p,'tf'),react:attrOffset(p,'react'),
        macro:attrOffset(p,'macro'),ment:attrOffset(p,'ment')};
      G.team[side].macro+=MACRO_WEIGHT[r]*at.macro;
      const arche = c ? archetype(c, r) : 'adfight';
      const b = BUILDS[arche];
      const start = b.start.slice();
      const ch = c ? CH[c] : null;
      const [fx,fy] = MAP5.fountain[blue?'blue':'red'];
      const cm = {
        i: G.champs.length, side, blue, role:r, p, pid:p?p.pid:null, tag:playerTag(p), c, cn: ch?ch.cn:r,
        sk, at, react:p?.attrs?.react, mental: mentalTier(p), arche, build:b, tags: new Set(ch?ch.tags:[]), ranged: c?isRanged(c):false, combat:draftCombatProfile(c),
        counter:DRAFT_COUNTERS[c] ? counterStrength(DRAFT_COUNTERS[c],threats) : 0,
        x:fx, y:fy, px:fx, py:fy, hp:1, alive:true, rt:0, lvl:1, xp:0, gold:500, tg:500, cs:0, k:0, d:0, a:0, dmg:0,
        items:[], invest:0, coreIdx:0, bootsDone:false, supDone:false, streak:0,
        task:TK({k: r==='JUG'?'jungle':'lane', lane:LANE_OF[r]}), recall:0, lastBack:0, fightCd:0, camp:4, campT:0, campPlanT:0, pw:0, partial:0,
        laneCs:0, jungleCs:0, supportExecute:65, supportCharges:0, supportQuest:0,
        fight:null, ultCd:0, flashCd:0, spellCd:0, smiteCd:0, farmAt:-9, bounty:0, deathStreak:0, lastDeathGold:500,
        warnedUntil:0, farmPressure:0, respawnAt:null, scuttleT:0,
        powerLevel:0, powerInvest:0, powerBase:0
      };
      for(const id of start){ cm.gold -= ITEMS[id][1]; cm.invest += ITEMS[id][1]; cm.items.push(id); }
      G.champs.push(cm);
    });
  }
  for(const side of ['A','B']){
    const tm=G.team[side];
    tm.prep=clamp(28+tm.macro*5,10,70);
    tm.recallWait=clamp(140-tm.macro*2,123,157);
    tm.siegeNeed=clamp(1.02-tm.macro*.006,0.97,1.09);
  }
  G.rosters={A:G.champs.slice(0,5),B:G.champs.slice(5)};
  for(const c of G.champs){
    const foe=G.champs.find(x=>x.side!==c.side && x.role===c.role);
    c.mu=foe ? 1.5*laneCounter(c.role, c.c, foe.c)[0] : 0;
  }
  G.avgSk = {A: G.champs.filter(c=>c.side==='A').reduce((s,c)=>s+c.sk,0)/5, B: G.champs.filter(c=>c.side==='B').reduce((s,c)=>s+c.sk,0)/5};
  if(G.rec){ G.champs.forEach(c=>c.items.forEach(id=>G.evs.push([0,'B',c.i,id]))); recFrame5(G); recStats5(G); }
  return G;
}
const other = s => s==='A'?'B':'A';
const teamChamps = (G, side) => G.rosters[side];
// 阵容阶段强度：与 evalDraft 的 earlyDiff / midDiff / lateDiff 严格同源，再加选手个体差异
function phaseAdj(G, side, t){
  const dp = G.team[side].dp, m = t/60;
  const ev = G.ev;
  const blueE = ev.blueEdge * (side==='A'?1:-1) * 0.5;
  const se = ev.se * (side==='A'?1:-1) * 0.5;
  const e = dp.early + blueE*0.6, mi = dp.mid + se*0.6 + blueE*0.4, la = dp.late + se*0.8;
  let v;
  if(m < 12) v = e;
  else if(m < 17) v = e + (mi-e)*(m-12)/5;
  else if(m < 24) v = mi;
  else if(m < 25) v = mi + (la-mi)*(m-24);
  else v = la + (la-e)*Math.min(2.16,(m-25)*0.194);
  return v - G.avgSk[side] + (G.team[side].dayForm || 0);
}
function champPow(G, c, pressure){
  if(!c.alive) return 0;
  const tm = G.team[c.side];
  if(c.powerLevel!==c.lvl || c.powerInvest!==c.invest){
    c.powerLevel=c.lvl;
    c.powerInvest=c.invest;
    c.powerBase=Math.exp((c.sk-80)/SIM5.SK + SIM5.LV*c.lvl + Math.log1p(c.invest/SIM5.IT)*SIM5.EQUIP);
  }
  const phase=G.phasePower ? G.phasePower[c.side] : Math.exp(phaseAdj(G,c.side,G.t)/SIM5.SK);
  let p = c.powerBase * phase * (0.3 + 0.7*c.hp);
  if(pressure && c.mental) p*=Math.exp(c.mental*1.4*pressure*DRAFT_RATING_WEIGHT/SIM5.SK);
  if(tm.baronT > G.t) p *= 1.10;
  if(tm.elderT > G.t) p *= 1.35;
  p *= 1 + tm.drakes.length*0.011 + (tm.soul?0.044:0);
  // 后期单带：在边路带线时一打一与推塔更强（最高 +15%）
  if(c.task && c.task.k==='split' && G.t>=1200) p *= 1 + 0.15*champSplitPower(c.c, G.t/60);
  return p;
}
function teamPow(G, side){ let s=0; for(const c of G.champs) if(c.side===side) s += c.pw||0; return s; }
function aliveN(G, side){ let n=0; for(const c of G.champs) if(c.side===side && c.alive) n++; return n; }

function feed(G, side, tag, text, hl, fight, attr){
  if(G.quiet && !hl && !attr) return;
  const t = fmtSec(G.t);
  const line = {t, sec:G.t, side, tag, text, hl:!!hl};
  if(fight!=null) line.fight=fight;
  if(attr && G.attrFeedCount<8){ line.attr=attr; G.attrFeedCount++; }
  G.feed.push(line);
  if(hl) G.key.push({...line});
}
function snapshotLane14(G){
  const cs={}, rows=[];
  let goldA=0, goldB=0;
  for(let i=0;i<ROLES.length;i++){
    const a=G.rosters.A[i], b=G.rosters.B[i], gd14=Math.round(a.tg-b.tg);
    cs[a.role]=a.cs-b.cs;
    goldA+=a.tg; goldB+=b.tg;
    rows[a.i]={cs14:a.cs,gd14};
    rows[b.i]={cs14:b.cs,gd14:-gd14 || 0};
  }
  return {rows,summary:{gold:Math.round(goldA-goldB),cs}};
}
const cname = c => `${c.tag}（${c.cn}）`;

// ---------------- 每秒推进 ----------------
function step5(G){
  if(G.over) return;
  const DT = SIM5.DT;
  const t = G.t+DT;
  if(G.fights.length) advanceFights(G);
  G.t = t;
  objTimers(G);
  if(t>=G.wardAt) placeWards(G);
  // 每个时间步缓存阵容阶段战力。
  const adj = G.adj || (G.adj = {A:0, B:0});
  const formRamp = t<900 ? 0.18 : t<1110 ? 0.18+0.82*(t-900)/210 : 1;
  const eMul = t<720 ? 0.90 : t<1020 ? 0.90*(1020-t)/300 : 0;
  adj.A = phaseAdj(G,'A',t) - (1-formRamp)*(G.team.A.dayForm||0) + eMul*(G.team.A.dp.early-G.team.A.dp.late);
  adj.B = phaseAdj(G,'B',t) - (1-formRamp)*(G.team.B.dayForm||0) + eMul*(G.team.B.dp.early-G.team.B.dp.late);
  const power=G.phasePower||(G.phasePower={A:1,B:1});
  power.A=Math.exp(adj.A/SIM5.SK); power.B=Math.exp(adj.B/SIM5.SK);
  for(const c of G.champs){
    c.pw = c.alive && c.recall===0 ? champPow(G, c, 0) : 0;
  }
  const aFirst=(t/DT&1)===0;
  if(t >= G.planT){
    G.planT = t + 9;
    plan5(G,aFirst?'A':'B'); plan5(G,aFirst?'B':'A');
  }
  if(t>=120 && t<1020) warnGanks(G);
  for(const c of G.rosters[aFirst?'A':'B']) tickChamp(G,c);
  for(const c of G.rosters[aFirst?'B':'A']) tickChamp(G,c);
  farmWaves(G);
  laneTrades(G);
  encounters(G);
  objectives(G);
  lanesAndTowers(G);
  if(t===840){
    G.lane14=snapshotLane14(G);
    for(const role of ['TOP','MID','ADC']){
      const i=ROLES.indexOf(role), a=G.rosters.A[i], b=G.rosters.B[i], diff=G.lane14.summary.cs[role];
      const edge=(a.p?.attrs?.lane??a.sk)-(b.p?.attrs?.lane??b.sk);
      if(Math.abs(diff)>=18 && Math.abs(edge)>=6 && diff*edge>0 && diff*(a.at.lane-b.at.lane)>0){
        const lead=diff>0?a:b;
        feed(G,lead.side,'对线压制',lead.tag+' 对线压制，14 分钟补刀领先 '+Math.abs(diff)+' 刀。',true,null,'lane');
      }
    }
  }
  if(t===600) G.cs10={A:G.rosters.A.map(c=>c.cs),B:G.rosters.B.map(c=>c.cs)};
  if(t%21===0 || t===900){
    let goldA=0, goldB=0, levelEdge=0;
    for(const c of G.rosters.A){ goldA+=c.tg; levelEdge+=c.lvl; }
    for(const c of G.rosters.B){ goldB+=c.tg; levelEdge-=c.lvl; }
    G.goldEdge=goldA-goldB;
    if(t===900) G.gold15=Math.round(G.goldEdge);
    if(t%21===0) G.gs.push([t,Math.round(G.goldEdge)]);
    const a=G.team.A,b=G.team.B;
    const edge=G.goldEdge+levelEdge*50+(a.towers-b.towers)*160+(a.drakes.length-b.drakes.length)*200+(a.grubs-b.grubs)*45;
    const threshold=Math.max(t<1200?2800:1080,(t<1200?0.050:0.020)*(goldA+goldB));
    if(t>=840 && Math.abs(edge)>threshold){
      G.bountySide=edge>0?'B':'A';
      G.bountyUntil=t+30;
    } else if(t>G.bountyUntil) G.bountySide=null;
  }
  if(G.fx.length && G.fx[0].t < t-4) G.fx = G.fx.filter(f=>f.t>=t-4);
  if(t >= 3600 && !G.over){ // 安全阀：极端拉锯时由经济领先方终结
    const gA = G.champs.filter(c=>c.side==='A').reduce((s,c)=>s+c.tg,0), gB = G.champs.filter(c=>c.side==='B').reduce((s,c)=>s+c.tg,0);
    endGame5(G, gA>=gB?'A':'B');
  }
  if(G.rec){
    recFrame5(G);
    if(t%12===0 || G.over) recStats5(G);
  }
}

function objTimers(G){
  const o = G.obj, t = G.t;
  if(!o.drag.up && o.drag.next!=null && t >= o.drag.next){
    o.drag.up = true; o.drag.prog = 0;
    if(!o.drag.type){
      const used = new Set(G.drakeSeen||[]);
      const cands = DRAKES.filter(x=>!used.has(x[0]));
      const nTaken = G.team.A.drakes.length + G.team.B.drakes.length;
      if(nTaken >= 2 && o.drag.mapType) o.drag.type = o.drag.mapType;
      else o.drag.type = pickOne(cands.length?cands:DRAKES, G.random)[0];
      if(nTaken === 1 && !o.drag.mapType){ o.drag.mapType = pickOne(DRAKES.filter(x=>x[0]!==o.drag.type && !used.has(x[0])), G.random)[0]; }
    }
  }
  if(!o.grubs.up && o.grubs.next!=null && t >= o.grubs.next && t < 885){ o.grubs.up = true; o.grubs.prog = 0; }
  if(o.grubs.up && t >= (o.grubs.prog>0 ? 895 : 885)){ o.grubs.up=false; o.grubs.next=null; }
  if(!o.herald.up && o.herald.next!=null && t >= o.herald.next){ o.herald.up = true; o.herald.prog = 0; }
  if(o.herald.up && t >= o.herald.until){ o.herald.up = false; o.herald.next = null; }
  if(!o.baron.up && t >= o.baron.next){ o.baron.up = true; o.baron.prog = 0; if(t===1200) feed(G, null, '大龙刷新', '👾 20 分钟，纳什男爵在峡谷上方苏醒！'); }
  if(o.elder.next!=null && !o.elder.up && t >= o.elder.next){ o.elder.up = true; o.elder.prog = 0; feed(G, null, '远古龙', '🐲 远古巨龙降临峡谷，下一波团战将决定比赛走向！', true); }
  // 水晶（召唤水晶）重生
  for(const tw of G.inhibitors) if(!tw.alive && tw.resp && t >= tw.resp){ tw.alive = true; tw.hp = 1; tw.resp = 0; G.towerDirty = true; if(G.rec) G.evs.push([t,'R',tw.id]); }
}

function farmCamp(G,c){
  const invade=c.task.o==='invade' && c.task.until>G.t;
  const points=MAP5.camps[c.blue!==invade?'blue':'red'];
  const ready=G.camps[invade?other(c.side):c.side], t=G.t;
  let i=c.camp;
  if(ready[i]>t+SIM5.DT && t>=c.campPlanT){
    c.campPlanT=t+12;
    let best=Infinity;
    for(let j=0;j<points.length;j++){
      const [x,y]=points[j];
      const score=Math.max(0,ready[j]-t)*13+Math.abs(c.x-x)+Math.abs(c.y-y);
      if(score<best){ best=score; i=j; }
    }
    if(c.camp!==i){ c.camp=i; c.campT=0; }
  }
  const river=c.blue?1:0, crab=SCUTTLE_POINTS[river];
  if(!invade && G.scuttle[river]<=t && (ready[i]>t || t<SCUTTLE_START+42 ||
     Math.abs(c.x-crab[0])+Math.abs(c.y-crab[1])<92)){
    if(Math.abs(c.x-crab[0])+Math.abs(c.y-crab[1])<36 && !G.rosters[other(c.side)].some(o=>fightReady(o)&&dist(o,c)<75)){
      c.scuttleT=(c.scuttleT||0)+SIM5.DT;
      if(c.scuttleT>=9){
        G.scuttle[river]=t+150;
        c.scuttleT=0; c.gold+=55; c.tg+=55; c.xp+=105;
        creditMonsterCs(c,OBJECTIVE_CS.scuttle);
      }
    }
    return crab;
  }
  c.scuttleT=0;
  const pt=points[i];
  if(t>=ready[i] && Math.abs(c.x-pt[0])+Math.abs(c.y-pt[1])<35){
    c.campT+=SIM5.DT;
    const clear=(t<180?15:10)-clamp((skSkirm(c)-80)*0.20+c.invest/1800,-3,5);
    if(c.campT>=clear){
      ready[i]=t+CAMP_RESPAWN[i]; c.campT=0; c.campPlanT=0;
      creditMonsterCs(c,CAMP_CS[i]); c.gold+=CAMP_GOLD[i]; c.tg+=CAMP_GOLD[i]; c.xp+=CAMP_XP[i];
    }
  } else c.campT=0;
  return pt;
}

function creditMonsterCs(c,cs){ c.cs+=cs; c.jungleCs+=cs; }

function spawnWaves(G){
  const sec=G.nextWave, n=++G.waveNumber;
  G.nextWave+=sec<840 ? 30 : sec+25<1800 ? 25 : 20;
  const cannon=sec>=1500 || (sec<840 ? n%3===0 : sec>840 && (sec-865)%50===0);
  for(const lane of LANES3){
    const melee=cannon&&sec>=840?2:3, caster=sec>=1800?2:3;
    if(G.towerDirty || !G.first) refreshTowers(G);
    const superA=!!G.supLane[G.team.B.color][lane], superB=!!G.supLane[G.team.A.color][lane];
    G.laneWaves[lane].push({due:sec+(lane==='mid'?22:28), minion:0, melee,caster,cannon, superA,superB,upgrade:minionUpgrade(sec)});
  }
}
function farmWaves(G){
  if(G.t>=G.nextWave) spawnWaves(G);
  for(const lane of LANES3){
    const q=G.laneWaves[lane];
    const wave=q[0]; if(!wave || wave.due>G.t) continue;
    const idx=wave.minion++, base=wave.melee+wave.caster;
    const [x,y]=lanePt(lane,G.front[lane]);
    const regular=idx<wave.melee?MINION.melee:idx<base?MINION.caster:wave.cannon&&idx===base?MINION.cannon:null;
    const t=G.t;
    const superIndex=base+Number(wave.cannon);
    if(regular && !(regular===MINION.cannon && wave.superB) || (wave.superB && idx===superIndex)) contestLastHit(G,'A',lane,x,y,regular||MINION.super,wave.upgrade);
    if(regular && !(regular===MINION.cannon && wave.superA) || (wave.superA && idx===superIndex)) contestLastHit(G,'B',lane,x,y,regular||MINION.super,wave.upgrade);
    if(wave.minion>=superIndex+Number(wave.superA||wave.superB)) q.shift();
    else wave.due=t+SIM5.DT;
  }
}
function contestLastHit(G,side,lane,x,y,minion,upgrade){
  let count=0, present=0, farmer=null, support=null, farmScore=-Infinity;
  const roster=G.rosters[side], farmDist=G.t>=840?230:lane==='bot'?185:145;
  // 中后期：兵线没人时，由离这条线最近、没在交战的队友顺手清掉（模拟轮转吃线），效率打折
  let catcher=null;
  if(G.t>=840){
    let near=false, best=720;
    for(const c of roster){
      if(!c.alive || c.recall>0) continue;
      const dd=Math.abs(c.x-x)+Math.abs(c.y-y);
      if(dd<=farmDist){ near=true; break; }
      if(c.fight==null && c.role!=='SUP' && dd<best){ best=dd; catcher=c; }
    }
    if(near) catcher=null;
  }
  for(const c of roster){
    if(!c.alive || c.recall>0 || (c!==catcher && Math.abs(c.x-x)+Math.abs(c.y-y)>farmDist)) continue;
    count++; present |= 1<<c.i;
    const k=c.task.k;
    if(c!==catcher && (c.task.lane!==lane || (k!=='lane'&&k!=='push'&&k!=='split'&&k!=='defend'))) continue;
    if(c.fight!=null) continue;
    if(c.role==='SUP'){ support=c; continue; }
    const score=(G.t<840?skLane(c):c.sk+.6*c.at.lane) + (LANE_OF[c.role]===lane?7:0) + (c.role==='ADC'&&G.t>=840?8:0) + c.hp*7;
    if(score>farmScore){ farmer=c; farmScore=score; }
  }
  if(!count) return;
  const xp=minion[1]*(count===1?1:1.30/count)*(catcher?0.9:1)*(G.t>=840?1.25:1);
  // 小兵经验追赶：低于全场平均等级的英雄吃线经验略多
  const avgLvl=G.t>=840?G.champs.reduce((n,c)=>n+c.lvl,0)/10:0;
  for(const c of roster) if(present & (1<<c.i)) c.xp+=xp*XP_ROLE[c.role]*(avgLvl?1:1);
  if(!farmer) return;
  const gold=minion[0]+(minion===MINION.cannon||minion===MINION.super?upgrade:0);
  const opponent=G.lanes[lane][other(side)];
  const push=(G.front[lane]-0.5)*(farmer.blue?1:-1);
  const execute=support && support.supportCharges>0 && support.supportQuest<800 &&
    (minion===MINION.cannon || (minion===MINION.melee && G.random()<0.22));
  farmer.farmAt=G.t;
  if(execute){
    supportCharge(support,support.supportQuest<400?18:21);
    support.cs++; support.laneCs++;
    farmer.gold+=gold; farmer.tg+=gold;
    return;
  } else {
    const skill=G.t<840?skLane(farmer):farmer.sk+.6*farmer.at.lane;
    const freeze=G.lanes[lane].control==='freeze' && opponent && skLane(opponent)>skill+3;
    const underTower=push< -0.10;
    const aim=(farmer.role==='TOP'?0.805:farmer.role==='ADC'?0.970:0.92)+(skill-80)*0.0056+(farmer.hp-0.8)*0.12;
    const supCover=support && farmer.role==='ADC' ? 0.52 : 1;
    const pressure=(catcher?0.12:0)+((farmer.farmPressure>G.t?0.075:0)+(freeze?0.045:0)+(underTower?Math.max(0.02,0.068-(skill-80)*0.0024):0))*supCover;
    if(G.random()>=clamp(aim-pressure,0.45,0.985)) return;
  }
  farmer.cs++; farmer.laneCs++;
  farmer.gold+=gold; farmer.tg+=gold;
}

function supportCharge(c,gold){
  c.supportCharges--;
  c.supportQuest+=gold;
  c.gold+=gold; c.tg+=gold;
}
function lanePos(G, c, lane, off){
  const dir = c.blue ? 1 : -1;
  const s = clamp(G.front[lane] - dir*(off==null?0.03:off), 0.05, 0.95);
  return lanePt(lane, s);
}

// 选手个体行为：移动、发育、回城、复活
function tickChamp(G, c){
  const t = G.t;
  c.px = c.x; c.py = c.y;
  const DT = SIM5.DT;
  if(c.fightCd>0) c.fightCd -= DT;
  // 被动收入
  if(t > 65){ c.gold += 2.04*DT; c.tg += 2.04*DT; }
  if(c.role==='SUP' && c.supportQuest<800 && t>=c.supportExecute){
    c.supportExecute+=20; c.supportCharges=Math.min(3,c.supportCharges+1);
  }
  if(!c.alive){
    c.rt = c.respawnAt==null ? c.rt-DT : c.respawnAt-t;
    if(c.rt <= 0){ c.alive = true; c.hp = 1; const [fx,fy] = MAP5.fountain[c.blue?'blue':'red']; c.x=fx; c.y=fy; c.px=fx; c.py=fy; shop(G, c); }
    return;
  }
  if(c.recall>0){
    c.recall -= DT;
    if(c.recall<=0){ c.recall = 0; const [fx,fy] = MAP5.fountain[c.blue?'blue':'red']; c.x=fx; c.y=fy; c.px=fx; c.py=fy; c.hp=1; c.lastBack=t; shop(G, c); }
    return;
  }
  if(c.fight!=null) return;
  // 泉水回血
  const fz = MAP5.fountain[c.blue?'blue':'red'];
  if(Math.abs(c.x-fz[0]) + Math.abs(c.y-fz[1]) < 120) c.hp = Math.min(1, c.hp+0.08*DT);
  else c.hp = Math.min(1, c.hp + 0.0025*DT);
  // 目标点
  const tk = c.task;
  if(tk.k!=='jungle') c.campT=0;
  let tx = c.x, ty = c.y;
  if(tk.k==='lane' || tk.k==='split'){
    const offset=c.warnedUntil>t?(tk.lane==='bot'?0.062:0.085):tk.k==='split'?-0.01:c.role==='SUP'?0.038:c.role==='ADC'?0.028:c.ranged?0.04:0.025;
    [tx,ty]=lanePos(G,c,tk.lane,offset);
  }
  else if(tk.k==='jungle'){
    [tx,ty] = farmCamp(G,c);
  }
  else if(tk.k==='go' || tk.k==='obj' || tk.k==='gank' || tk.k==='push' || tk.k==='defend'){
    if(tk.lane && (tk.k==='push'||tk.k==='defend')) [tx,ty] = lanePos(G, c, tk.lane, tk.k==='push' ? 0.0 : 0.05);
    else { tx = tk.x; ty = tk.y; }
    if(tk.k==='gank' && t > tk.until){ c.task = TK({k: c.role==='JUG'?'jungle':'lane', lane: LANE_OF[c.role]}); }
  }
  else if(tk.k==='base'){ tx = fz[0]; ty = fz[1]; }
  // 带线/推线最多推到对方高地塔外，让超级兵进高地；上高地打门牙/水晶要等 go 指令
  if((tk.k==='push'||tk.k==='lane'||tk.k==='split') && tk.lane && t>=840){
    const enc=c.blue?'red':'blue', en=MAP5.nexus[enc];
    if(Math.abs(tx-en[0])+Math.abs(ty-en[1])<300){
      const hg=G.towers.find(tw=>tw.side===enc && tw.lane===tk.lane && tw.tier===3);
      if(hg){ const [hx,hy]=lanePt(tk.lane, hg.s+(c.blue?-0.04:0.04)); tx=hx; ty=hy; }
    }
  }
  // 视野判断：前方敌人明显更强且不是在守塔/抢资源时，原地后撤等待队友
  if(tk.k!=='base' && t > 120){
    let ep = 0, ap = c.pw||0;
    const group=G.champs, x=c.x, y=c.y, side=c.side;
    for(let i=0;i<group.length;i++){
      const o=group[i];
      if(!o.pw || !o.alive || o===c || Math.abs(o.x-x)+Math.abs(o.y-y)>300) continue;
      if(o.side===side) ap+=o.pw; else ep+=o.pw;
    }
    // 在敌方高地里没有上高地指令时更谨慎：对面人到齐就先退出来，别被门牙塔和守方反打
    const en=MAP5.nexus[c.blue?'red':'blue'], inEnemyBase=Math.abs(x-en[0])+Math.abs(y-en[1])<330;
    if(ep > ap*(tk.k==='defend'?2.3:inEnemyBase && tk.k!=='go'?0.95:1.7) && !(tk.k==='lane' && t<840 && ep < ap*2.6)){
      const back = MAP5.fountain[c.blue?'blue':'red'];
      const bx = back[0]-c.x, by = back[1]-c.y, bd = hyp(bx,by)||1;
      tx = c.x + bx/bd*60*DT; ty = c.y + by/bd*60*DT;
    }
  }
  const dx = tx-c.x, dy = ty-c.y, dd = hyp(dx,dy);
  const spd = SIM5.SPD * (c.bootsDone?1.12:1) * (G.team[c.side].baronT>t?1.1:1);
  if(dd > 1){ const m = Math.min(dd, spd*DT); c.x += dx/dd*m + (G.random()-0.5)*3; c.y += dy/dd*m + (G.random()-0.5)*3; }
  if(t>65 && c.role==='SUP'){ c.gold+=0.55*DT; c.tg+=0.55*DT; }
  while(c.lvl < 18 && c.xp >= XP_LV[c.lvl+1]) c.lvl++;
  // 回城：残血或者钱够了
  const lowHp = c.hp < (t<840 && c.task.k==='lane' ? (c.role==='ADC'?0.30:0.36) : 0.3);
  const rich = t-c.lastBack>G.team[c.side].recallWait && (tk.k==='lane'||tk.k==='jungle'||tk.k==='split') && G.front[tk.lane||'mid']!==undefined && c.gold>=nextItemCost(c);
  if((lowHp || (rich && G.random()<0.06*DT)) && tk.k!=='obj' && tk.k!=='defend' && !nearEnemy(G, c, 160)){
    startRecall5(c);
  }
}
function startRecall5(c){
  c.recall = 8;
  c.pw = 0;
}
function nearEnemy(G, c, radius){
  const limit=radius*radius;
  for(const o of G.rosters[other(c.side)]){
    if(!o.alive) continue;
    const x=o.x-c.x,y=o.y-c.y;
    if(x*x+y*y<limit) return true;
  }
  return false;
}
function nextItemCost(c){
  const b = c.build;
  if(b.sup && !c.supDone) return 0;
  if(!c.bootsDone && c.coreIdx>=1) return ITEMS[b.boots][1];
  const id = b.core[c.coreIdx]; return id ? ITEMS[id][1] - (c.partial||0) : 99999;
}
// 回到泉水购物：按出装路线买成装，钱不够就先投资“合成中”的小件
function shop(G, c){
  const b = c.build;
  const buy = id => { c.items.push(id); if(G.rec) G.evs.push([G.t,'B',c.i,id]); };
  const remove = slot => { c.items.splice(slot,1); if(G.rec) G.evs.push([G.t,'S',c.i,slot]); };
  if(b.sup && !c.supDone && c.tg > 1100){
    c.supDone = true;
    const mapSlot = c.items.indexOf(3865);
    if(mapSlot>=0) remove(mapSlot);
    buy(b.sup);
  }
  let guard = 0;
  while(guard++ < 4){
    if(!c.bootsDone && c.coreIdx>=1){
      const cost = ITEMS[b.boots][1];
      if(c.gold >= cost){ c.gold -= cost; c.invest += cost; c.bootsDone = true; buy(b.boots); continue; }
      break;
    }
    const id = b.core[c.coreIdx]; if(!id) break;
    const cost = ITEMS[id][1] - (c.partial||0);
    if(c.gold >= cost){
      c.gold -= cost; c.invest += cost; c.partial = 0; c.coreIdx++;
      // 6 格满时卖掉出门装
      if(c.items.length >= 6){ const s = c.items.findIndex(x=>ITEMS[x][2]==='start'); if(s>=0) remove(s); }
      buy(id);
      if(c.coreIdx===2 && (c.role==='MID'||c.role==='ADC') ) feed(G, c.side, '装备成型', `${cname(c)} 两件套成型，输出能力大幅提升。`);
      continue;
    }
    // 先买小件：把一部分钱投入下一件成装
    const part = Math.floor(Math.min(c.gold, cost-1) / 50) * 50;
    if(part >= 300){ c.gold -= part; c.invest += part; c.partial = (c.partial||0) + part; }
    break;
  }
  // 药水
  if(c.items.indexOf(2003)<0 && G.t < 900 && c.gold>=50 && c.items.length<6){ c.gold -= 50; }
}

// ---------------- 团队宏观决策 ----------------
function TK(o){ return {k:o.k, lane:o.lane||null, x:o.x||0, y:o.y||0, o:o.o||null, until:o.until||0}; }
function setTask(c, task){ c.task = TK(task); }
function lanePriority(G, side, lane){
  const direction=G.team[side].blue?1:-1;
  let value=(G.front[lane]-0.5)*direction*2;
  for(const c of G.champs){
    if(LANE_OF[c.role]!==lane || !c.alive || c.recall>0 || c.task.k!=='lane') continue;
    value+=(c.side===side?1:-1)*(c.hp*0.21 + (c.tags.has('early')?0.07:0));
  }
  return clamp(value,-1,1);
}
function riverPriority(G, side, lane){ return lanePriority(G,side,lane)*0.64 + lanePriority(G,side,'mid')*0.36; }
function plan5(G, side){
  const t = G.t, tm = G.team[side], en = other(side);
  const mine = teamChamps(G, side);
  const relativePower = (teamPow(G, side)+1) / (teamPow(G, en)+1);
  const R = t<840?relativePower:Math.sqrt(relativePower);
  const enAlive = aliveN(G, en), myAlive = aliveN(G, side);
  const o = G.obj;
  const blue = tm.blue;
  const stance = G.stance[side];
  const tempo=tm.tempoT>t?0.12:0;
  const enemyAt = (pt, range) => {
    let count=0;
    for(const c of G.rosters[en]){
      const dx=c.x-pt[0],dy=c.y-pt[1];
      if(c.alive && dx*dx+dy*dy < range*range) count++;
    }
    return count;
  };
  const soon = (key, lead=tm.prep) => o[key].up || (o[key].next!=null && o[key].next-t<lead && o[key].next>t);
  const goObj = (list, pt, kind) => {
    if(!o[kind].up && tm.setup[kind]?.spawn!==o[kind].next)
      tm.setup[kind]={spawn:o[kind].next, t};
    list.forEach(c=>{ if(c.alive) setTask(c, {k:'obj', x:pt[0]+(G.random()-0.5)*30, y:pt[1]+(G.random()-0.5)*30, o:kind}); });
  };

  if(t < 840){
    // ===== 对线期 =====
    for(const c of mine){
      if(((c.task.k==='gank'||c.task.o==='invade') && t<c.task.until) || (c.task.k==='obj' && soon(c.task.o))) continue;
      const kind=c.role==='JUG'?'jungle':'lane', lane=LANE_OF[c.role];
      if(c.task.k!==kind || c.task.lane!==lane) setTask(c,{k:kind,lane});
    }
    const jg = mine.find(c=>c.role==='JUG');
    // 打野 Gank
    if(jg && jg.alive && jg.recall===0 && t >= tm.gankT && jg.task.k==='jungle'){
      const early = (tm.tags.early||0) + (tm.tags.pick||0)*0.6;
      let best=null, bs=-1e9;
      for(const lane of LANES3){
        const foes = G.champs.filter(x=>x.side===en && x.alive && x.task.k==='lane' && x.task.lane===lane);
        if(!foes.length) continue;
        const allies = mine.filter(x=>x.alive && x.task.k==='lane' && x.task.lane===lane);
        const over = blue ? (0.5 - G.front[lane]) : (G.front[lane]-0.5); // 敌方压线越深越好抓
        const setup=allies.reduce((s,a)=>s+a.combat.control*a.hp,0);
        const escape=foes.reduce((s,f)=>s+f.combat.escape,0);
        const sc = foes.reduce((s,f)=>s+(1-f.hp),0)*1.4 + over*3 + allies.reduce((s,a)=>s+a.hp,0)*0.4 + setup*0.35 - escape*0.22 + (lane==='bot'&&t>300?0.3:0) + G.random()*0.9;
        if(sc > bs){ bs = sc; best = lane; }
      }
      if(best){
        const [gx,gy] = lanePt(best, clamp(G.front[best] + (blue?0.02:-0.02), 0.08, 0.92));
        setTask(jg, {k:'gank', lane:best, x:gx, y:gy, until: t+38});
        tm.gankT = t + 205 + G.random()*90 - early*14;
      } else tm.gankT = t + 30;
    }
    const enemyJg=G.rosters[en][1];
    if(t>=350 && jg.task.k==='jungle' && jg.task.o!=='invade' && fightReady(jg) && jg.hp>0.77 &&
       t>=(tm.invadeT||0) && skSkirm(jg)>skSkirm(enemyJg)+5 && G.camps[side].every(ready=>ready>t+18) &&
       (lanePriority(G,side,'mid')>0.20 || !enemyJg.alive)){
      tm.invadeT=t+150;
      jg.campPlanT=0;
      setTask(jg,{k:'jungle',o:'invade',until:t+24});
    }
    // 辅助游走
    const sup = mine.find(c=>c.role==='SUP');
    if(sup && sup.alive && t >= tm.roamT && sup.task.k==='lane' && lanePriority(G,side,'bot')>-0.15 && (sup.tags.has('engage')||sup.tags.has('pick'))){
      const [gx,gy] = lanePt('mid', clamp(G.front.mid + (blue?0.03:-0.03), 0.1, 0.9));
      setTask(sup, {k:'gank', lane:'mid', x:gx, y:gy, until:t+30});
      tm.roamT = t + 200 + G.random()*120;
    }
    // 小龙
    if(soon('drag', tm.prep-3)){
      const grp = mine.filter(c=>(c.role==='JUG'||c.role==='SUP'||(t>=600&&c.role==='ADC')) && c.alive && c.recall===0);
      const prioBot = riverPriority(G,side,'bot');
      const enAtPit = enemyAt(MAP5.dragon, 220);
      const ourAtPit = mine.filter(c=>c.task.k==='obj' && c.task.o==='drag').length;
      const want = grp.some(c=>c.role==='JUG') && grp.length>=2 && grp.every(c=>c.hp>0.45) && (prioBot>0.05 || enAtPit>0 || R>1.15) && (enAtPit===0 || R + prioBot*0.10 > 0.8);
      if((want || ourAtPit) && (!(o.drag.fightUntil>t) || o.drag.controlled===side)){
        goObj(grp, MAP5.dragon, 'drag');
        const md=mine[2];
        if(t>=540 && fightReady(md) && md.hp>0.6 && enAtPit>=2 && lanePriority(G,side,'mid')>0) goObj([md], MAP5.dragon, 'drag');
      }
    }
    // 巢虫
    if(soon('grubs', Math.max(0, tm.macro*5))){
      const grp = mine.filter(c=>['JUG','TOP'].includes(c.role) && c.alive && c.recall===0);
      const prioTop = riverPriority(G,side,'top');
      const enAtPit = enemyAt(MAP5.baron, 220);
      if((!(o.grubs.fightUntil>t) || o.grubs.controlled===side) && grp.length && grp.every(c=>c.hp>0.6) && (prioTop>0 || R>1.1 || enAtPit) && (enAtPit===0 || R + prioTop*0.10>0.85)) goObj(grp, MAP5.baron, 'grubs');
    }
    return;
  }

  // ===== 中后期：抱团、拿资源、分推、推进 =====
  // 单带能力：优先读英雄的后期单带评级（CHAMP_TACTICS[c].split，0–3），旧数据没有时退回 split 标签
  const splitRate=c=>{ const v=window.CHAMP_TACTICS?.[c.c]?.split; return v!=null ? [0,0,2.0,2.4][v]||0 : (c.tags.has('split')?2:0); };
  const late = t >= 1500;
  // 分推手：带 split 标签的上/中单，否则无（保留给敌方抓单判断）
  if(tm.split===null){
    let sp=null;
    for(const c of mine){
      if(splitRate(c)>=2 && (c.role==='TOP'||c.role==='MID') && (!sp || c.sk>sp.sk)) sp=c;
    }
    tm.split = sp ? sp.i : -1;
  }
  const splitter = tm.split>=0 ? G.champs[tm.split] : null;
  // 基地告急：敌方 3 人以上压到我方高地塔（三塔/水晶/门牙）下，所有人回防，不再有人单带。
  let baseThreat=null;
  for(const tw of G.towers){
    if(tw.side!==tm.color || !tw.alive || tw.tier<3) continue;
    const n=enemyAt([tw.x,tw.y],tw.tier>=5?160:230);
    // 门牙塔/水晶：哪怕只有 1 人偷家也要回防；水晶兵营 2 人；高地塔 3 人
    if(n>=(tw.tier>=5&&tw.dmgable?1:tw.tier===4&&tw.dmgable?2:3) && (!baseThreat || tw.tier>baseThreat.tw.tier || n>baseThreat.n)) baseThreat={tw,n,lane:tw.lane||'mid'};
  }
  // 阵型：1-4（一人带线，四人抱团）或 1-3-1（两条边路各一人，中路三人）。每 60 秒重新评估一次。
  if(!tm.form || t>=tm.form.until){
    const splitCap=c=>splitRate(c)+(c.role==='TOP'?1:c.role==='MID'?0.6:0)+(c.combat.escape>0.4?0.5:0)+(c.combat.sustained>0.6?0.4:0);
    const cand=mine.filter(c=>c.role!=='SUP' && c.role!=='JUG' && splitCap(c)>=1.0).sort((a,b)=>splitCap(b)-splitCap(a)+(skSkirm(b)-skSkirm(a))*0.02);
    const enEngage=G.team[en].tags.engage||0;
    let kind='group', who=[];
    if(t>=1080 && t<1980 && cand.length>=2 && splitCap(cand[0])>=2 && splitCap(cand[1])>=1.0 && enEngage<=3 && G.random()<0.55+tm.macro*0.01){ kind='131'; who=cand.slice(0,2).map(c=>c.i); }
    else if(t>=1080 && t<1800 && cand.length && (splitCap(cand[0])>=2 || (t>=1260 && t<1800 && G.random()<0.55))){ kind='14'; who=[cand[0].i]; }
    const prevKind=tm.form?.kind, prevWho=tm.form?.who?.join();
    tm.form={kind, who, until:t+60};
    if(kind!=='group' && (kind!==prevKind || who.join()!==prevWho)){
      const names=who.map(i=>cname(G.champs[i]));
      feed(G, side, '运营', kind==='131' ? `${tm.name} 摆出 1-3-1：${names[0]} 上路、${names[1]} 下路带线，其余三人中路施压。` :
        `${tm.name} 转入 1-4 分推：${names[0]} 单带边路，其余四人抱团。`, true);
    }
  }
  const sideFor=(c, k)=>{
    if(tm.form.kind==='131') return k===0 ? 'top' : 'bot';
    const groupLane=focus && focus.pt ? (focus.pt[1] < 500 ? 'top' : 'bot') : siege;
    return groupLane==='top' ? 'bot' : groupLane==='bot' ? 'top' : (c.role==='ADC' ? 'bot' : 'top');
  };
  // 资源目标
  let focus = null;
  const objOK = (key, pt, need) => {
    const ob = o[key];
    const lead = key==='drag' ? tm.prep+2 : Math.max(0, tm.macro*6+5);
    if(!soon(key, lead) || (ob.fightUntil>t && ob.controlled && ob.controlled!==side)) return false;
    const enAtPit = enemyAt(pt, 260);
    if(R >= need || enAlive <= myAlive-2 || (enAtPit>0 && R>=need*0.85)) return true;
    // 落后方可以靠近资源的一侧先到，等满血队友集结后争夺。
    if(G.bountySide!==side || myAlive<4 || enAtPit>=4 || R<0.82) return false;
    let ready=0, jungleReady=false;
    for(const c of mine){
      if(!c.alive || c.recall || c.hp<0.64 || Math.abs(c.x-pt[0])+Math.abs(c.y-pt[1])>365) continue;
      ready++;
      if(c.role==='JUG') jungleReady=true;
    }
    return ready>=3 && jungleReady && ready>enAtPit;
  };
  if(objOK('elder', MAP5.dragon, 0.85)) focus = {k:'obj', o:'elder', pt:MAP5.dragon};
  else if(objOK('baron', MAP5.baron, late?1.05:1.2)) focus = {k:'obj', o:'baron', pt:MAP5.baron};
  else if(o.drag.next!=null && objOK('drag', MAP5.dragon, tm.drakes.length>=3||G.team[en].drakes.length>=3 ? 0.8 : 0.95)) focus = {k:'obj', o:'drag', pt:MAP5.dragon};
  else if(objOK('herald', MAP5.baron, 1.0)) focus = {k:'obj', o:'herald', pt:MAP5.baron};
  // 推进 / 防守
  let siege = null, defend = null;
  // 敌方在推我方塔？
  for(const lane of LANES3){
    const tw = firstAlive(G, tm.color, lane);
    if(!tw) continue;
    const attackers = enemyAt([tw.x,tw.y],160);
    if(attackers>=2 && (!defend || attackers > defend.n)) defend = {lane, n:attackers, tw};
  }
  const greed=clamp(((side==='A'?1:-1)*G.goldEdge-1100)/5400,0,0.48);
  const aggro = (stance==='push' ? 0.85 : stance==='safe' ? 1.25 : 1)-greed-tempo;
  if(!focus){
    if(R >= tm.siegeNeed*aggro || enAlive <= myAlive-1 || (t>=1140 && R>=0.96*aggro && G.random()<0.55)){
      // 选最容易推的路：敌方该路第一座存活建筑层级越低越好、兵线越深越好
      let best=null, bs=-1e9;
      for(const lane of LANES3){
        const tw = firstAlive(G, G.team[en].color, lane) || null;
        const tier = tw ? tw.tier : 7;
        const depth = blue ? G.front[lane] : 1-G.front[lane];
        const sc = depth*2 - (tier>=5?0:tier*0.3) + (lane==='mid'?0.4:0) + G.random()*0.5 + (tw&&tw.tier===4?0.8:0);
        if(sc>bs){ bs=sc; best=lane; }
      }
      siege = best;
      // 高地塔/水晶前对面人到齐、我方又没有明显优势时不硬上高地，转去拿资源或发育
      const hg = firstAlive(G, G.team[en].color, best);
      if(hg && hg.tier>=3 && enAlive>=myAlive && R<1.1 && (side==='A'?1:-1)*G.goldEdge<4500 && enemyAt([hg.x,hg.y],330)>=Math.min(4,myAlive)) siege = null;
      // 敌方所有路的水晶都破了 → 直取主基地
      const nexT = G.towers.find(x=>x.side===G.team[en].color && x.tier>=5 && x.alive);
      const inhibDown = G.towers.some(x=>x.side===G.team[en].color && x.tier===4 && !x.alive);
      // 破了水晶也不无脑冲家：人数领先 2 人、或人数领先且整体更强、或战力碾压时才上高地硬推
      const stomp=(side==='A'?1:-1)*G.goldEdge>4500 && myAlive>=enAlive;   // 大优势碾压局：直接上高地终结
      if(inhibDown && (stomp || enAlive<myAlive || (t>=1140 && R>1.05))){
        focus = {k:'go', pt:nexT?[nexT.x,nexT.y]:MAP5.nexus[G.team[en].color], o:'nexus'};
      }
    }
  }
  if(defend && (!focus || (G.bountySide===side && defend.tw.tier>=2 && focus.o!=='baron' && focus.o!=='elder')) &&
     (R >= 0.84 || defend.tw.tier>=2)) focus = {k:'defend', lane:defend.lane};
  // 对手已在一侧集结，而本方没有争夺窗口时，用另一侧兵线换取空间。
  if(!focus && !siege && t < 2100){
    const opposite=enemyAt(MAP5.dragon,205)>=3 && o.drag.up ? 'top' :
      enemyAt(MAP5.baron,205)>=3 && (o.baron.up||o.herald.up) ? 'bot' : null;
    const front=opposite && (blue?G.front[opposite]:1-G.front[opposite]);
    if(front>clamp(0.44-tm.macro*0.005,0.39,0.49) && myAlive>=3 && R>0.72) siege=opposite;
  }
  // 基地告急：敌人压到门牙塔/水晶（或水晶兵营）下时放弃小龙、大龙和单带，全员回防；离得远的人直接回城守家
  if(baseThreat && baseThreat.tw.dmgable && (baseThreat.tw.tier>=5 || (baseThreat.tw.tier===4 && baseThreat.n>=2 && focus?.o!=='baron' && focus?.o!=='elder')))
    focus = {k:'base', tw:baseThreat.tw};
  // 基地告急时只取消单带（见 allowSplit），防守与否沿用 defend 判断
  const allowSplit = !baseThreat && t < 2400 && (!focus || (focus.k!=='defend' && focus.o!=='baron' && focus.o!=='elder' && focus.o!=='nexus') || greed>0.14) &&
    (G.bountySide!==side || R>0.94) && myAlive>=4;
  const grouped = [];
  for(const c of mine){
    if(c.task.k==='gank' && t <= c.task.until) continue;
    const k=tm.form.who.indexOf(c.i);
    // 带线的人：敌方集结压过来、自己残血或敌方压过河道时不会孤军深入（由 tickChamp 的后撤判断兜底）
    if(allowSplit && k>=0 && c.alive && c.hp>0.45){
      setTask(c, {k:'split', lane: sideFor(c,k)});
      continue;
    }
    grouped.push(c);
  }
  // 阵型状态（观战比分栏、小地图标记与回放用）：只在真的有人在带线时算「生效」
  const formOn = tm.form.kind!=='group' && allowSplit && tm.form.who.some(i=>G.champs[i].task.k==='split');
  const formKey = formOn ? tm.form.kind+':'+tm.form.who.join() : '';
  if(formKey!==(tm.formKey||'')){
    tm.formKey=formKey; tm.formOn=formOn;
    if(G.rec) G.evs.push([t,'PL',side,formOn?tm.form.kind:'group',formOn?tm.form.who.slice():[]]);
  }
  if(focus && focus.k==='obj') goObj(grouped, focus.pt, focus.o);
  else if(focus && focus.k==='go') grouped.forEach(c=>setTask(c, {k:'go', x:focus.pt[0]+(G.random()-0.5)*40, y:focus.pt[1]+(G.random()-0.5)*40}));
  else if(focus && focus.k==='defend') grouped.forEach(c=>setTask(c, {k:'defend', lane:focus.lane}));
  else if(focus && focus.k==='base') grouped.forEach(c=>{
    if(!c.alive || c.recall>0) return;
    const far=focus.tw.tier>=5 && Math.abs(c.x-focus.tw.x)+Math.abs(c.y-focus.tw.y)>460;
    if(far && c.fight==null && !nearEnemy(G,c,220)){ setTask(c,{k:'base'}); startRecall5(c); }
    else setTask(c,{k:'defend', x:focus.tw.x, y:focus.tw.y});
  });
  else if(siege) grouped.forEach(c=>setTask(c, {k:'push', lane:siege}));
  else if(tm.form.kind==='131' && allowSplit && grouped.length>=3){
    // 1-3-1：中路三人卡线施压，打野在中路附近野区游走
    grouped.forEach(c=>setTask(c, c.role==='JUG' && G.random()<0.5 ? {k:'jungle'} : {k:R>=0.95?'push':'lane', lane:'mid'}));
  }
  else {
    // 均势或落后：分线发育，打野刷野；中期 ADC/辅助常常转中路
    for(const c of grouped){
      let lane = LANE_OF[c.role];
      if(c.role==='JUG'){ setTask(c, {k:'jungle'}); continue; }
      if(!late && (c.role==='ADC'||c.role==='SUP') && t>960-tm.macro*5) lane = 'mid';
      if(late && c.role!=='TOP') lane = 'mid';
      setTask(c, {k:'lane', lane});
    }
    // 中期抓单：有抓单英雄且敌方分推手孤立时，派人包夹
    const enSplit = G.team[en].split>=0 ? G.champs[G.team[en].split] : null;
    if(enSplit && enSplit.alive && enSplit.task.k==='split' && (tm.tags.pick||0) + (tm.tags.engage||0) >= 2 &&
        G.random()<clamp(0.32+(80-reaction5(enSplit))*0.013-enSplit.mental*0.06+(G.bountySide===side?0.19:0),0.10,0.73)){
      const lonely = !G.champs.some(x=>x.side===en && x!==enSplit && x.alive && hyp(x.x-enSplit.x,x.y-enSplit.y)<300);
      if(lonely){
        const hunters = mine.filter(c=>c.alive && c!==splitter && (c.role==='JUG' || c.tags.has('pick') || c.tags.has('engage'))).slice(0,3);
        hunters.forEach(h=>setTask(h, {k:'gank', lane:enSplit.task.lane, x:enSplit.x, y:enSplit.y, until:t+30}));
      }
    }
  }
}
function objUp(G, k){ const ob = G.obj[k]; return ob && (ob.up || (ob.next!=null && ob.next - G.t < 30 && ob.next > G.t)); }
function firstAlive(G, color, lane){
  if(!G.towerDirty && G.first) return G.first[color][lane] || null;
  let best = null;
  for(const tw of G.towers) if(tw.side===color && tw.lane===lane && tw.alive && (!best || tw.tier < best.tier)) best = tw;
  return best;
}

// ---------------- 对线换血（对线期每条线定时结算） ----------------
function placeWards(G){
  G.wardAt=G.t+51+G.random()*24;
  for(const side of ['A','B']){
    const wards=G.wards[side];
    while(wards.length && wards[0].until<=G.t) wards.shift();
    const lane=pickOne(LANES3,G.random);
    const blue=G.team[side].blue;
    const [x,y]=lanePt(lane,lane==='mid'?(blue?0.44:0.56):0.54);
    const toward=lane==='top'?1:lane==='bot'?-1:blue?-1:1;
    wards.push({x:x+toward*60,y:y+toward*60,until:G.t+92});
  }
}

function wardSees(G,side,c){
  return G.wards[side].some(w=>w.until>G.t && Math.abs(c.x-w.x)+Math.abs(c.y-w.y)<180);
}

function warnGanks(G){
  for(const hunter of G.champs){
    const lane=hunter.task.lane;
    if(hunter.task.k!=='gank' || !fightReady(hunter) || !lane) continue;
    const defender=G.rosters[other(hunter.side)][LANE_CARRY[lane]];
    const dx=hunter.x-defender.x, dy=hunter.y-defender.y;
    const d=dx*dx+dy*dy;
    if(d>80*80 && d<165*165 && defender.task.k==='lane' && fightReady(defender) &&
       reaction5(defender)>=78 && wardSees(G,defender.side,hunter)) defender.warnedUntil=G.t+SIM5.DT;
  }
}

function laneTrades(G){
  if(G.t>=1020) return;
  for(const lane of LANES3){
    const pos=G.front[lane];
    const [x,y]=lanePt(lane,pos);
    const state=G.lanes[lane];
    state.position=pos;
    const i=LANE_CARRY[lane];
    const a=state.A=lanePresence(G.rosters.A[i],x,y);
    const b=state.B=lanePresence(G.rosters.B[i],x,y);
    if(!a || !b) continue;
    const lead=laneStrength(a,b)-laneStrength(b,a);
    const first=lead>=0?a:b, second=first===a?b:a;
    const direction=first.blue?1:-1;
    const depth=(pos-0.5)*direction;
    const push=Math.abs(lead)+first.combat.magic*2+first.combat.sustained;
    state.control=push>10 && (first.gold>950 || first.hp-second.hp>0.19)?'fast':
      depth<0.055 && Math.abs(lead)>5 && first.hp>second.hp?'freeze':'slow';
    G.front[lane]=clamp(pos+direction*(state.control==='fast'?0.007:state.control==='freeze'?-0.002:0.002)*
      Math.min(1,Math.abs(lead)/10),0.25,0.75);

    tradeLane(G,first,second,Math.abs(lead));
    tradeLane(G,second,first,-Math.abs(lead));
    const attacker=a.hp>=b.hp?a:b;
    const target=attacker===a?b:a;
    const combatEdge=attacker.hp-target.hp+(attacker.flashCd<=G.t?0.08:0)-(target.flashCd<=G.t?0.08:0);
    const execute=attacker.spellCd<=G.t+3 || (target.hp<0.18 && attacker.flashCd<=G.t && attacker.hp>0.55);
    if(target.hp<(0.210+clamp(Math.abs(lead)-4,0,8)*0.0155) && combatEdge>0.21 && execute &&
       (pos-0.5)*(attacker.blue?1:-1)<0.14){
      const A=[a],B=[b];
      if(lane==='bot'){
        for(const c of [G.rosters.A[4],G.rosters.B[4]]){
          if(fightReady(c) && Math.abs(c.x-x)+Math.abs(c.y-y)<120) (c.side==='A'?A:B).push(c);
        }
      }
      startFight(G,A,B,'lane',x,y,null);
    } else if(second.hp<(lane==='bot'?0.25:0.30) && second.hp+0.13<first.hp && second.spellCd>G.t) {
      startRecall5(second);
    } else if(state.control==='fast' && depth>0.095 && first.gold>1350 && G.t-first.lastBack>100){
      startRecall5(first);
    }
    if(lane==='bot'){
      for(const s of ['A','B']){
        const sup=G.rosters[s][4];
        if(sup.supportCharges>0 && sup.supportQuest<800 && fightReady(sup) && Math.abs(sup.x-x)+Math.abs(sup.y-y)<165 && G.random()<0.22){
          supportCharge(sup,sup.supportQuest<400?18:21);
        }
      }
    }
  }
}

function lanePresence(c,x,y){
  return fightReady(c) && c.task.k==='lane' && Math.abs(c.x-x)+Math.abs(c.y-y)<=125?c:null;
}

function laneStrength(c, enemy){
  const spike=c.lvl>enemy.lvl && (c.lvl===2 || c.lvl===3 || c.lvl===6) ? 4 : 0;
  return skLane(c)+spike+(c.lvl-enemy.lvl)*1.8+c.counter*4+
    (c.tags.has('early')?3:0)+(c.tags.has('poke')?2.5:0)+(c.ranged&&!enemy.ranged?1.4:0);
}

function tradeLane(G, c, target, edge){
  if(c.spellCd>G.t || c.hp<0.28) return;
  const farming=G.t-target.farmAt<=3;
  const exposed=target.spellCd>G.t;
  if(!farming && !exposed && c.lvl<=target.lvl && G.random()>0.25) return;
  c.spellCd=G.t+9;
  const pressure=clamp(edge*0.0022,-0.029,0.05);
  const cover=(G.front[c.task.lane]-0.5)*(c.blue?1:-1)>0.095?0.56:1;
  const calmMul = Math.abs(edge) < 3.5 ? 0.37 : 1;
  const dmg=clamp(0.028+pressure+(farming?0.012:0)+(exposed?0.008:0)+(G.random()-0.5)*0.016,0.008,0.10)*cover*calmMul;
  c.dmg+=Math.min(dmg,Math.max(0,target.hp-0.10))*champMaxHp(target);
  target.hp=Math.max(0.10,target.hp-dmg);
  if(farming && dmg>0.044) target.farmPressure=G.t+6;
}

// ---------------- 遭遇检测 → 团战 / 抓人 ----------------
function riverObjectiveReady(G,key){
  const o=G.obj[key];
  return o.up || (o.next!=null && o.next>G.t && o.next-G.t<=15 &&
    (G.team.A.setup[key]?.spawn===o.next || G.team.B.setup[key]?.spawn===o.next));
}
function visionEdgeFor(G,side,key){
  const tm=G.team[side], opponent=G.team[other(side)], setup=tm.setup[key];
  if(!setup || tm.macro-opponent.macro<6 || setup.spawn-setup.t<30) return false;
  const theirs=opponent.setup[key];
  return theirs?.spawn!==setup.spawn || theirs.t-setup.t>=24;
}
function fightObjective(G, x, y){
  const atDragon=Math.abs(x-MAP5.dragon[0])+Math.abs(y-MAP5.dragon[1])<190;
  if(atDragon){
    if(riverObjectiveReady(G,'elder')) return 'elder';
    if(riverObjectiveReady(G,'drag')) return 'drag';
  }
  const atBaron=Math.abs(x-MAP5.baron[0])+Math.abs(y-MAP5.baron[1])<190;
  if(atBaron){
    if(riverObjectiveReady(G,'baron')) return 'baron';
    if(riverObjectiveReady(G,'herald')) return 'herald';
    if(riverObjectiveReady(G,'grubs')) return 'grubs';
  }
  for(let i=0;i<SCUTTLE_POINTS.length;i++){
    const [cx,cy]=SCUTTLE_POINTS[i];
    if(G.scuttle[i]<=G.t && Math.abs(cx-x)+Math.abs(cy-y)<70) return 'scuttle';
  }
  return null;
}
function fightReady(c){
  return c.alive && c.recall===0 && c.fightCd<=0 && c.fight==null;
}

function encounters(G){
  const cs=G.champs,R=SIM5.ENC,t=G.t;
  const offset=(t/SIM5.DT&1)*5;
  for(let i=0;i<10;i++){
    const c=cs[(i+offset)%10];
    if(!fightReady(c)) continue;
    for(let j=i+1;j<10;j++){
      const o=cs[(j+offset)%10];
      if(o.side===c.side || !fightReady(o)) continue;
      const dx=o.x-c.x,dy=o.y-c.y;
      // 高地内（离任一方水晶较近）：守方会主动迎战攻上来的敌人，接战距离更大
      const mx=(c.x+o.x)/2,my=(c.y+o.y)/2;
      const inBase=Math.abs(mx-MAP5.nexus.blue[0])+Math.abs(my-MAP5.nexus.blue[1])<240 || Math.abs(mx-MAP5.nexus.red[0])+Math.abs(my-MAP5.nexus.red[1])<240;
      const RR=R;
      if(dx*dx+dy*dy>RR*RR) continue;
      const x=mx,y=my;
      const resource=fightObjective(G,x,y);
      const ck=c.task.k,ok=o.task.k;
      const ganker=ck==='gank'?c:ok==='gank'?o:null;
      const invasion=ck==='jungle' && ok==='jungle';
      const active=ck==='push'||ok==='push'||ck==='defend'||ok==='defend'||ck==='go'||ok==='go';
      if(!resource && !ganker && !invasion && !active) continue;
      if(!resource && !ganker && G.team.A.calmT>t && G.team.B.calmT>t) continue;
      if(resource && G.obj[resource].fightUntil>t) continue;
      if(ganker && !gankWindow(G,ganker,ganker===c?o:c)) continue;
      const A=[],B=[];
      const radius=resource?185:154;
      let pa=0,pb=0;
      for(const member of cs){
        if(!fightReady(member) || Math.abs(member.x-x)+Math.abs(member.y-y)>radius) continue;
        if(member.side==='A'){ A.push(member); pa+=member.pw; }
        else { B.push(member); pb+=member.pw; }
      }
      if(!A.length || !B.length) continue;
      if(!resource && !ganker && Math.min(pa,pb)*3<Math.max(pa,pb)) continue;
      const n=A.length+B.length;
      const kind=resource==='scuttle'?'skirm':A.length>=2&&B.length>=2&&n>=6?'team':
        ganker && Math.min(A.length,B.length)===1?'gank':'skirm';
      startFight(G,A,B,kind,x,y,resource);
      break;
    }
  }
}

function gankWindow(G, hunter, target){
  const lane=hunter.task.lane;
  const depth=(G.front[lane]-0.5)*(target.blue?1:-1);
  const seen=wardSees(G,target.side,hunter);
  const cover=G.rosters[target.side][1];
  const counter=fightReady(cover) && dist(cover,target)<150;
  if(counter) return true;
  const chance=0.39+depth*1.7+(hunter.role==='JUG'?0.08:0)+(skSkirm(hunter)-skSkirm(target))*0.012+
    (target.flashCd>G.t?0.13:0)+(1-target.hp)*0.24-(seen?0.24+(reaction5(target)-80)*0.008:0);
  if(G.random()<clamp(chance,0.10,0.91)) return true;
  hunter.fightCd=12;
  if(seen && reaction5(target)>=78){
    const [x,y]=lanePos(G,target,lane,0.085);
    target.x+=(x-target.x)*0.60;
    target.y+=(y-target.y)*0.60;
  }
  return false;
}

function fightProfile(group){
  const sum={...EMPTY_COMBAT_PROFILE,poke:0};
  for(const c of group){
    const k=c.combat, ready=0.45+0.55*c.hp;
    for(const key in k) sum[key]+=k[key]*ready;
    // 只有反制英雄实际进场时才会加强这一手。对手没有对应机制时不产生收益。
    if(c.counter){
      const prepared=c.counter*ready*0.85;
      sum.antiDash+=k.antiDash*prepared;
      sum.antiMagic+=k.antiMagic*prepared;
      sum.antiAuto+=k.antiAuto*prepared;
      sum.guardProjectile+=k.guardProjectile*prepared;
    }
    if(c.tags.has('poke')) sum.poke+=ready;
  }
  return sum;
}
function localFightBonus(own, enemy, kind, river){
  const chain=Math.min(2.4,own.control)*(0.014 + Math.min(1.8,own.engage)*0.009);
  const opening=own.engage/(1+0.35*enemy.protect+0.30*enemy.antiDash*own.dash);
  const zoning=own.antiDash*Math.min(2.2,enemy.dash)*0.023;
  const defense=own.antiMagic*Math.min(2.8,enemy.magic)*0.013 + own.antiAuto*Math.min(2.3,enemy.sustained)*0.017 + own.guardProjectile*Math.min(2.4,enemy.projectile)*0.015;
  if(kind!=='team') return clamp(chain + opening*0.019 + zoning + defense - enemy.escape*0.009,-0.05,0.12);
  const screen=Math.min(2.2,own.frontline)*Math.min(2.4,own.sustained)*0.016;
  const peel=Math.min(2,own.protect)*Math.min(2.4,enemy.engage)*0.016;
  return clamp(chain + opening*0.019 + zoning + defense + screen + peel + own.poke*(river?0.014:0.008),0,0.19);
}
// 团战/抓人结算：集火、击杀、助攻（严格对账），存活者状态
const KILL_WEIGHT = {TOP:1,JUG:1.1,MID:1.35,ADC:1.6,SUP:0.3};
// 输出占比：辅助主要提供控制、保护和视野，自身伤害远低于其他位置。
// 只有法师型消耗辅助保留较多伤害；这样辅助独自去别的路单杀几乎不会发生。
const DAMAGE_SHARE = {TOP:1,JUG:1,MID:1.03,ADC:1.04,SUP:0.66};
function fightDamageShare(c){
  if(c.role!=='SUP') return DAMAGE_SHARE[c.role]||1;
  return c.tags.has('poke') && c.combat.magic>0.5 ? 0.85 : DAMAGE_SHARE.SUP;
}
const ACTION_TEXT = {engage:'开团命中',engageMiss:'开团落空',cc:'接上控制',ult:'交出大招',flash:'交闪撤出',dodge:'闪现躲掉致死伤害',peel:'回身保护',escape:'拉开撤退',steal:'惩戒抢下资源'};

function startFight(G,A,B,kind,x,y,resource){
  const t=G.t;
  const big=resource==='baron'||resource==='elder'||(resource==='drag' && Math.max(G.team.A.drakes.length,G.team.B.drakes.length)>=3);
  const press=(big?0.8:kind==='team'?0.35:0.15)+pressureOf(G.d.ctx)*0.5;
  const profileA=fightProfile(A),profileB=fightProfile(B);
  const F={
    id:++G.fightId,x,y,kind,resource,start:t,phase:'engage',A:[],B:[],hp:[],cc:[],ult:[],log:[],
    arrival:[],power:[],hits:[],aim:[],damage:new Float64Array(10),members:[],killsA:0,killsB:0,miss:null,peel:[],nextCc:[],
    scale:{
      A:Math.exp(randn(G.random)*SIM5.FN_FIGHT)*(1+localFightBonus(profileA,profileB,kind,!!resource)),
      B:Math.exp(randn(G.random)*SIM5.FN_FIGHT)*(1+localFightBonus(profileB,profileA,kind,!!resource))
    },
    pressure:{A:press+(G.goldEdge< -3000?.35:0),B:press+(G.goldEdge>3000?.35:0)},
    stress:{A:(big?.60:0)+(G.goldEdge< -3000?.35:0),B:(big?.60:0)+(G.goldEdge>3000?.35:0)},
    hunted:kind==='gank' ? (A.length<B.length?'A':'B') : null,
    cover:{A:1,B:1}
  };
  for(const tw of G.towers){
    if(!tw.alive || tw.tier>5 || Math.abs(tw.x-x)+Math.abs(tw.y-y)>158) continue;
    const side=tw.side===G.team.A.color?'A':'B';
    F.cover[side]=Math.min(F.cover[side],tw.tier===1?0.90:tw.tier===2?0.72:tw.tier===5?0.80:0.58);
  }
  const defenders=G.goldEdge>0?B:A, attackers=G.goldEdge>0?A:B;
  const deficit=Math.abs(G.goldEdge);
  if(t>=900 && deficit>(t<1200?2750:440) && defenders.length>=3){
    const side=defenders[0].side;
    const ready=defenders.filter(c=>c.hp>0.52).length/defenders.length;
    const exposed=attackers.filter(c=>c.task.k==='push'||c.task.k==='split'||c.task.k==='go'||(c.task.k==='obj'&&(F.resource==='baron'||F.resource==='elder'))).length/attackers.length;
    const position=F.cover[side]<1 ? 1 : resource ? 0.83 : 0.49;
    const coordination=clamp(0.55+position*0.80+exposed*0.55,0,1.40)*ready;
    // Defenders can meet a siege with a grouped counter-engage and shorter reinforcement routes.
    const holding=0.85+clamp((deficit-1400)/1400,0,1)*0.07-clamp((deficit-4600)/2000,0,1)*0.12;
    // 高地内（水晶附近）守方本来就有门牙塔和复活优势，这里的防守加成封顶，避免高地变成绞肉机
    const nx=MAP5.nexus[G.team[side].color], deep=Math.abs(x-nx[0])+Math.abs(y-nx[1])<330;
    F.cover[side]*=Math.max(deep?0.62:0.266,1-holding*coordination*Math.min(1,deficit/920));
  }
  for(const c of A) joinFight(G,F,c);
  for(const c of B) joinFight(G,F,c);
  G.fights.push(F);
  G.fightCounts[kind]++;
  if(resource) G.obj[resource].fightUntil=t+(resource==='scuttle'?35:100);
  if(kind!=='lane'){
    const calm=kind==='team'?(t>=1200?150:75):kind==='skirm'?(t>=1200?45:30):15;
    G.team.A.calmT=Math.max(G.team.A.calmT,t+calm);
    G.team.B.calmT=Math.max(G.team.B.calmT,t+calm);
  }
  G.fx.push({t,x,y,n:0});
  feed(G,null,kind==='team'?'团战过程':'遭遇战过程','双方接战 · '+A.length+' 对 '+B.length,false,F.id);
  if(G.rec){
    G.evs.push([t,'F',Math.round(x),Math.round(y),0]);
    G.evs.push([t,'FS',F.id,Math.round(x),Math.round(y),kind,F.members.slice(),resource]);
  }
  return F;
}

function joinFight(G,F,c){
  const i=c.i;
  c.fight=F.id;
  F[c.side].push(i);
  F.members.push(i);
  F.arrival[i]=G.t;
  F.hp[i]=c.hp;
  F.cc[i]=0;
  F.ult[i]=c.lvl>=6 && c.ultCd<=G.t;
  F.hits[i]=0;
  F.peel[i]=c.combat.protect>0.6;
  F.aim[i]=G.random();
  const skill=F.kind==='team' || F.resource==='baron' || F.resource==='elder' ? skFight(c, G.t>=1500) :
    F.kind==='lane' ? skLane(c) : c.side===F.hunted ? (skLane(c)+skSkirm(c))*.5 :
    G.t>=1500 ? (skSkirm(c)+skFight(c,true))*.5 : skSkirm(c);   // 后期分推与小规模交战同样考验团战能力
  const stress=F.stress[c.side]+pressureOf(G.d.ctx)*.45+(G.d.ctx?.matchPoint?.12:0)+(c.deathStreak>=2?.35:0);
  const mental=Math.exp((c.at?.ment||0)*.012*stress);
  const gear=Math.exp(SIM5.LV*c.lvl + Math.log1p(c.invest/SIM5.IT)*SIM5.EQUIP);
  F.power[i]=champPow(G,c,F.pressure[c.side])/(Math.pow(gear,0.62)*(0.3+0.7*c.hp))*
    Math.exp((skill-c.sk)/SIM5.SK)*F.scale[c.side]*mental;
}

function fightAction(G,F,actor,action,target){
  if(action!=='steal' && F.log.length>=6) return;
  const event=[G.t,'FA',F.id,actor.i,action,target?.i??null];
  F.log.push(event);
  if(G.rec) G.evs.push(event);
  const edge=target && actor.at && target.at;
  const attr=edge && (action==='flash'||action==='dodge'||action==='escape') &&
    actor.react-target.react>=6 && actor.at.react>target.at.react ? 'react' : null;
  feed(G,actor.side,F.kind==='team'?'团战过程':'遭遇战过程',
    cname(actor)+' '+ACTION_TEXT[action]+(target?' · '+target.tag:'')+'。',action==='steal',F.id,attr);
}

function fightTarget(G,F,c){
  let best=null,score=-Infinity;
  const dive=c.combat.dash>0.45 && c.tags.has('pick');
  for(const i of F[other(c.side)]){
    const o=G.champs[i];
    if(o.fight!==F.id || !o.alive) continue;
    const flank=(F.aim[c.i]+F.aim[i]*0.91)%1;
    const priority=(1-o.hp)*0.65+o.combat.frontline*(dive?-0.25:0.44)+flank*0.52
      -(o.combat.frontline<0.5?(reaction5(o)+o.sk-160)*0.006:0)+(dive&&o.ranged?0.21:0);
    if(priority>score){ score=priority; best=o; }
  }
  return best;
}

function openFight(G,F,elapsed){
  let actor=null,best=-Infinity;
  for(const i of F.members){
    const c=G.champs[i];
    if(!c.alive || c.fight!==F.id || F.cc[i]>G.t || (elapsed===2 && c.side===F.opener)) continue;
    const score=c.combat.engage*17+c.sk*0.55+F.aim[i]*12;
    if(score>best){ best=score; actor=c; }
  }
  const target=actor && fightTarget(G,F,actor);
  if(!target) return;
  if(elapsed===1) F.opener=actor.side;
  const chance=clamp(0.56+0.012*(actor.sk-reaction5(target))+actor.combat.control*0.09,0.35,0.90);
  if(G.random()<chance){
    F.cc[target.i]=G.t+1+Math.min(1.5,actor.combat.control*1.3);
    F.hits[target.i]|=1<<actor.i;
    fightAction(G,F,actor,'engage',target);
  } else {
    if(elapsed===1) F.miss=actor.side;
    fightAction(G,F,actor,'engageMiss',target);
  }
}

function fightTick(G,F){
  const elapsed=G.t-F.start;
  if(F.kind!=='lane' && elapsed<=6){
    const r=F.resource?167:131;
    for(const c of G.champs){
      if(F.arrival[c.i]!=null || !fightReady(c) || Math.abs(c.x-F.x)+Math.abs(c.y-F.y)>r) continue;
      joinFight(G,F,c);
    }
  }
  for(const i of F.members){
    if(F.nextCc[i]){
      F.cc[i]=Math.max(F.cc[i],F.nextCc[i]);
      F.nextCc[i]=0;
    }
  }
  F.phase=elapsed<=2?'engage':elapsed>8?'chase':'brawl';
  if(elapsed===1 || (elapsed===2 && F.kind==='team')) openFight(G,F,elapsed);
  const damage=F.damage;
  damage.fill(0);
  const base=F.kind==='lane'?0.116:F.kind==='team'?0.049:F.kind==='gank'?0.092:0.064;
  // 后期伤害增长快于坦度：20 分钟后团战/小规模交战逐步更致命
  const late=F.kind==='lane'?0:clamp((G.t-1260)/540,0,1);
  const lethal=1+late*(F.kind==='team'?LATE_TF.dmg:LATE_TF.dmg*LATE_TF.small);
  for(const i of F.members){
    const c=G.champs[i];
    if(!c.alive || c.fight!==F.id || F.cc[i]>G.t) continue;
    const target=fightTarget(G,F,c);
    if(!target) continue;
    let mult=F.phase==='engage'?0.85:F.phase==='chase'?0.88:1;
    if(elapsed===1 && c.side===F.miss) mult*=0.7;
    if(F.arrival[i]>F.start && G.t-F.arrival[i]<3) mult*=0.68;
    if(F.ult[i] && (elapsed===2+(i%5)%3 || (elapsed>=2 && c.hp<0.35))){
      F.ult[i]=false;
      c.ultCd=G.t+clamp(120-10*Math.floor((c.lvl-1)/5)-14*c.combat.control,80,120);
      mult*=1.6+Math.min(0.6,0.19*(c.combat.control+c.combat.engage+c.combat.magic));
      fightAction(G,F,c,'ult',target);
      if(c.combat.control>0.60 && F.cc[target.i]<=G.t && !F.nextCc[target.i] && G.random()<c.combat.control*0.45){
        F.nextCc[target.i]=G.t+1.65;
        fightAction(G,F,c,'cc',target);
      }
    }
    const hit=base*lethal*mult*F.power[i]*fightDamageShare(c)*(0.63+0.37*c.hp)*F.cover[target.side]/
      (1+target.combat.frontline*0.38+(target.lvl-1)*0.023+target.invest/28500);
    damage[target.i]+=hit;
    c.dmg+=hit*champMaxHp(target);
    F.hits[target.i]|=1<<i;
  }
  for(const i of F.members) if(damage[i]) takeFightDamage(G,F,G.champs[i],damage[i],elapsed);
  const a=remainingFightPower(G,F,F.A),b=remainingFightPower(G,F,F.B);
  const maxDur=F.kind==='lane'?3:(F.resource?15:12)+(F.kind==='team'?Math.round(late*LATE_TF.dur):0);
  if(elapsed>=maxDur || !a || !b){
    finishFight(G,F,a>b?'A':b>a?'B':F.scale.A>=F.scale.B?'A':'B');
  }
}

// 结算展示用的对英雄伤害：把相对血量伤害换算成近似生命值（随等级与装备增长），不消耗随机数
const LATE_TF={dmg:0.55, small:0, escape:0.5, dur:6};
function champMaxHp(c){ return 620+95*(c.lvl-1)+(c.invest||0)*0.12; }
function takeFightDamage(G,F,c,damage,elapsed){
  const i=c.i;
  if(damage>=c.hp && c.hp>0.12){
    for(const j of F[c.side]){
      const guard=G.champs[j];
      if(i===j || !F.peel[j] || !guard.alive || guard.fight!==F.id || F.cc[j]>G.t) continue;
      F.peel[j]=false;
      damage*=0.88;
      fightAction(G,F,guard,'peel',c);
      break;
    }
  }
  c.hp=Math.max(0,c.hp-damage);
  if(c.hp===0 && c.flashCd<=G.t && G.random()<clamp(0.25+0.01*(reaction5(c)-80),0.06,0.57)){
    c.hp=0.12;
    c.flashCd=G.t+300;
    fightAction(G,F,c,'dodge',null);
  } else if(c.hp===0){
    const attackers=F[other(c.side)].filter(j=>F.hits[i]&(1<<j)).map(j=>G.champs[j]);
    const killer=wpick(attackers,a=>KILL_WEIGHT[a.role]*F.power[a.i]+0.01,G.random);
    applyKill(G,killer,c,attackers.filter(a=>a!==killer),F.id);
    if(c.side==='A') F.killsB++; else F.killsA++;
  } else if(F.kind!=='lane' && elapsed>=3 && c.hp<0.22 && (c.combat.escape>0.1 || c.flashCd<=G.t) &&
      G.random()<clamp(0.15+c.combat.escape*0.38+(reaction5(c)-80)*0.008,0.04,0.60)*(G.t>=1200 && F.kind==='team'?LATE_TF.escape:1)){
    const flash=c.flashCd<=G.t && c.combat.escape<0.35;
    if(flash) c.flashCd=G.t+300;
    c.fight=null;
    c.fightCd=27;
    setTask(c,{k:'base'});
    startRecall5(c);
    fightAction(G,F,c,flash?'flash':'escape',null);
  }
  F.hp[i]=c.hp;
}

function remainingFightPower(G,F,roster){
  let power=0;
  for(const i of roster){
    const c=G.champs[i];
    if(c.fight===F.id && c.alive) power+=c.hp;
  }
  return power;
}

function finishFight(G,F,winner){
  const loser=other(winner);
  F.phase='over';
  F.winner=winner;
  if(F.resource) G.obj[F.resource].controlled=winner;
  const kills=F.killsA+F.killsB;
  if(F.kind!=='lane' && G.t>=1200 && (winner==='A'?F.killsA-F.killsB:F.killsB-F.killsA)>0){
    G.team[winner].tempoT=G.t+(G.bountySide===winner?51:33);
  }
  if(!G.over) trySteal5(G,F,loser);
  for(const i of F.members){
    const c=G.champs[i];
    if(c.fight!==F.id) continue;
    c.fight=null;
    if(!c.alive) continue;
    c.fightCd=c.side===winner?14:22;
    if(c.hp<(c.side===winner?0.24:0.58)){
      setTask(c,{k:'base'});
      startRecall5(c);
    }
  }
  if(F.kind!=='lane') G.planT=G.t;
  if(kills){
    G.fx.push({t:G.t,x:F.x,y:F.y,n:kills});
    if(G.rec) G.evs.push([G.t,'F',Math.round(F.x),Math.round(F.y),kills]);
  }
  const ace=kills>0 && aliveN(G,loser)===0;
  const winGroup=F[winner].map(i=>G.champs[i]), loseGroup=F[loser].map(i=>G.champs[i]);
  const facecheck=kills>0 && loseGroup.length<=2 && F.resource && F.resource!=='scuttle' && visionEdgeFor(G,winner,F.resource);
  if(facecheck){
    feed(G,winner,'运营失误',G.team[loser].name+' 无视野探河道，被 '+G.team[winner].name+' 抓到。',true,F.id,'macro');
  } else if(kills>0 && G.attrFeedCount<8 && winGroup.length && loseGroup.length){
    const attrKey=F.kind==='lane'?'lane':(F.kind==='team'||F.resource==='baron'||F.resource==='elder')?'tf':'react';
    const avgAttr=(grp,k)=>grp.reduce((s,c)=>s+(c.p?.attrs?.[k]??c.sk),0)/grp.length;
    let attr=null;
    if(avgAttr(winGroup,attrKey)-avgAttr(loseGroup,attrKey)>=6) attr=attrKey;
    else if((F.stress[winner]>0.3 || pressureOf(G.d.ctx)>0.3) && avgAttr(winGroup,'ment')-avgAttr(loseGroup,'ment')>=6) attr='ment';
    if(attr){
      const tag={lane:'对线压制',tf:'团战发挥',react:'极限操作',ment:'稳住心态'}[attr];
      const leader=winGroup.reduce((a,b)=>(b.at?.[attr]||0)>(a.at?.[attr]||0)?b:a);
      feed(G,leader.side,tag,leader.tag+' 凭'+ATTR_CN[attr]+'优势帮助队伍赢下这次交锋。',true,F.id,attr);
    }
  }
  feed(G,winner,F.kind==='team'?'团战过程':'遭遇战过程',
    (ace?'团灭！':'交战结束 · ')+G.team.A.name+' '+F.killsA+' : '+F.killsB+' '+G.team.B.name,ace,F.id);
  if(G.rec) G.evs.push([G.t,'FE',F.id,winner,F.killsA,F.killsB]);
}

function advanceFights(G){
  const start=G.t;
  for(let i=G.fights.length-1;i>=0;i--) if(G.fights[i].phase==='over') G.fights.splice(i,1);
  if(!G.fights.length) return;
  for(let sec=1;sec<=SIM5.DT;sec++){
    G.t=start+sec;
    let active=null, any=null;
    for(const F of G.fights){
      if(F.phase==='over') continue;
      fightTick(G,F);
      if(!any) any=F;
      if(!active && F.phase!=='over') active=F;
    }
    const shown=active||any;
    if(G.rec && shown && sec<SIM5.DT) recFrame5(G,shown.id);
  }
}

function applyKill(G, killer, victim, assists, fightId=null){
  const t = G.t;
  victim.alive = false; victim.hp = 0; victim.d++;
  victim.pw = 0;
  const rt = BRW[victim.lvl-1] * (1 + Math.max(0, t/60-15)*0.018);
  victim.rt = Math.round(rt); victim.respawnAt=t+victim.rt; victim.recall = 0;
  victim.task = TK({k: victim.role==='JUG'?'jungle':'lane', lane: LANE_OF[victim.role]});
  killer.k++; killer.streak++;
  assists.forEach(a=>a.a++);
  const goldEdge=(victim.side==='A'?1:-1)*G.goldEdge;
  const earned=Math.max(0,victim.tg-victim.lastDeathGold-(victim.lastDeathGold===500?1200:750));
  const relief=t>=840 && goldEdge<0?clamp(1+goldEdge/9000,0.20,1):1;
  const bonus=Math.round((victim.bounty+earned*0.07+Math.max(0,goldEdge)*(t<1200?0.020:0.090))*relief);
  const shut=bonus>=90?Math.min(1150,bonus):0;
  // 只有真正的连杀者（3 连杀以上）或高额赏金（400+）才算“终结”
  const ended=shut>0 && (victim.streak>=3 || shut>=400);
  victim.streak = 0;
  victim.lastDeathGold=victim.tg;
  victim.bounty=0;
  const gold = G.firstBlood ? Math.max(100,300-victim.deathStreak*35) : 400;
  victim.deathStreak++;
  killer.deathStreak=0;
  killer.bounty+=70;
  killer.gold += gold+shut; killer.tg += gold+shut;
  if(assists.length){ const share = gold*0.5/assists.length; assists.forEach(a=>{ a.gold += share; a.tg += share; }); }
  // 击杀经验按被击杀者等级给；等级落后者击杀高等级目标有追赶加成（真实规则）
  const xp = (140 + victim.lvl*28)*1.6, catchUp=c=>1+clamp((victim.lvl-c.lvl)*0.05,0,0.25);
  killer.xp += xp*0.6*XP_ROLE[killer.role]*catchUp(killer); assists.forEach(a=>a.xp += xp*0.4/assists.length*XP_ROLE[a.role]*catchUp(a));
  G.team[killer.side].kills++;
  if(G.rec) G.evs.push([t,'K',killer.i,victim.i,assists.map(a=>a.i),victim.rt,fightId]);
  // 战报
  const lk = G.lastKill[killer.i];
  let multi = 1;
  if(lk && t - lk.t <= 10){ multi = lk.n + 1; }
  G.lastKill[killer.i] = {t, n:multi};
  const MULTI = {2:'双杀',3:'三杀',4:'四杀',5:'五杀'};
  if(!G.firstBlood){
    G.firstBlood = killer.side;
    feed(G, killer.side, '一血', `🩸 ${cname(killer)}${assists.length?` 配合 ${assists.map(cname).join('、')}`:''} 击杀 ${cname(victim)}，${G.team[killer.side].name} 拿下一血！`, true,fightId);
  } else if(multi >= 3){
    feed(G, killer.side, MULTI[Math.min(5,multi)], `🔥 ${cname(killer)} 拿下${MULTI[Math.min(5,multi)]}！${multi>=5?'五杀！！全场沸腾！':'收割全场！'}`, true,fightId);
  } else if(multi === 2){
    feed(G, killer.side, '双杀', `${cname(killer)} 连续击杀拿下双杀！`,false,fightId);
  } else if(!assists.length){
    feed(G, killer.side, '单杀', `💥 ${cname(killer)} 单杀 ${cname(victim)}！`, fightId===null && G.t < 1200, fightId);
  } else {
    feed(G, killer.side, ended?'终结':'击杀', `${cname(killer)}${ended?` 终结了 ${cname(victim)}，拿下 ${shut} 赏金`:` 击杀 ${cname(victim)}`}${assists.length?`，助攻：${assists.map(a=>a.tag).join('、')}`:''}。`, fightId===null && ended,fightId);
  }
}

// ---------------- 资源争夺 ----------------
function claimObjectiveBounty(G, side, amount, target){
  if(G.bountySide!==side) return;
  const share=amount/5;
  for(const c of G.rosters[side]){ c.gold+=share; c.tg+=share; }
  feed(G,side,'目标赏金',`${G.team[side].name} 拿下${target}，全队获得额外 ${amount} 金币。`,true);
}

function trySteal5(G,F,loser){
  const key=F.resource;
  if(key!=='baron' && key!=='drag' && key!=='elder') return;
  const ob=G.obj[key];
  if(!ob.up || ob.by!==other(loser) || ob.prog<0.35) return;
  const [x,y]=key==='baron'?MAP5.baron:MAP5.dragon;
  const attempt=G.rosters[loser][1], guard=G.rosters[ob.by][1], t=G.t;
  const inRange=c=>c.alive && !c.recall && c.smiteCd<=t && Math.abs(c.x-x)+Math.abs(c.y-y)<134;
  if(!inRange(attempt)) return;
  const contested=inRange(guard);
  const timing=(ob.prog-0.72)*0.8;
  const base=clamp((contested?0.16:0.34)+(reaction5(attempt)-(contested?reaction5(guard):80))*0.012+timing,0.06,0.67);
  const macro=G.team[loser].macro-G.team[ob.by].macro;
  const extra=(sigmoid(macro/4)-0.5)*0.22;
  const chance=clamp(base+extra,0.06,0.72);
  attempt.smiteCd=t+90;
  if(contested) guard.smiteCd=t+90;
  const roll=G.random();
  if(roll>=chance) return;
  fightAction(G,F,attempt,'steal',null);
  takeObj(G,key,loser,true,attempt,macro>=6 && roll>=base);
}

function objectives(G){
  const t = G.t, o = G.obj;
  const check = (key, pt, need) => {
    const ob = o[key]; if(!ob.up) return;
    const groups={A:[],B:[]}, near={A:false,B:false};
    for(const c of G.champs){
      if(!c.alive || c.recall!==0) continue;
      const dx=c.x-pt[0],dy=c.y-pt[1],distance=dx*dx+dy*dy;
      if(distance<(ob.fightUntil>t && ob.controlled && ob.controlled!==c.side?8100:22500)) near[c.side]=true;
      if(distance<5625 && c.fight==null) groups[c.side].push(c);
    }
    let side = null, grp = null;
    if(groups.A.length && !near.B){ side='A'; grp=groups.A; }
    else if(groups.B.length && !near.A){ side='B'; grp=groups.B; }
    if(!side){ return; }
    if(ob.by && ob.by!==side) ob.prog = 0;
    ob.by = side;
    const rate = grp.reduce((s,c)=>s + Math.exp(SIM5.LV*c.lvl + c.invest/SIM5.IT)*(1+c.combat.sustained*0.10)*(c.role==='JUG'?1.12:1), 0) / need;
    ob.prog += rate*SIM5.DT;
    if(ob.prog >= 1){
      const finisher=grp.find(c=>c.role==='JUG' && c.smiteCd<=t) || grp.reduce((a,b)=>a.pw>=b.pw?a:b);
      const guard=grp.find(c=>c.role==='JUG' && c.smiteCd<=t);
      if(key==='drag'||key==='baron'||key==='elder'){
        const opp=other(side), thief=G.rosters[opp][1];
        if(thief.alive && !thief.recall && thief.smiteCd<=t && Math.abs(thief.x-pt[0])+Math.abs(thief.y-pt[1])<260){
          const macro=G.team[opp].macro-G.team[side].macro;
          const base=guard?0.18:0.36;
          const extra=(sigmoid(macro/4)-0.5)*0.22;
          const chance=clamp(base+extra+(reaction5(thief)-(guard?reaction5(guard):80))*0.01,0.06,0.60);
          thief.smiteCd=t+90;
          if(guard) guard.smiteCd=t+90;
          const roll=G.random();
          if(roll<chance){ takeObj(G,key,opp,true,thief,macro>=6&&roll>=base); return; }
        }
      }
      if(finisher.role==='JUG' && finisher.smiteCd<=t) finisher.smiteCd=t+90;
      takeObj(G,key,side,false,finisher);
    }
  };
  check('drag', MAP5.dragon, 27 + t/60*1.9);
  check('elder', MAP5.dragon, 40);
  check('grubs', MAP5.baron, 16);
  check('herald', MAP5.baron, 26);
  check('baron', MAP5.baron, 34 + Math.max(0,(t-1200)/60)*1.2);
}
function takeObj(G,key,side,steal,finisher,macroSteal=false){
  const t = G.t, o = G.obj[key], tm = G.team[side];
  const opposing=G.team[other(side)];
  const visionEdge=visionEdgeFor(G,side,key);
  delete tm.setup[key]; delete opposing.setup[key];
  o.up = false; o.prog = 0; o.by = null;
  const nm = tm.name;
  const target={drag:'小龙',elder:'远古龙',baron:'大龙',herald:'峡谷先锋',grubs:'虚空巢虫'}[key];
  if(macroSteal) feed(G,side,'运营失误',opposing.name+' 开打'+target+'时失去控制，'+nm+'抢下资源。',true,null,'macro');
  else if(!steal && visionEdge) feed(G,side,'提前布控',nm+'提前布控视野，拿下'+target+'。',true,null,'macro');
  const jg=finisher||G.rosters[side][1];
  if(finisher) creditMonsterCs(finisher,OBJECTIVE_CS[key]);
  if(key==='drag'){
    const dk = DRAKES.find(x=>x[0]===o.type) || DRAKES[0];
    tm.drakes.push(o.type);
    G.drakeSeen = (G.drakeSeen||[]).concat(o.type);
    const total = G.team.A.drakes.length + G.team.B.drakes.length;
    if(total===1 && !o.mapType) o.mapType = pickOne(DRAKES.filter(x=>x[0]!==o.type), G.random)[0];
    if(total>=2) o.type = o.mapType; else o.type = null;
    if(tm.drakes.length >= 4){
      tm.soul = o.mapType || dk[0];
      o.next = null; G.obj.elder.next = t + 360;
      feed(G, side, '龙魂', `🐉 ${nm} 拿下第四条小龙，获得${(DRAKES.find(x=>x[0]===tm.soul)||dk)[1].replace('亚龙','')}龙魂！`, true);
    } else {
      o.next = t + 300;
      feed(G, side, steal?'抢龙':'小龙', steal ? `😱 ${jg?cname(jg):nm} 惩戒抢下${dk[1]}！` : `${nm} 拿下${dk[1]}（第 ${tm.drakes.length} 条）。`, steal || tm.drakes.length>=3);
    }
  } else if(key==='elder'){
    tm.elderT = t + 150; o.next = t + 360;
    feed(G, side, steal?'抢远古龙':'远古龙', steal ? `😱 ${jg?cname(jg):nm} 神级惩戒抢下远古巨龙！` : `🐲 ${nm} 拿下远古巨龙，获得斩杀之力！`, true);
  } else if(key==='baron'){
    tm.baronT = t + 180; tm.barons++; o.next = t + 360;
    G.champs.filter(c=>c.side===side && c.alive).forEach(c=>{ c.gold += 300; c.tg += 300; });
    feed(G, side, steal?'抢大龙':'大龙', steal ? `😱 ${jg?cname(jg):nm} 惩戒抢下大龙！局势瞬间逆转！` : `👾 ${nm} 拿下纳什男爵，带着大龙 Buff 准备推进！`, true);
  } else if(key==='grubs'){
    tm.grubs += 3; o.up = false;
    o.next=null;
    G.champs.filter(c=>c.side===side && c.alive).forEach(c=>{ c.gold += 25; c.tg += 25; });
    feed(G, side, '巢虫', `${nm} 拿下 3 只虚空巢虫，推塔能力提升。`);
  } else if(key==='herald'){
    tm.heraldT = t + 240; o.next = null;
    feed(G, side, '峡谷先锋', `${nm} 拿下峡谷先锋，准备撞塔。`);
  }
  // 史诗野怪经验：在场存活队员平分（按位置系数微调）
  const objXp={drag:160, elder:260, baron:520, herald:180, grubs:60}[key]||0;
  if(objXp) G.champs.filter(c=>c.side===side && c.alive).forEach(c=>{ c.xp += objXp*XP_ROLE[c.role]; });
  if(key!=='grubs') claimObjectiveBounty(G,side,
    {drag:740, elder:880, baron:980, herald:500}[key],{drag:'小龙',elder:'远古龙',baron:'男爵',herald:'峡谷先锋'}[key]);
  if(G.rec) G.evs.push([t,'O',key,side,key==='drag'?(tm.drakes[tm.drakes.length-1]||''):'', steal?1:0]);
  // 资源到手后回到常规决策
  G.champs.filter(c=>c.side===side && c.task.k==='obj' && c.task.o===key).forEach(c=>{ c.task = TK({k: c.role==='JUG'?'jungle':'lane', lane: LANE_OF[c.role]}); });
  G.planT = t;
}

// ---------------- 兵线与防御塔 ----------------
function towerDamageable(G, tw){
  if(!tw.alive) return false;
  if(tw.tier<=4){
    if(tw.tier===1) return true;
    return !G.towers.some(x=>x.side===tw.side && x.lane===tw.lane && x.tier===tw.tier-1 && x.alive);
  }
  if(tw.tier===5) return G.towers.some(x=>x.side===tw.side && x.tier===4 && !x.alive);
  return !G.towers.some(x=>x.side===tw.side && x.tier===5 && x.alive);
}
function refreshTowers(G){
  // 缓存：每条路第一座存活建筑、各建筑是否可被攻击
  const first = {blue:{}, red:{}};
  for(const tw of G.towers){ if(tw.alive && tw.lane){ const f = first[tw.side][tw.lane]; if(!f || tw.tier < f.tier) first[tw.side][tw.lane] = tw; } }
  G.first = first;
  const inhibDown = {blue:false, red:false}, ntAlive = {blue:0, red:0};
  for(const tw of G.towers){ if(tw.tier===4 && !tw.alive) inhibDown[tw.side] = true; if(tw.tier===5 && tw.alive) ntAlive[tw.side]++; }
  G.inhibDown = inhibDown;
  G.supLane = {blue:{}, red:{}};
  for(const tw of G.towers) if(tw.tier===4 && !tw.alive) G.supLane[tw.side][tw.lane] = true;
  for(const tw of G.towers){
    tw.dmgable = tw.alive && (tw.lane ? first[tw.side][tw.lane]===tw : tw.tier===5 ? inhibDown[tw.side] : ntAlive[tw.side]===0);
  }
  G.towerDirty = false;
}
function towerDamageable(G, tw){ if(G.towerDirty || !G.first) refreshTowers(G); return tw.dmgable; }
function lanesAndTowers(G){
  const t = G.t, DT = SIM5.DT;
  if(G.towerDirty || !G.first) refreshTowers(G);
  const norm = TOWER_NORM[t/DT];
  const champs = G.champs;
  const alive=G.aliveN||(G.aliveN={blue:0,red:0});
  alive.blue=alive.red=0;
  for(const c of champs) if(c.alive) alive[c.blue?'blue':'red']++;
  for(let li=0; li<3; li++){
    const lane = LANES3[li];
    const fp = lanePt(lane, G.front[lane]);
    const fx = fp[0], fy = fp[1];
    let pB = 0, pR = 0;
    for(let i=0;i<10;i++){
      const c = champs[i];
      if(!c.pw) continue;
      if(Math.abs(c.x-fx) > 130 || Math.abs(c.y-fy) > 130) continue;
      const power=t<1380 ? c.pw*Math.exp((skLane(c)-c.sk)/SIM5.SK) : c.pw;
      if(c.blue) pB += power; else pR += power;
    }
    const supB = G.supLane.red[lane] ? 1.6 : 0, supR = G.supLane.blue[lane] ? 1.6 : 0;
    const fb = pB/norm + 0.6 + supB, fr = pR/norm + 0.6 + supR;
    let v = (0.008+clamp((t-900)/82000,0,0.013)) * DT * (fb - fr) / (fb + fr);
    if(t>=1140 && ((pB>0&&pR===0)||(pR>0&&pB===0))) v *= 1.68;
    if(pB===0 && pR===0 && !supB && !supR) v += (0.0012*(G.aliveN.blue - G.aliveN.red)/5 + (0.5 - G.front[lane]) * 0.0004 + randn(G.random)*0.002) * DT;
    const rT = G.first.red[lane], bT = G.first.blue[lane];
    const maxS = rT ? rT.s - 0.012 : 0.93, minS = bT ? bT.s + 0.012 : 0.07;
    let nf = G.front[lane] + v;
    nf = nf < minS ? minS : nf > maxS ? maxS : nf;
    G.front[lane] = nf;
    for(let k=0;k<2;k++){
      const tw = k===0 ? rT : bT, pw = k===0 ? pB : pR, atkColor = k===0 ? 'blue' : 'red';
      if(!tw || !tw.dmgable) continue;
      if(atkColor==='blue' ? nf < tw.s - 0.02 : nf > tw.s + 0.02) continue;
      const atkSide = G.team.A.color===atkColor ? 'A' : 'B';
      const tm = G.team[atkSide];
      let dmg = (0.0006 + Math.min(1, t/1800)*0.0022 + (pw/norm) * SIM5.TD * (1 + tm.grubs*0.04)) * DT;
      if(tm.baronT > t) dmg *= 2.35;
      dmg *= stompPush(G, atkSide);
      if(tm.heraldT > t && tw.tier<=2 && pw>0 && G.random()<0.10*DT){ dmg += 0.60; tm.heraldT = 0; feed(G, atkSide, '先锋撞塔', `${tm.name} 放出峡谷先锋撞向${laneCN(lane)}防御塔！`); }
      const defPw=k===0?pR:pB;
      if(t<900){ const dom=defPw<=0?1:clamp((pw/defPw-1.36)/0.34,0,1); dmg *= tw.tier===1?clamp((t-240)/950,0.02,0.016+dom*1.06):0.09; }
      else if(t<1200) dmg *= tw.tier===1?1.90:0.46;
      if(t>=1140 && tw.tier>=2 && defPw===0) dmg *= 2.25;
      if(tw.tier>=2 && pB>0 && pR>0) dmg *= 0.64;
      if(t>1440) dmg *= 1+Math.min(2.4,(t-1440)/450);
      tw.hp -= dmg;
      if(tw.tier===1 && t < 840 && tw.plates > 0 && tw.hp <= tw.plates*0.2 - 0.2 + 0.0001){
        tw.plates--;
        const atk = champs.filter(c=>c.side===atkSide && c.alive && Math.abs(c.x-tw.x)+Math.abs(c.y-tw.y)<200);
        atk.forEach(c=>{ const g = 132/Math.max(1,atk.length); c.gold += g; c.tg += g; });
      }
      if(pB>0 && pR>0){
        const hit=0.0018*DT;
        for(const c of champs) if(c.side===atkSide && c.alive && c.fight==null && Math.abs(c.x-tw.x)+Math.abs(c.y-tw.y)<140)
          c.hp=Math.max(0.05,c.hp-hit);
      }
      if(tw.hp <= 0) destroyTower(G, tw, atkSide);
    }
  }
  if(!G.inhibDown.blue && !G.inhibDown.red) return;
  for(const tw of G.baseTowers){
    if(!tw.dmgable) continue;
    const atkSide = (tw.side==='blue') === (G.team.A.color==='red') ? 'A' : 'B';
    let p = 0;
    for(const c of champs){ if(c.side===atkSide && c.pw && Math.abs(c.x-tw.x)+Math.abs(c.y-tw.y)<160) p += c.pw; }
    if(!p) continue;
    // 守方在场时，攻方必须先打赢团战才能磨掉门牙/水晶；守方人数不少于攻方时只剩超级兵在蹭血。
    // 偷家只在守方真的不在家（或人数被打少）时才成立。
    let na = 0, nd = 0, dp = 0;
    for(const c of champs){
      if(!c.alive || c.recall>0) continue;
      const dd = Math.abs(c.x-tw.x)+Math.abs(c.y-tw.y);
      if(c.side===atkSide){ if(c.pw && dd<160) na++; }
      else if(dd<230){ nd++; dp += c.pw||0; }
    }
    // 攻方在磨门牙/水晶而守方就在旁边：必然爆发高地团战，打完再说
    if(nd && na && na>=nd){
      const atk=[], def=[];
      for(const c of champs){
        if(!fightReady(c)) continue;
        const dd = Math.abs(c.x-tw.x)+Math.abs(c.y-tw.y);
        if(c.side===atkSide ? dd<160 : dd<230) (c.side===atkSide?atk:def).push(c);
      }
      if(atk.length && def.length){
        const A = atkSide==='A' ? atk : def, B = atkSide==='A' ? def : atk;
        startFight(G, A, B, A.length>=2 && B.length>=2 && A.length+B.length>=6 ? 'team' : 'skirm', tw.x, tw.y, null);
        continue;
      }
    }
    // 硬推：守方人还在时，攻方只有明显更强（战力 1.5 倍以上）才磨得动，而且门牙塔会持续点人
    const ratio = p/(p+dp);
    let dmg = p/norm * 0.006 * DT * (!nd ? 1 : nd<na ? Math.max((na-nd)/na, ratio) : ratio>0.6 ? (ratio-0.6)*2.5 : 0.02);
    if(nd && tw.tier===5){
      let tgt=null;
      for(const c of champs){
        if(c.side!==atkSide || !c.alive || c.recall>0 || Math.abs(c.x-tw.x)+Math.abs(c.y-tw.y)>150) continue;
        if(!tgt || c.hp<tgt.hp) tgt=c;
      }
      if(tgt){ tgt.hp=Math.max(0.03, tgt.hp-0.004*DT*(1+nd*0.1)); }
    }
    if(G.team[atkSide].baronT > t) dmg *= 2.0;
    if(nd<na) dmg *= stompPush(G, atkSide);
    if(alive[tw.side]<=2 && t>=1140) dmg *= 2.25;
    if(t>1440) dmg *= 1+Math.min(2.5,(t-1440)/400);
    dmg = Math.min(dmg, 0.17);   // 门牙塔/水晶至少要磨 6 个回合（约 18 秒），给守方回城/复活的时间
    // 家被拆、守方不在场：立即重新部署（回城守家），不等下一次运营决策
    if(!nd && dmg>0 && G.planT>t+SIM5.DT) G.planT = t;
    tw.hp -= dmg;
    if(tw.hp <= 0) destroyTower(G, tw, atkSide);
    if(G.over) return;
  }
}
// 碾压局：经济大幅领先（装备代差）的一方拆塔明显更快，优势局能在 25 分钟前结束
function stompPush(G, side){
  const lead=(side==='A'?1:-1)*G.goldEdge;
  return G.t>=900 && lead>2500 ? 1+clamp((lead-2500)/4500,0,1)*STOMP_PUSH : 1;
}
const STOMP_PUSH=1.8;
const laneCN = l => ({top:'上路',mid:'中路',bot:'下路'}[l]||'');
const TIER_CN = {1:'一塔',2:'二塔',3:'高地塔',4:'召唤水晶',5:'门牙塔',6:'主水晶'};
function destroyTower(G, tw, side){
  const t = G.t, tm = G.team[side];
  tw.alive = false; tw.hp = 0; G.towerDirty = true;
  if(G.rec) G.evs.push([t,'T',tw.id,side]);
  if(tw.tier===6){ endGame5(G, side); return; }
  if(tw.tier===4){ tw.resp = t + 300; feed(G, side, '破水晶', `💎 ${tm.name} 攻破${laneCN(tw.lane)}召唤水晶，超级兵即将出动！`, true); return; }
  if(tw.tier<=3) claimObjectiveBounty(G,side,tw.tier===1?360:620,TIER_CN[tw.tier]);
  tm.towers++;
  const near = G.champs.filter(c=>c.side===side && c.alive && hyp(c.x-tw.x,c.y-tw.y)<220);
  G.champs.filter(c=>c.side===side).forEach(c=>{ const g = 50 + (near.includes(c) ? 200/Math.max(1,near.length) : 0); c.gold += g; c.tg += g; });
  if(!G.firstTower){ G.firstTower = side; if(t>=900) G.rosters[side].forEach(c=>{ c.gold+=62; c.tg+=62; }); feed(G, side, '一塔', `🏰 ${tm.name} 推掉${laneCN(tw.lane)}一塔，拿下首座防御塔！`, true); }
  else if(tw.tier===5) feed(G, side, '门牙塔', `${tm.name} 推掉门牙塔，主水晶岌岌可危！`, true);
  else feed(G, side, '推塔', `${tm.name} 推掉${laneCN(tw.lane)}${TIER_CN[tw.tier]}。`, tw.tier===3);
}
function endGame5(G, side){
  if(G.over) return;
  G.over = true; G.winner = side;
  for(const F of G.fights) if(F.phase!=='over'){
    const a=remainingFightPower(G,F,F.A),b=remainingFightPower(G,F,F.B);
    finishFight(G,F,a===b?side:a>b?'A':'B');
  }
  feed(G, side, '推平水晶', `🏆 ${G.team[side].name} 攻破主水晶，赢下本局比赛！`, true);
}

// ---------------- 录像 ----------------
function recFrame5(G,fight=null){
  // Keep the existing 3s track indexed by t/3; store only the two intervening samples.
  if(fight!==null){
    let hp='';
    for(const c of G.champs) hp+=enc1(c.alive?Math.max(1,c.hp*63):0);
    G.fightFrames.push(enc2(G.t)+enc2(fight)+hp);
    return;
  }
  let s = '';
  for(const c of G.champs){ s += enc1(c.x/1000*63) + enc1(c.y/1000*63) + enc1(c.alive ? Math.max(1, c.hp*63) : 0); }
  G.frames.push(s);
}
function recStats5(G){
  let s = '';
  for(const c of G.champs){ s += enc2(c.cs) + enc2(c.tg/10) + enc1(c.lvl) + enc2(Math.max(0,c.gold)/10); }
  G.stats.push(s);
}

// ---------------- 结算（兼容旧 playGame 结构） ----------------
function game5Result(G){
  if(G.result) return G.result;
  const d = G.d, ev = G.ev;
  const winA = G.winner==='A';
  const lane14=G.lane14||snapshotLane14(G);
  const rows = side => G.rosters[side].map(c=>({
    pid:c.pid, tag:c.tag, r:c.role, c:c.c, k:c.k, d:c.d, a:c.a, cs:Math.round(c.cs), gold:Math.round(c.tg), dmg:Math.round(c.dmg||0), lvl:c.lvl, items:c.items.slice(), ...lane14.rows[c.i]
  }));
  const sa = rows('A'), sb = rows('B');
  const kA = sa.reduce((s,x)=>s+x.k,0), kB = sb.reduce((s,x)=>s+x.k,0);
  const gA = sa.reduce((s,x)=>s+x.gold,0), gB = sb.reduce((s,x)=>s+x.gold,0);
  const winStats = winA ? sa : sb;
  const winTotalK = Math.max(1, winA ? kA : kB);
  const mvpRow = winStats.slice().sort((x,y)=>{
    const sx = x.k*2.4 + x.a*1.2 - x.d*1.6 + ((x.k+x.a)/winTotalK)*4 + x.gold/4000 + G.random()*0.5;
    const sy = y.k*2.4 + y.a*1.2 - y.d*1.6 + ((y.k+y.a)/winTotalK)*4 + y.gold/4000 + G.random()*0.5;
    return sy - sx;
  })[0];
  const game = {
    w: G.winner, dur: Math.max(15, Math.round(G.t/60)), durSec: G.t, kA, kB,
    turA: G.team.A.towers, turB: G.team.B.towers,
    dragA: G.team.A.drakes.length, dragB: G.team.B.drakes.length, baronA: G.team.A.barons, baronB: G.team.B.barons,
    goldDiff: Math.round((gA-gB)/100)/10,
    cs10:G.cs10, gold15:G.gold15, comeback:G.gold15!==null && (winA?G.gold15<=-2000:G.gold15>=2000),
    mvp: mvpRow ? mvpRow.pid : null, mvpTag: mvpRow ? mvpRow.tag : '',
    pA: ev.pA, sa, sb, lane14:lane14.summary, events: G.key.slice(0, 40),
    bans: {A:d.bans.A.slice(), B:d.bans.B.slice()}, picks: {A:{...d.picks.A}, B:{...d.picks.B}},
    blue: d.blue, first: d.first, styleA: ev.a.comp.style, styleB: ev.b.comp.style
  };
  if(G.rec) game.rec = recordOf(G);
  game.impacts = G.over ? applyGameImpact(game, d.A, d.B, G.random) : [];
  if(G.over) G.result=game;
  return game;
}
function recordOf(G){
  return {
    v: SIM_VER, dur: G.t, blue: G.d.blue,
    champs: G.champs.map(c=>({side:c.side, role:c.role, tag:c.tag, c:c.c, pid:c.pid})),
    teams: {A:G.d.A, B:G.d.B},
    f: G.frames, st: G.stats, ev: G.evs, fightFrames:G.fightFrames.join(''),
    feed: G.feed.filter(x=>x.fight==null || x.hl || x.attr || x.tag!=='团战过程' && x.tag!=='遭遇战过程').map(x=>{
      const line=[x.sec,x.side||'',x.tag,x.text,x.hl?1:0];
      if(x.fight!=null || x.attr) line.push(x.attr||null);
      if(x.fight!=null) line.push(x.fight);
      return line;
    }), gs: G.gs
  };
}
function playGame(d, opts){
  const G = createGame5(d, opts);
  G.quiet = !G.rec;
  while(!G.over) step5(G);
  return game5Result(G);
}

// ================= 回放存档：最多 200 条，最近 10 局 + 最多 10 局永久收藏 =================
const REPLAY_MAX_RECENT = 10, REPLAY_MAX_KEPT = 10, REPLAY_MAX_ENTRIES = 200;
let replaySequence = 0;
function replayStore(){ if(!S.replays) S.replays = []; return S.replays; }
function pushReplay(entry){
  const list = replayStore();
  if(!entry.id){
    const prefix='r'+Date.now().toString(36)+'-';
    do{ entry.id=prefix+(++replaySequence).toString(36); }while(list.some(r=>r.id===entry.id));
  }
  list.unshift(entry);
  pushReplayTrim();
  return entry.id;
}
function findReplay(id){ return (S.replays||[]).find(r=>r.id===id) || null; }
function toggleKeepReplay(id){
  const r = findReplay(id); if(!r) return {ok:false, msg:'回放不存在'};
  if(r.kept){ r.kept = false; pushReplayTrim(); return {ok:true, msg:'已取消永久保留'}; }
  if(!r.rec && !r.solo) return {ok:false, msg:'这局只剩比分数据，无法收藏'};
  const kept = (S.replays||[]).filter(x=>x.kept).length;
  if(kept >= REPLAY_MAX_KEPT) return {ok:false, msg:`永久保留已达上限 ${REPLAY_MAX_KEPT} 局，请先取消一局`};
  r.kept = true; return {ok:true, msg:'已永久保留这局回放'};
}
function pushReplayTrim(){
  const list = S.replays || [];
  let recent = 0;
  for(const r of list){
    if(r.kept || (!r.rec && !r.solo)) continue;
    if(++recent <= REPLAY_MAX_RECENT) continue;
    r.rec = null; r.solo = null; r.trimmed = true;
  }
  for(let i=list.length-1; i>=0 && list.length>REPLAY_MAX_ENTRIES; i--){
    const r = list[i];
    if(!r.kept && !r.rec && !r.solo) list.splice(i,1);
  }
}
