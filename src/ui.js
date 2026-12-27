// ================= 界面 =================
const UI = { view:'home', modal:null, match:null, matchSuspended:false, evSel:null, mk:{region:'ALL',role:'ALL',q:'',sort:'rating',fa:false,hideLock:true}, offTab:'patch', trainPid:null, toast:null, hasSave:false, savePreview:null, slots:{}, lobbyTab:'saves', lobbySetTab:'game', authBusy:false, entry:'gate', authTab:'login', pickMode:false, pickTeam:false, moreNav:false, verifyEmail:null, resendCd:0, setTab:'replays', db:{region:null, team:null}, newMode:'modern' };
function bgmBtnHtml(){
  const muted = typeof BGM!=='undefined' && BGM.isMuted();
  const trackNm = typeof BGM!=='undefined' ? BGM.currentLabel() : '';
  const tip = muted ? '背景音乐：已关闭（点击开启）' : `背景音乐：已开启${trackNm?' · '+trackNm:''}（点击静音）`;
  return `<button type="button" class="bgm-mini-btn ${muted?'is-muted':'is-on'}" data-a="toggleBgm" data-tip="${esc(tip)}" aria-label="背景音乐开关">${muted?'🔇':'♪'}</button>`;
}
let _resendTimer = null;
function startResendCd(sec){
  if(_resendTimer){ clearInterval(_resendTimer); _resendTimer=null; }
  UI.resendCd = sec;
  _resendTimer = setInterval(()=>{
    if(UI.resendCd > 0){
      UI.resendCd--;
      const btn = document.getElementById('btn-resend-otp');
      if(btn){ btn.textContent = UI.resendCd>0 ? `重新发送 (${UI.resendCd}s)` : '重新发送验证码'; btn.disabled = UI.resendCd>0 || UI.authBusy; }
    } else { clearInterval(_resendTimer); _resendTimer=null; }
  }, 1000);
}
const SAVE_KEY='lolm_save_v1';
const $app = () => document.getElementById('app');
const esc = s => String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function save(){
  if(!S) return;
  try{
    S._sync = makeSyncStamp();
    const txt = JSON.stringify(S);
    setSlotSummary(SaveSlots.active, makeSaveSummary(S));
    StorageBridge.writeSaveText(txt, SaveSlots.active);
    CloudSync.schedulePush(S);
  }catch(e){ console.warn(e); }
}
// 载入某个存档位进入游戏（不传则用当前存档位）
async function load(slot){
  const n = SaveSlots.valid(slot) || SaveSlots.active;
  try{
    const txt = await StorageBridge.readSaveText(n);
    if(txt){ SaveSlots.active = n; S = migrateSave(JSON.parse(txt)); setSlotSummary(n, makeSaveSummary(S)); return true; }
  }catch(e){ console.warn(e); }
  return false;
}
// 存档页卡片用的摘要：每个存档位一份，null 表示空位
function setSlotSummary(n, sum){
  n = SaveSlots.valid(n); if(!n) return;
  UI.slots[n] = sum || null;
  if(n===SaveSlots.active){ UI.hasSave = !!sum; UI.savePreview = sum || null; }
}
async function refreshSlots(){
  for(const n of SaveSlots.list()){
    let sum = null;
    try{ const raw = await StorageBridge.readSaveText(n); if(raw) sum = makeSaveSummary(migrateSave(JSON.parse(raw))); }catch(e){ console.warn('slot '+n+' unreadable', e); sum = {broken:true}; }
    setSlotSummary(n, sum);
  }
}
// 回到存档页：当前进度已自动保存，清掉内存里的对局状态
function backToLobby(){
  if(S) save();
  S = null;
  Object.assign(UI, {view:'home', modal:null, match:null, replay:null, evSel:null, db:{region:null, team:null}, entry:'lobby', pickTeam:false, lobbyTab:'saves'});
}
function toast(t){ UI.toast=t; render(); setTimeout(()=>{ if(UI.toast===t){UI.toast=null; render();} },3000); }
const teamTag = (k,cls='') => { const t=T(k); if(!t) return '—'; const click=!UI.match; return `<span class="tt ${cls} ${k===S.user?'me':''}${click?' tt-click':''}" title="${esc(t.name)}${click?' · 点击查看战队资料卡':''}"${click?` data-a="teamCard" data-k="${esc(k)}"`:''}><b>${esc(t.short)}</b><i>${t.region}</i></span>`; };
const champName = c => c? (CH[c]?CH[c].cn:c) : '';
const ovrBadge = v => `<b class="ovr ${Math.round(v)>=90?'s':v>=80?'a':v>=72?'b':'c'}">${Math.round(v)}</b>`;
// 稀有度：按当前能力（取整后）实时划分，SSR 90+ 红、SR 82–89 金、R 82 以下蓝
const RARITY = [[90,'ssr','SSR'],[82,'sr','SR'],[-Infinity,'r','R']];
const rarityOf = v => { const r = Math.round(Number(v)||0); const x = RARITY.find(([t])=>r>=t); return {k:x[1], n:x[2]}; };
// 传奇选手单独一档（动态金色边框），不参与 SSR/SR/R 划分
const rarityOfP = p => p && p.legend ? {k:'legend', n:'传奇'} : rarityOf(p && p.rating);
const rarityTag = p => { const r = rarityOfP(p); return `<small class="rar rar-${r.k}" title="${r.k==='legend'?'传奇选手：只有你能签约':`稀有度 ${r.n}（按当前能力）`}">${r.n}</small>`; };

// 后台尝试拉取最新 Data Dragon 版本号（失败/离线静默沿用内置 16.2.1）
(function refreshDDragon(){
  try{
    fetch('https://ddragon.leagueoflegends.com/api/versions.json')
      .then(r=>r.ok?r.json():null)
      .then(v=>{ if(Array.isArray(v)&&v[0]){ window.DDRAGON_VER=v[0]; if(UI.match) render(); } })
      .catch(()=>{});
  }catch(e){}
})();

// LoL 风格位置 SVG 图标
const ROLE_SVG = {
  ALL:`<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2 15 9l7 3-7 3-3 7-3-7-7-3 7-3z"/></svg>`,
  TOP:`<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M4 4h12l-3 3H7v6l-3 3V4z"/><path fill="currentColor" opacity=".35" d="M20 20H8l3-3h6v-6l3-3v12z"/></svg>`,
  JUG:`<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 3c2 4 3 7 1 11 2-2 4-4 6-6-1 5-3 9-7 13-4-4-6-8-7-13 2 2 4 4 6 6-2-4-1-7 1-11z"/></svg>`,
  MID:`<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M18.5 3.5 20.5 5.5 5.5 20.5 3.5 18.5z"/><path fill="currentColor" opacity=".32" d="M4 4h7L4 11V4zm16 16h-7l7-7v7z"/></svg>`,
  ADC:`<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" opacity=".35" d="M4 4h12l-3 3H7v6l-3 3V4z"/><path fill="currentColor" d="M20 20H8l3-3h6v-6l3-3v12z"/></svg>`,
  SUP:`<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 4 15 9h5l-4 4 1.5 5L12 15.5 6.5 18 8 13 4 9h5z"/></svg>`
};

// 统一矢量 SVG 图标库（全站提示 / 对局资源 / 化学反应 / 赛事状态，替代生硬 emoji）
window.ICONS = {
  gold:     `<path fill="currentColor" d="M12 3C7.58 3 4 4.79 4 7v10c0 2.21 3.58 4 8 4s8-1.79 8-4V7c0-2.21-3.58-4-8-4zm0 2c3.31 0 6 1.12 6 2s-2.69 2-6 2-6-1.12-6-2 2.69-2 6-2zm0 14c-3.31 0-6-1.12-6-2v-2.2c1.46.97 3.63 1.5 6 1.5s4.54-.53 6-1.5V17c0 .88-2.69 2-6 2zm0-5c-3.31 0-6-1.12-6-2V9.8c1.46.97 3.63 1.5 6 1.5s4.54-.53 6-1.5V12c0 .88-2.69 2-6 2z"/>`,
  tower:    `<path fill="currentColor" d="M5 3h3v3h2V3h4v3h2V3h3v6l-2 2v8h2v2H5v-2h2v-8L5 9V3zm5 16h4v-5h-4v5z"/>`,
  dragon:   `<path fill="currentColor" d="M21 5c-2.6.5-4.7 1.8-6.2 3.7L12 6l-2.8 2.7C7.7 6.8 5.6 5.5 3 5c.6 3.2 2.3 5.7 5 7.2L6.5 19l5.5-2.8L17.5 19 16 12.2c2.7-1.5 4.4-4 5-7.2z"/>`,
  baron:    `<path fill="currentColor" d="M4 17l-2-9 5 4 5-7 5 7 5-4-2 9H4zm2 2h12v2H6v-2z"/>`,
  grub:     `<path fill="currentColor" d="M12 3a4 4 0 0 1 4 4v1.5l3 1.5-1 2-2-.8v1.8l2.5 1.3-1 2L15 15.2A4 4 0 0 1 9 15.2l-2.5 1.1-1-2L8 13v-1.8l-2 .8-1-2 3-1.5V7a4 4 0 0 1 4-4z"/>`,
  sword:    `<path fill="currentColor" d="M19.5 3.5L20.5 4.5 13 12l2.5 2.5-1.5 1.5-2.5-2.5-3.2 3.2 1.2 1.2-1.5 1.5-2.2-2.2-1.8 1.8-1-1 1.8-1.8-2.2-2.2 1.5-1.5 1.2 1.2 3.2-3.2L7 8l1.5-1.5L11 9l7.5-7.5z"/>`,
  shield:   `<path fill="currentColor" d="M12 2L4 5v6c0 5.2 3.4 9.9 8 11 4.6-1.1 8-5.8 8-11V5l-8-3z"/>`,
  chem:     `<path fill="currentColor" d="M9.5 6A3.5 3.5 0 1 0 9.5 13a3.4 3.4 0 0 0 2.02-.67l1.82 1.82A3.4 3.4 0 0 0 12.5 16.5a3.5 3.5 0 1 0 3.5-3.5 3.4 3.4 0 0 0-1.45.32l-1.88-1.88A3.46 3.46 0 0 0 13 9.5a3.5 3.5 0 0 0-.32-1.45l2.3-2.3A2.5 2.5 0 1 0 13.7 4.4l-2.25 2.25A3.46 3.46 0 0 0 9.5 6zm0 2a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zm6.5 7a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3z"/>`,
  crown:    `<path fill="currentColor" d="M3 18h18v2H3v-2zm0-2L5 7l4.5 4L12 5l2.5 6L19 7l2 9H3z"/>`,
  flame:    `<path fill="currentColor" d="M13.5 2.5c.4 2.8-1.6 4.7-1.6 6.8 0 1.2.8 2.1 1.9 2.1 1.5 0 2.4-1.5 2.5-3.3 2.1 1.7 3.2 4.1 3.2 6.6A7.5 7.5 0 0 1 12 22a7.5 7.5 0 0 1-7.5-7.5c0-4.4 3.5-7.4 9-12z"/>`,
  bolt:     `<path fill="currentColor" d="M13 2L4 14h6l-1 8 9-12h-6l1-8z"/>`,
  lock:     `<path fill="currentColor" d="M17 9h-1V7a4 4 0 0 0-8 0v2H7a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2zm-7-2a2 2 0 0 1 4 0v2h-4V7z"/>`,
  globe:    `<path fill="currentColor" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm6.9 9h-3.1a15 15 0 0 0-1.2-5 8 8 0 0 1 4.3 5zM12 4.1c1 1.3 1.8 3.6 2 6.9h-4c.2-3.3 1-5.6 2-6.9zM9.4 6A15 15 0 0 0 8.2 11H5.1a8 8 0 0 1 4.3-5zM5.1 13h3.1a15 15 0 0 0 1.2 5 8 8 0 0 1-4.3-5zm6.9 6.9c-1-1.3-1.8-3.6-2-6.9h4c-.2 3.3-1 5.6-2 6.9zm2.6-1.9a15 15 0 0 0 1.2-5h3.1a8 8 0 0 1-4.3 5z"/>`,
  transfer: `<path fill="currentColor" d="M7 7h10l-3-3 1.4-1.4L20.8 8l-5.4 5.4L14 12l3-3H7V7zm10 10H7l3 3-1.4 1.4L3.2 16l5.4-5.4L10 12l-3 3h10v2z"/>`,
  trophy:   `<path fill="currentColor" d="M18 4V2H6v2H2v4c0 2.5 1.8 4.6 4.2 5 .6 1.5 1.9 2.7 3.8 3v3H7v2h10v-2h-3v-3c1.9-.3 3.2-1.5 3.8-3 2.4-.4 4.2-2.5 4.2-5V4h-4zM4 8V6h2v4.8C4.8 10.4 4 9.3 4 8zm16 0c0 1.3-.8 2.4-2 2.8V6h2v2z"/>`,
  target:   `<path fill="currentColor" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 18a8 8 0 1 1 0-16 8 8 0 0 1 0 16zm0-13a5 5 0 1 0 0 10 5 5 0 0 0 0-10zm0 8a3 3 0 1 1 0-6 3 3 0 0 1 0 6z"/>`,
  patch:    `<path fill="currentColor" d="M19.4 7.3l-2.7-2.7-1.8 1.8L12 3.5 9.5 6l2.9 2.9-7.9 7.9 2.7 2.7 7.9-7.9L18 14.5l2.5-2.5-2.9-2.9 1.8-1.8z"/>`,
  news:     `<path fill="currentColor" d="M4 4h14v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4zm2 2v12h10V6H6zm2 2h6v2H8V8zm0 4h6v2H8v-2zm0 4h4v2H8v-2zm12-9h2v11a2 2 0 0 1-2 2v-13z"/>`,
  cloud:    `<path fill="currentColor" d="M19.3 10.1A7 7 0 0 0 6 8.2 5 5 0 0 0 6 18h13a4 4 0 0 0 .3-7.9z"/>`,
  update:   `<path fill="currentColor" d="M12 3v10l4-4 1.4 1.4L12 15.8 6.6 10.4 8 9l4 4V3h0zM5 18h14v2H5v-2z"/>`,
  warn:     `<path fill="currentColor" d="M12 3L2 20h20L12 3zm-1 6h2v5h-2V9zm0 7h2v2h-2v-2z"/>`,
  check:    `<path fill="currentColor" d="M9.5 16.6L4.8 12l1.4-1.4 3.3 3.2 8.3-8.3 1.4 1.4-9.7 9.7z"/>`,
  ban:      `<path fill="currentColor" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 2a8 8 0 0 1 6.3 3.1L7.1 18.3A8 8 0 0 1 12 4zm0 16a8 8 0 0 1-6.3-3.1L16.9 5.7A8 8 0 0 1 12 20z"/>`,
  pick:     `<path fill="currentColor" d="M12 2l3.2 6.8L22 12l-6.8 3.2L12 22l-3.2-6.8L2 12l6.8-3.2L12 2z"/>`,
  chain:    `<path fill="currentColor" d="M10.6 13.4a3.5 3.5 0 0 1 0-5l2.5-2.5a3.5 3.5 0 0 1 5 5l-1.4 1.4-1.4-1.4 1.4-1.4a1.5 1.5 0 0 0-2.1-2.1L12 10a1.5 1.5 0 0 0 0 2.1l-1.4 1.3zm2.8-2.8a3.5 3.5 0 0 1 0 5l-2.5 2.5a3.5 3.5 0 0 1-5-5l1.4-1.4 1.4 1.4-1.4 1.4a1.5 1.5 0 0 0 2.1 2.1L12 14a1.5 1.5 0 0 0 0-2.1l1.4-1.3z"/>`,
  play:     `<path fill="currentColor" d="M8 5v14l11-7z"/>`,
  pause:    `<path fill="currentColor" d="M6 5h4v14H6V5zm8 0h4v14h-4V5z"/>`,
  skip:     `<path fill="currentColor" d="M4 5l9 7-9 7V5zm10 0l7 5.5V5h2v14h-2v-5.5L14 19V5z"/>`,
  tab:      `<path fill="currentColor" d="M3 4h18v16H3V4zm2 4v10h14V8H5zm2 2h4v2H7v-2zm6 0h4v2h-4v-2zm-6 4h4v2H7v-2zm6 0h4v2h-4v-2z"/>`,
  up:       `<path fill="currentColor" d="M12 4l7 7h-4v9H9v-9H5l7-7z"/>`,
  down:     `<path fill="currentColor" d="M12 20l-7-7h4V4h6v9h4l-7 7z"/>`,
  user:     `<path fill="currentColor" d="M12 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8zm0 10c4.4 0 8 2 8 4.5V20H4v-1.5C4 16 7.6 14 12 14z"/>`,
  refresh:  `<path fill="currentColor" d="M17.7 6.3A8 8 0 1 0 19.9 13h-2.1a6 6 0 1 1-1.5-5.3L13 11h7V4l-2.3 2.3z"/>`,
  clock:    `<path fill="currentColor" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 11H8v-2h3V6h2v7z"/>`,
};
window.ico = (name, cls='') => ICONS[name] ? `<svg class="ico ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>` : '';

// LoL 原版风格独立过场动画层（直接挂载在 body，严格 1 秒后强制销毁，绝不因重绘卡住）
let _splashTimer = null;
function clearBpSplash(){
  if(_splashTimer){ clearTimeout(_splashTimer); _splashTimer = null; }
  if(typeof document !== 'undefined' && document.getElementById){
    const old = document.getElementById('bp-splash-layer');
    if(old && old.remove) old.remove();
  }
}
function triggerBpSplash(kind, phIdx){
  if(typeof document === 'undefined' || !document.body || !document.createElement) return;
  clearBpSplash();
  const isBan = kind === 'ban';
  const roundLbl = phIdx <= 1 ? '第一轮' : '第二轮';
  const el = document.createElement('div');
  el.id = 'bp-splash-layer';
  el.className = `bp-splash ${isBan ? 'ban' : 'pick'}`;
  el.innerHTML = `<div class="bps-slash"></div><div class="bps-beam"></div><div class="bps-core">
    <span class="bps-sub">${roundLbl} · ${isBan ? 'BAN PHASE' : 'PICK PHASE'}</span>
    <b>${ico(isBan ? 'ban' : 'pick', 'lg')} ${isBan ? '进入禁用阶段' : '进入英雄选择'}</b>
  </div>`;
  document.body.appendChild(el);
  _splashTimer = setTimeout(clearBpSplash, 1020);
}
// Ban / Pick 锁定瞬时打击感闪光（0.45 秒自动销毁）
function triggerLockFlash(kind, champKey){
  if(typeof document === 'undefined' || !document.body || !document.createElement) return;
  const old = document.getElementById('bp-lock-fx');
  if(old && old.remove) old.remove();
  const el = document.createElement('div');
  el.id = 'bp-lock-fx';
  el.className = `bp-lock-fx ${kind === 'ban' ? 'ban' : 'pick'}`;
  const cn = champName(champKey);
  el.innerHTML = `<div class="blf-ring"></div><div class="blf-tag">${ico(kind==='ban'?'ban':'pick')} ${kind==='ban'?'已禁用':'已锁定'} · ${esc(cn)}</div>`;
  document.body.appendChild(el);
  setTimeout(()=>{ if(el && el.remove) el.remove(); }, 460);
}

// 英雄头像（Riot Data Dragon CDN + 离线/失败无缝降级为海克斯首字徽章）
function champAvatar(c, cls=''){
  if(!c || !CH[c]) return `<div class="c-ava empty ${cls}"><span>?</span></div>`;
  const ch = CH[c];
  const hue = hash(c) % 360;
  const mono = ch.cn.slice(0,2);
  return `<div class="c-ava ${cls}" style="--h:${hue}">
    <img src="${champIconUrl(c)}" alt="${esc(ch.cn)}" loading="lazy" decoding="async" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'">
    <span class="c-fb" style="display:none">${esc(mono)}</span>
  </div>`;
}

// ---------- 选手头像 ----------
// 照片只来自玩家自己导入的照片包，存在本机 IndexedDB，不随游戏发布、不进存档和云同步。
// 照片包格式：{type:'rift-photo-pack', ver:1, imgs:{图片名:dataURL}, map:{'选手id小写|国籍|位置':图片名}}
const PhotoPack = (()=>{
  const DB = 'em_photo_db', STORE = 'pack', KEY = 'current';
  const MAX_BYTES = 40*1024*1024;
  const IMG_RE = /^data:image\/(?:webp|png|jpeg);base64,[A-Za-z0-9+\/]+=*$/;
  let pack = null;
  const open = () => new Promise((res, rej)=>{
    if(!window.indexedDB) return rej(new Error('此设备不支持本地照片存储'));
    const q = indexedDB.open(DB, 1);
    q.onupgradeneeded = () => q.result.createObjectStore(STORE);
    q.onsuccess = () => res(q.result);
    q.onerror = () => rej(q.error);
  });
  async function run(mode, fn){
    const db = await open();
    try{
      return await new Promise((res, rej)=>{
        const tx = db.transaction(STORE, mode), q = fn(tx.objectStore(STORE));
        tx.oncomplete = () => res(q.result);
        tx.onerror = tx.onabort = () => rej(tx.error);
      });
    } finally { db.close(); }
  }
  function parse(raw){
    if(!raw || raw.type!=='rift-photo-pack' || raw.ver!==1 || !raw.imgs || !raw.map) throw new Error('这不是选手照片包');
    const imgs = new Map(Object.entries(raw.imgs).filter(([,d])=>typeof d==='string' && IMG_RE.test(d)));
    const map = new Map(Object.entries(raw.map).filter(([,k])=>imgs.has(k)));
    if(!map.size) throw new Error('照片包里没有可用的照片');
    return { imgs, map };
  }
  return {
    count: () => pack ? pack.imgs.size : 0,
    find: p => pack ? pack.imgs.get(pack.map.get(`${String(playerTag(p)).toLowerCase()}|${p.nat}|${p.role}`)) || null : null,
    async load(){ try{ const raw = await run('readonly', s=>s.get(KEY)); if(raw) pack = parse(raw); }catch(e){ pack = null; } return !!pack; },
    async importFile(file){
      if(file.size > MAX_BYTES) throw new Error('照片包太大');
      let raw; try{ raw = JSON.parse(await file.text()); }catch(e){ throw new Error('这不是选手照片包'); }
      const next = parse(raw);
      await run('readwrite', s=>s.put({ type:raw.type, ver:1, imgs:Object.fromEntries(next.imgs), map:Object.fromEntries(next.map) }, KEY));
      pack = next;
    },
    async clear(){ await run('readwrite', s=>s.delete(KEY)); pack = null; }
  };
})();
// 同名不同人：国籍和位置都对得上才用照片；虚构新秀不用
const playerPhoto = p => p && !p.rookie ? PhotoPack.find(p) : null;
// 没有照片时显示战队色底 + 名字首字
function playerAvatar(p, cls=''){
  const tag = p ? String(playerTag(p)) : '?';
  const ph = playerPhoto(p);
  const hue = hash((p && p.team) || 'free') % 360;
  const mono = ([...tag].find(ch=>/[\p{L}\p{N}]/u.test(ch)) || '?').toUpperCase();
  return `<span class="p-ava ${cls}${p&&p.team?'':' fa'}${ph?' has-ph':''}" style="--h:${hue}">${ph
    ? `<img src="${ph}" alt="${esc(tag)}" decoding="async">`
    : `<i aria-hidden="true">${esc(mono)}</i>`}</span>`;
}
function photoPackHtml(){
  const n = PhotoPack.count();
  return `<h3>选手照片包</h3>
  <p class="muted">${n?`已导入 ${n} 张照片。`:'还没有导入照片，选手显示名字首字。'}照片只保存在这台设备上，不会上传或同步，换设备要重新导入。</p>
  <div class="btns"><label class="btn ghost">${n?'更换照片包':'导入照片包'}<input type="file" id="photo-pack" accept=".json,application/json" hidden></label>${n?'<button class="btn ghost" data-a="photoClear">移除照片</button>':''}</div>`;
}

// BP 倒计时器：归零时自动采用已预选或教练推荐首选项，不再停在 00 秒
let _bpTimer = null;
function autoLockOnTimeout(M, boundDraft, boundStep){
  if(!M || M.phase!=='draft' || !M.draft || M.clockAi) return;
  if(boundDraft && (M.draft!==boundDraft || boundDraft.step!==boundStep)) return;
  const d = M.draft, cur = draftSide(d);
  if(!cur || cur.side !== M.me) return;
  const un = unavailable(d);
  let pickC = null, pickR = null, allowOff = false;
  if(M.sel && CH[M.sel] && !un.has(M.sel)){
    if(cur.kind === 'ban'){ pickC = M.sel; }
    else {
      const chk = canPickChamp(d, M.me, M.sel);
      if(chk.ok){
        pickC = M.sel; allowOff = chk.offrole;
        pickR = M.roleSel && chk.openRoles.includes(M.roleSel) ? M.roleSel : bestRoleFor(d, M.me, M.sel, allowOff);
      }
    }
  }
  if(!pickC){
    const sug = coachSuggest(d, M.me);
    if(sug && sug.length){
      pickC = sug[0].c; pickR = sug[0].role || null;
      allowOff = cur.kind==='pick' ? canPickChamp(d, M.me, pickC).offrole : false;
    } else {
      const ai = aiChoose(d);
      pickC = ai.c; pickR = ai.role || null; allowOff = !!ai.offrole;
    }
  }
  if(pickC && draftAct(d, pickC, pickR, allowOff)){
    M.sel = null; M.roleSel = null; M.swapFrom = null;
    triggerLockFlash(cur.kind, pickC);
    toast(`倒计时结束，已自动${cur.kind==='ban'?'禁用':'选择'}推荐英雄「${champName(pickC)}」`);
    queueAI();
    render();
  }
}
// 玩家每手 BP 时限（设置 › 对局）：30 / 60 / 90 秒，设备本地存储；缺失或无效旧值用 30；
// 存储不可用时仍保留本次会话的选择。每次轮到玩家禁用/选人时读取，AI 回合不受影响。
const BP_TURN_KEY = 'em_bp_turn_sec', BP_TURN_OPTS = [30, 60, 90], BP_TURN_DEFAULT = 30;
let _bpTurnSession = null;
function bpTurnSeconds(){
  if(BP_TURN_OPTS.includes(_bpTurnSession)) return _bpTurnSession;
  let v = null;
  try{ const raw = localStorage.getItem(BP_TURN_KEY); v = raw==null ? null : Number(raw); }catch(e){ v = null; }
  return BP_TURN_OPTS.includes(v) ? v : BP_TURN_DEFAULT;
}
function setBpTurnSeconds(v){
  v = Number(v);
  if(!BP_TURN_OPTS.includes(v)) return false;
  _bpTurnSession = v;
  try{ localStorage.setItem(BP_TURN_KEY, String(v)); return true; }catch(e){ return false; }
}
// 对手 BP 难度（设置 › 对局）：简单 / 普通 / 困难，设备本地存储；缺失或无效值用「普通」。
// 只影响玩家亲自 BP 时对手每手约 5 秒的思考；超时自动锁定、快速 / 自动 BP、AI 之间的模拟赛不受影响。
const AI_BP_LEVEL_KEY = 'em_ai_bp_level', AI_BP_LEVEL_DEFAULT = 'normal';
const AI_BP_LEVEL_OPTS = [['easy','简单'],['normal','普通'],['hard','困难']];
let _aiBpLevelSession = null;
const isAiBpLevel = v => AI_BP_LEVEL_OPTS.some(([k])=>k===v);
function aiBpLevel(){
  if(isAiBpLevel(_aiBpLevelSession)) return _aiBpLevelSession;
  let v = null;
  try{ v = localStorage.getItem(AI_BP_LEVEL_KEY); }catch(e){ v = null; }
  return isAiBpLevel(v) ? v : AI_BP_LEVEL_DEFAULT;
}
function setAiBpLevel(v){
  if(!isAiBpLevel(v)) return false;
  _aiBpLevelSession = v;
  try{ localStorage.setItem(AI_BP_LEVEL_KEY, v); return true; }catch(e){ return false; }
}
const aiBpLevelName = (v=aiBpLevel()) => (AI_BP_LEVEL_OPTS.find(([k])=>k===v)||AI_BP_LEVEL_OPTS[1])[1];
// 顶部时钟：玩家回合按设置时限（默认 30 秒，归零自动锁定）；对手回合显示 AI 思考倒计时（归零不做任何玩家操作）
// 绑定 match + draft + step：换步、换局、退出后旧时钟自行失效
function resetBpClock(sec, ai){
  if(_bpTimer){ clearInterval(_bpTimer); _bpTimer = null; }
  const M = UI.match;
  if(!M || M.phase!=='draft' || !M.draft) return;
  const d = M.draft, step = d.step;
  const total = typeof sec==='number' ? Math.max(0, sec) : bpTurnSeconds();
  M.clock = total; M.clockMax = total || 1; M.clockAi = !!ai;
  if(total <= 0) return;
  const h = setInterval(()=>{
    if(UI.match!==M || M.phase!=='draft' || M.draft!==d || d.step!==step){ clearInterval(h); if(_bpTimer===h) _bpTimer=null; return; }
    if(M.clock > 0){
      M.clock--;
      const num = typeof document!=='undefined' && document.getElementById ? document.getElementById('bp-clock-num') : null;
      const bar = typeof document!=='undefined' && document.getElementById ? document.getElementById('bp-clock-fill') : null;
      if(num){ num.textContent = String(M.clock).padStart(2,'0'); num.classList.toggle('urgent', !ai && M.clock<=5); }
      if(bar){ bar.style.width = (M.clock/M.clockMax*100)+'%'; }
      if(M.clock === 0){
        clearInterval(h); if(_bpTimer===h) _bpTimer = null;
        if(!ai) autoLockOnTimeout(M, d, step);
      }
    }
  }, 1000);
  _bpTimer = h;
}
// 对手 BP 思考：每次禁用 / 选择各约 AI_DRAFT_WAIT_MS（引擎未提供时兜底 5000ms），到点用深思考选择锁定
const AI_DRAFT_WAIT_FALLBACK_MS = 5000;
function aiDraftWaitMs(){
  return (typeof AI_DRAFT_WAIT_MS==='number' && isFinite(AI_DRAFT_WAIT_MS) && AI_DRAFT_WAIT_MS>=0) ? AI_DRAFT_WAIT_MS : AI_DRAFT_WAIT_FALLBACK_MS;
}
let _aiDraftTimer = null, _aiDraftKey = null;
function cancelAiDraft(){
  if(_aiDraftTimer) clearTimeout(_aiDraftTimer);
  _aiDraftTimer = null; _aiDraftKey = null;
}
function stopBpClock(){ if(_bpTimer){ clearInterval(_bpTimer); _bpTimer=null; } cancelAiDraft(); clearBpSplash(); }

function cloudPillHtml(){
  const st = CloudSync.status;
  if(st==='reauth') return `<button class="cloud-pill guest" data-a="openAccount">${ico('cloud')} <b>重新登录</b><small>进度已存本地</small></button>`;
  if(CloudSync.isLoggedIn()){
    const label = CloudSync.conflict ? '待处理存档差异' : st==='offline' ? '离线(已存本地)' : '云端已同步';
    return `<button class="cloud-pill ${st}" data-a="openAccount" title="${esc(CloudSync.auth.user.email)} · ${label}">${ico('cloud')} <b>${esc(CloudSync.auth.user.email.split('@')[0])}</b><small data-cloud-status aria-live="polite">${label}</small></button>`;
  }
  return `<button class="cloud-pill guest" data-a="openAccount" title="登录账号以开启多平台进度云同步">${ico('user')} <b>游客模式</b><small>云同步</small></button>`;
}
function notifyCloudStatus(label){
  const status = document.querySelector('[data-cloud-status]');
  if(status && status.textContent!==label) status.textContent = label;
}
function updateBannerHtml(){
  const u = typeof AppUpdater !== 'undefined' && AppUpdater.available;
  if(!u || UI.hideUpdateBanner) return '';
  return `<div class="upd-banner">
    <span>${ico('update')} 发现云端新版本 <b>v${esc(u.version)}</b>${u.notes ? ` · ${esc(u.notes)}` : ''}</span>
    <div class="upd-acts">
      <button class="btn sm" data-a="runAppUpdate" ${AppUpdater.busy?'disabled':''}>${esc(AppUpdater.actionLabel())}</button>
      <button class="btn sm ghost" data-a="dismissUpdate">稍后提醒</button>
    </div>
  </div>`;
}

function openExportModal(text, n){
  let year = '';
  try{ year = JSON.parse(text).year || ''; }catch(e){}
  UI.exp = {text, file:`lol-manager-slot${n}${year?'-'+year:''}.json`};
  UI.modal=()=>`<h3>导出存档 ${n}</h3><p>复制下面的文本保存到本地文件（.json），以后可在空存档位用“导入存档”恢复。</p><textarea id="expt" readonly style="width:100%;height:200px">${esc(UI.exp.text)}</textarea><div class="btns"><button class="btn" data-a="copyExp">复制</button><button class="btn ghost" data-a="dlExp">下载文件</button><button class="btn ghost" data-a="closeModal">关闭</button></div>`;
  render();
}
function openConflictModal(){
  if(!CloudSync.conflict) return;
  const { localSummary: L, cloudSummary: C } = CloudSync.conflict;
  const slotNo = CloudSync.conflict.slot || 1;
  UI.modal = () => `<h3>☁️ 存档 ${slotNo} 检测到多端进度差异</h3>
    <p class="muted">账号 <b>${esc(CloudSync.auth&&CloudSync.auth.user?CloudSync.auth.user.email:'')}</b> 存档 ${slotNo} 的本地存档与云端存档不一致，请选择要保留的一份（不会自动误覆盖）：</p>
    <div class="conflict-grid">
      <div class="cf-card">
        <div class="cf-hd">💻 当前设备本地存档</div>
        <div>战队：<b>${esc(L.team)}</b> · <b>${L.year}</b> 赛季</div>
        <div>进度：${esc(L.event||'进行中')}</div>
        <div><small>设备：${esc(L.device||'当前设备')}</small></div>
        <div><small>时间：${esc(fmtTime(L.updatedAt))}</small></div>
        <button class="btn" data-a="resolveConflict" data-c="local">使用本地并覆盖云端</button>
      </div>
      <div class="cf-card cloud">
        <div class="cf-hd">☁️ 云端最新存档</div>
        <div>战队：<b>${esc(C.team)}</b> · <b>${C.year}</b> 赛季</div>
        <div>进度：${esc(C.event||'进行中')}</div>
        <div><small>设备：${esc(C.device||'其他设备')}</small></div>
        <div><small>时间：${esc(fmtTime(C.updatedAt))}</small></div>
        <button class="btn big" data-a="resolveConflict" data-c="cloud">加载云端存档</button>
      </div>
    </div>`;
  render();
}

// 后台重绘（云同步状态、toast 等）时保住正在输入的表单焦点与光标，避免输入被打断
function focusKey(el){
  if(!el || el===document.body || !el.closest || !el.closest('#app')) return null;
  for(const a of ['o','f','d']) if(el.dataset && el.dataset[a]!=null) return `[data-${a}="${el.dataset[a]}"]`;
  return el.id ? '#'+CSS.escape(el.id) : null;
}
function render(){
  const ae=document.activeElement, fk=focusKey(ae);
  let sel=null; if(fk){ try{ sel=[ae.selectionStart, ae.selectionEnd]; }catch(x){} }
  const modalScroll = (document.querySelector('.modal')||{}).scrollTop||0;
  renderApp();
  const md=document.querySelector('.modal'); if(md && modalScroll) md.scrollTop=modalScroll;
  if(fk){ const el=document.querySelector(fk); if(el && el!==document.activeElement){ el.focus({preventScroll:true}); if(sel && sel[0]!=null){ try{ el.setSelectionRange(sel[0],sel[1]); }catch(x){} } } }
  if(typeof Celebrate!=='undefined') Celebrate.check();
  if(typeof BGM!=='undefined') BGM.sync();
  if(typeof HexTip!=='undefined') HexTip.hide();
}
function matchResumeBarHtml(){
  const M = UI.match;
  if(!M || !UI.matchSuspended) return '';
  const m = M.item.m;
  const gNo = M.phase==='result' ? M.games.length : M.games.length + 1;
  const stText = M.phase==='solo_pick' ? '1v1 选边赛准备中' : (M.phase==='solo_watch'&&M.solo) ? '1v1 已完赛 · 待进首局 BP' : M.phase==='choose' ? `第 ${gNo} 局赛前准备` : `第 ${gNo} 局已结束 · 待进入下局`;
  return `<div class="match-resume-bar">
    <div class="mrb-info"><b>⚔ 比赛暂离中</b><span>${esc(m.label)} · BO${m.bo} · ${teamTag(m.a)} <b>${M.wa}:${M.wb}</b> ${teamTag(m.b)} · <small>${esc(stText)}</small></span></div>
    <button class="btn sm mrb-go" data-a="resumeMatch">返回比赛 ▶</button>
  </div>`;
}
function mobileBottomNavHtml(){
  const moreViews = ['db','meta','news','settings'];
  const inMore = moreViews.includes(UI.view);
  const moreMap = {db:'资料库',meta:'版本',news:'资讯',settings:'设置'};
  const items = [
    ['home','🏠','主页'],
    ['roster','👥','阵容'],
    ['events','🏆','赛事'],
    ['market','💼','转会']
  ];
  return `${UI.moreNav ? `<div class="m-more-mask" data-a="closeMoreNav"></div>
    <div class="m-more-sheet">
      <div class="m-more-hd"><span>更多功能</span><button type="button" class="btn sm ghost" data-a="closeMoreNav">✕</button></div>
      <div class="m-more-grid">
        <a data-a="view" data-v="db" class="${UI.view==='db'?'on':''}"><span>📚</span><b>资料库</b></a>
        <a data-a="view" data-v="meta" class="${UI.view==='meta'?'on':''}"><span>⚖</span><b>版本</b></a>
        <a data-a="view" data-v="news" class="${UI.view==='news'?'on':''}"><span>📰</span><b>资讯</b></a>
        <a data-a="view" data-v="settings" class="${UI.view==='settings'?'on':''}"><span>⚙</span><b>设置</b></a>
      </div>
    </div>` : ''}
  <nav class="m-bnav" aria-label="手机主导航">
    ${items.map(([k,ic,nm])=>`<a data-a="view" data-v="${k}" class="${UI.view===k?'on':''}"><i>${ic}</i><span>${nm}</span></a>`).join('')}
    <a data-a="toggleMoreNav" class="${inMore||UI.moreNav?'on':''}"><i>⋯</i><span>${inMore?moreMap[UI.view]:'更多'}</span></a>
  </nav>`;
}
function renderApp(){
  if(!S){ stopBpClock(); Watch.stop(); $app().innerHTML = startScreen() + (UI.modal?`<div class="mask" data-a="closeModal"></div><div class="modal">${UI.modal()}</div>`:'') + toastHtml(); return; }
  if(UI.replay){ $app().innerHTML = replayScreen() + toastHtml(); Watch.afterRender(); return; }
  if(UI.match && !UI.matchSuspended){ $app().innerHTML = matchScreen() + refreshAskHtml() + toastHtml(); Watch.afterRender(); return; }
  UI.refreshAsk = false;
  stopBpClock(); Watch.stop();
  if(!UI.modal && typeof classicPendingRookies==='function' && classicPendingRookies().length) UI.modal=rookieChoiceModal;
  const me=T(S.user);
  const ev=curEvent();
  const chem = teamChemistry(S.user);
  const budCls = (typeof inFinancialCrisis==='function' && inFinancialCrisis()) ? 'r' : (typeof inFinancialWarning==='function' && inFinancialWarning()) ? 'fin-wtxt' : '';
  $app().innerHTML = `
  <header class="top">
    <div class="brand-row"><div class="brand">峡谷经理人</div><div class="top-right-mob">${refreshBtnHtml('mob')}${bgmBtnHtml()}</div></div>
    <div class="hinfo"><div><small>战队</small>${teamTag(S.user)}</div><div><small>赛季</small><b>${S.year}</b></div><div class="hi-ev"><small>当前</small><b>${esc((eventInfo(ev)||{}).name||'')}</b></div><div><small>默契</small><b class="chem-top ${chem.cls}">${ico('chem')} ${chem.score}</b></div><div><small>预算</small><b class="${budCls}">${fmtMoney(me.budget)}</b></div>${cloudPillHtml()}${refreshBtnHtml()}<span class="top-bgm-desk">${bgmBtnHtml()}</span></div>
  </header>
  ${matchResumeBarHtml()}
  ${updateBannerHtml()}
  <nav class="tabs">${[['home','主页'],['roster','阵容'],['market','转会'],['events','赛事'],['db','资料库'],['meta','版本'],['news','资讯'],['settings','设置']].map(([k,n])=>`<a data-a="view" data-v="${k}" class="${UI.view===k?'on':''}">${n}</a>`).join('')}</nav>
  <main>${(VIEWS[UI.view]||VIEWS.home)()}</main>
  ${mobileBottomNavHtml()}
  ${UI.modal?`<div class="mask" data-a="closeModal"></div><div class="modal">${UI.modal()}</div>`:''}
  ${toastHtml()}`;
}
const refreshBtnHtml = (cls='') => `<button class="refresh-btn ${cls}" data-a="refreshApp" title="保存进度并重新载入页面（画面卡住时用）">${ico('refresh')}<span>刷新</span></button>`;
const refreshAskHtml = () => UI.refreshAsk ? `<div class="mask" data-a="refreshCancel"></div><div class="modal"><h3>刷新页面？</h3><p>存档会先保存，但<b>进行到一半的这场系列赛不会保存</b>，刷新后会回到本场开赛前，需要重新打。</p><div class="btns"><button class="btn" data-a="refreshConfirm">确定刷新</button><button class="btn ghost" data-a="refreshCancel">取消</button></div></div>` : '';
const toastHtml = () => UI.toast?`<div class="toast">${esc(UI.toast)}</div>`:'';

// ---------- 第 1 屏：登录 / 游客独立门户；第 2 屏：继续存档 / 选择战队 ----------
function startScreen(){
  if(UI.entry === 'gate'){
    const isReg = UI.authTab === 'register';
    const logged = CloudSync.isLoggedIn();
    return `<div class="gate-wrap">
      <div class="gate-card">
        <div class="gate-brand">
          <span class="gate-eyebrow">2026 SEASON · ${esc(detectPlatformLabel())}</span>
          <h1>峡谷经理人</h1>
          <p class="gate-sub">英雄联盟职业电竞经理</p>
        </div>
        ${logged ? `
          <div class="gate-logged">
            <div class="gate-user-line">☁️ 已登录账号：<b>${esc(CloudSync.auth.user.email)}</b></div>
            <p class="gate-tip">${esc(CloudSync.statusText)}</p>
            <div class="gate-btns">
              <button class="gate-primary" data-a="enterLobby">进入游戏 ▶</button>
              <button class="gate-secondary" data-a="cloudSignOut">切换账号</button>
            </div>
          </div>`
        : UI.verifyEmail ? `
          <div class="gate-otp">
            <div class="otp-badge">📧 邮箱验证</div>
            <p class="gate-hint" style="margin-bottom:12px">验证码已发送至 <b>${esc(UI.verifyEmail)}</b><br>请直接在下方输入邮件中的数字验证码（无需跳转网页）</p>
            <div class="gate-form">
              <input id="auth-otp" class="otp-input" type="text" inputmode="numeric" maxlength="8" autocomplete="one-time-code" placeholder="输入邮箱验证码">
              <button class="gate-primary" data-a="cloudVerifyOtp" ${UI.authBusy?'disabled':''}>${UI.authBusy?'验证中…':'验证并登录 ▶'}</button>
            </div>
            <div class="otp-actions">
              <button id="btn-resend-otp" class="gate-secondary" data-a="cloudResendOtp" ${UI.authBusy||UI.resendCd>0?'disabled':''}>${UI.resendCd>0?`重新发送 (${UI.resendCd}s)`:'重新发送验证码'}</button>
              <button class="gate-secondary" data-a="cancelOtp">← 返回修改邮箱</button>
            </div>
          </div>`
        : `
          <div class="gate-tabs">
            <button class="${!isReg?'on':''}" data-a="authTab" data-t="login">账号登录</button>
            <button class="${isReg?'on':''}" data-a="authTab" data-t="register">注册新账号</button>
          </div>
          <div class="gate-form">
            <input id="auth-email" type="email" autocomplete="username" placeholder="输入邮箱地址">
            <input id="auth-pass" type="password" autocomplete="${isReg?'new-password':'current-password'}" placeholder="${isReg?'设置密码（至少 6 位）':'输入密码'}">
            ${isReg?`<input id="auth-pass2" type="password" autocomplete="new-password" placeholder="再次输入密码以确认">`:''}
            <button class="gate-primary" data-a="${isReg?'cloudSignUp':'cloudSignIn'}" ${UI.authBusy?'disabled':''}>${UI.authBusy?'请稍候…':(isReg?'发送邮箱验证码并注册':'登录并同步云端进度')}</button>
            <p class="gate-hint">${isReg?'注册后可在 Windows、Mac 与手机端自动互通存档。':'同一账号在任意设备登录，进度自动无缝衔接。'}</p>
          </div>
          <div class="gate-div"><span>或</span></div>
          <button class="gate-guest" data-a="enterGuest">以游客模式游玩（仅存本地） ▶</button>
          <p class="gate-foot">游客模式可完全离线游玩，进入游戏后随时可登录账号绑定进度。</p>`}
      </div>
    </div>`;
  }

  // 第 2 屏：存档页（三个存档位 / 设置）→ 选择赛区与战队开新档
  const classicMode = UI.newMode==='classic';
  const lg = startLeague(), startTeams = startLeagueTeams();
  const ovr = t => { const best={}; t.players.forEach(p=>{ if(!best[p.role]||best[p.role]<p.rating) best[p.role]=p.rating; }); return ROLES.reduce((s,r)=>s+(best[r]||45),0)/5; };
  const lobbyTab = (UI.pickMode || UI.pickTeam) ? 'saves' : (UI.lobbyTab==='settings' ? 'settings' : 'saves');

  return `<div class="start">
    <div class="start-top">
      <div>
        <h1>峡谷经理人</h1>
        <p class="sub">${CloudSync.isLoggedIn()?`☁️ 账号：${esc(CloudSync.auth.user.email)}`:'👤 游客模式（本地存档）'} · ${esc(detectPlatformLabel())}</p>
      </div>
      <div class="btns" style="margin:0">
        ${bgmBtnHtml()}
        <button class="btn ghost sm" data-a="backToGate">← 返回登录页</button>
      </div>
    </div>
    ${(UI.pickMode || UI.pickTeam) ? '' : `<nav class="off-tabs lobby-tabs" data-testid="lobby-tabs"><a data-a="lobbyTab" data-t="saves" class="${lobbyTab==='saves'?'on':''}">存档</a><a data-a="lobbyTab" data-t="settings" class="${lobbyTab==='settings'?'on':''}">设置</a></nav>`}
    ${UI.pickMode && !UI.pickTeam ? `
      <div class="pick-hd">
        <h3>存档 ${SaveSlots.active} · 第一步：选择游戏模式</h3>
        <button class="btn sm ghost" data-a="cancelNewMode">← 返回存档列表</button>
      </div>
      ${UI.slots[SaveSlots.active]?`<p class="note slot-warn">选好模式和战队后会覆盖存档 ${SaveSlots.active} 原来的进度。</p>`:''}
      <div class="mode-select-grid">
        <div class="mode-card modern" data-a="chooseGameMode" data-m="modern">
          <div class="mc-badge">2026 现代赛制</div>
          <h2>普通模式</h2>
          <p class="mc-desc">从 2026 赛季起航，执掌六大赛区现役豪门或自建战队，体验完整三赛段与四大国际赛事。</p>
          <ul class="mc-list">
            <li>✦ 三赛段联赛 + 全球先锋赛 / MSI / 电竞世界杯 / 全球总决赛</li>
            <li>✦ 全员无畏征召全局 BP 与现役 172 名英雄完整池</li>
            <li>✦ 专属传奇自由人池（Uzi / Clearlove7）可供签约</li>
          </ul>
          <div class="mc-cta"><span>选择普通模式，进入选队 ▶</span></div>
        </div>
        <div class="mode-card classic" data-a="chooseGameMode" data-m="classic">
          <div class="mc-badge">2013 编年史起</div>
          <h2>经典模式</h2>
          <p class="mc-desc">穿越回 S3 远古电竞年代，亲历十余年英雄联盟赛制变迁、豪门兴衰与历代传奇新秀登场。</p>
          <ul class="mc-list">
            <li>✦ 从 2013 年春季赛起步，逐年按真实历史解锁赛制与国际赛</li>
            <li>✦ 历代明星新人按真实出道年份涌现，英雄按历史发布年解锁</li>
            <li>✦ 真实转会潮与升降级机制，亲手改写 LPL 与世界赛史诗</li>
          </ul>
          <div class="mc-cta"><span>选择经典模式，进入选队 ▶</span></div>
        </div>
      </div>`
    : UI.pickTeam ? `
      <div class="pick-hd">
        <h3>存档 ${SaveSlots.active} · 第二步：选择执掌的 ${lg} 战队 <span class="slot-mode ${classicMode?'classic':''}">${classicMode?'经典模式 · 2013':'普通模式 · 2026'}</span></h3>
        <div class="btns" style="margin:0"><button class="btn sm ghost" data-a="backToMode">‹ 重选模式</button><button class="btn sm ghost" data-a="cancelNewTeam">← 返回存档列表</button></div>
      </div>
      ${UI.slots[SaveSlots.active]?`<p class="note slot-warn">选好战队后会覆盖存档 ${SaveSlots.active} 原来的进度。</p>`:''}
      ${classicMode?'':`<nav class="off-tabs" data-testid="league-tabs" aria-label="选择赛区">${PLAYABLE_LEAGUES.map(r=>`<a data-a="pickLeague" data-r="${r}" class="${r===lg?'on':''}">${r}</a>`).join('')}</nav>
      ${lg==='LEC'?'<p class="note">执教 LEC 战队：逐场打 LEC Versus、春季赛、夏季赛和国际赛，首发外援不限。LPL 等其他赛区由后台算出名次。</p>':''}`}
      <div class="tgrid">${startTeams.map(t=>`<div class="tcard" data-a="newgame" data-k="${t.short}">
        <div class="tn">${esc(t.short)}</div><div class="tf">${esc(t.cn||t.name)}</div>
        <div class="tov">${Math.round(ovr(t))}<small>战力</small></div>
        <div class="tbud">转会预算 <b>${fmtMoney(Math.round(teamStartBudget(lg, t.tier||3)*(classicMode?CLASSIC_MONEY[2013]:1)))}</b></div>
        <div class="tp">${t.players.filter(p=>!p.sub).map(p=>esc(p.id)).join(' · ')}</div></div>`).join('')}
        <div class="tcard tcustom" data-a="customTeamOpen">
          <div class="tn">＋ 自建战队</div><div class="tf">自定义队名，从 0 名选手开始</div>
          <div class="tbud">转会预算 <b>${fmtMoney(CUSTOM_TEAM_BUDGET)}</b></div>
          <div class="tp">接替一个 ${lg} 席位，原队选手全部进入自由市场</div></div></div>
      ${classicMode?`<p class="note">经典模式：从 S3 赛季开始，每年按真实历史调整 LPL 队伍数、赛制与国际赛事（2015 起 MSI，2024 起 EWC，2025 起先锋赛），真实新人按出道年份登场，2025 年起改为随机新秀。2013 名单与能力值为估算，部分空缺位置由虚构选手补齐。</p>`:''}
      <p class="note">选手名单整理自公开资料，部分队伍/能力值为估算，详见“赛制说明”。本游戏为粉丝向原创作品。</p>`
    : lobbyTab==='settings' ? lobbySettingsHtml() : saveSlotsHtml()}
  </div>`;
}

// 存档页：三个存档位卡片
function saveSlotsHtml(){
  const logged = CloudSync.isLoggedIn();
  const card = n => {
    const pv = UI.slots[n];
    const cloudNote = !logged ? '仅保存在本设备' : (n!==1 && CloudSync.slotsTableMissing) ? '仅保存在本设备（云端暂未开通存档 2、3）' : '随账号云同步';
    if(pv && pv.broken) return `<section class="card slot-card broken" data-testid="slot-${n}">
      <div class="slot-no">存档 ${n}</div><h3>存档无法读取</h3><p class="muted">文件可能已损坏。可以删除后重新开档。</p>
      <div class="btns"><button class="btn ghost" data-a="slotDelete" data-n="${n}">删除</button></div></section>`;
    if(!pv) return `<section class="card slot-card empty" data-testid="slot-${n}">
      <div class="slot-no">存档 ${n}</div><h3>空存档位</h3><p class="muted">${cloudNote}</p>
      <div class="btns"><button class="btn big" data-a="slotNew" data-n="${n}">新建存档</button><label class="btn ghost">导入存档<input type="file" class="imp-slot" data-n="${n}" accept=".json,application/json" hidden></label></div></section>`;
    return `<section class="card slot-card" data-testid="slot-${n}">
      <div class="slot-no">存档 ${n} <span class="slot-mode ${pv.mode==='classic'?'classic':''}">${pv.mode==='classic'?'经典模式':'普通模式'}</span></div>
      <h3>${esc(pv.team)} · ${pv.year} 赛季</h3>
      ${pv.teamName && pv.teamName!==pv.team?`<p class="slot-team muted">${esc(pv.teamName)}</p>`:''}
      <p class="muted">${esc(pv.event||'赛季进行中')}<br><small>上次保存 ${esc(fmtTime(pv.updatedAt))} · ${cloudNote}</small></p>
      <div class="btns">
        <button class="btn big" data-a="slotContinue" data-n="${n}">继续 ▶</button>
        <button class="btn ghost" data-a="slotExport" data-n="${n}">导出</button>
        <button class="btn ghost" data-a="slotNew" data-n="${n}">覆盖开新档</button>
        <button class="btn ghost" data-a="slotDelete" data-n="${n}">删除</button>
      </div></section>`;
  };
  return `<div class="slot-grid" data-testid="save-slots">${SaveSlots.list().map(card).join('')}</div>
    <p class="note">最多保存 ${SAVE_SLOT_COUNT} 个存档，游戏中会自动保存到当前存档位。旧版本的存档已放在存档 1。</p>`;
}

// 存档页 › 设置：对局 / 账号与更新 / 规则（回放要读进度，只在游戏内的设置里）
const LOBBY_SET_TABS = [['game','对局'],['audio','音频'],['acct','账号与更新'],['rules','规则']];
function lobbySettingsHtml(){
  const tab = LOBBY_SET_TABS.some(([k])=>k===UI.lobbySetTab) ? UI.lobbySetTab : 'game';
  const body = tab==='game' ? VIEWS.game() : tab==='audio' ? VIEWS.audio() : tab==='rules' ? VIEWS.rules() : `<section class="card">${accountPanelHtml()}<hr class="sep">${updateSectionHtml()}<hr class="sep">${photoPackHtml()}<hr class="sep">${storageInfoHtml()}</section>`;
  return `<div class="lobby-settings" data-testid="lobby-settings"><nav class="off-tabs set-tabs">${LOBBY_SET_TABS.map(([k,n])=>`<a data-a="lobbySetTab" data-t="${k}" class="${tab===k?'on':''}">${n}</a>`).join('')}</nav>${body}</div>`;
}

// 自建战队：填写队名/简称，选择接替的联赛席位（默认最弱的队伍）
function customTeamModal(){
  const ovr = t => { const best={}; t.players.forEach(p=>{ if(!best[p.role]||best[p.role]<p.rating) best[p.role]=p.rating; }); return ROLES.reduce((s,r)=>s+(best[r]||45),0)/5; };
  const seats=startLeagueTeams().slice().sort((a,b)=>ovr(a)-ovr(b));
  return `<h3>自建战队${UI.newMode==='classic'?'（经典模式 2013）':''}</h3>
    <p class="muted">从 0 名选手开始组建你的队伍。开档预算 ${fmtMoney(CUSTOM_TEAM_BUDGET)}，阵容上限 ${ROSTER_MAX} 人（5 名首发 + 1 名替补）。</p>
    <label>战队名称：<input id="ct-name" type="text" maxlength="24" placeholder="例如：星河电竞" autocomplete="off"></label>
    <label>战队简称：<input id="ct-short" type="text" maxlength="6" placeholder="2-6 个字符，例如 XH" autocomplete="off"></label>
    <label>接替的 ${startLeague()} 席位：<select id="ct-seat">${seats.map((t,i)=>`<option value="${esc(t.short)}" ${i===0?'selected':''}>${esc(t.short)} · ${esc(t.cn||t.name)} · 战力 ${Math.round(ovr(t))}</option>`).join('')}</select></label>
    <p class="muted">被接替队伍的选手会全部成为自由球员，你可以直接签下他们。</p>
    <div class="btns"><button class="btn" data-a="customTeamCreate">创建战队 ▶</button><button class="btn ghost" data-a="closeModal">取消</button></div>`;
}

// 开档可选的队伍：普通模式可选 LPL / LEC 的 2026 名单，经典模式只有 2013 LPL 名单
function startLeague(){ return UI.newMode!=='classic' && PLAYABLE_LEAGUES.includes(UI.newLeague) ? UI.newLeague : 'LPL'; }
function startLeagueTeams(){ return UI.newMode==='classic' ? ((window.CLASSIC||{}).start?.LPL?.teams||[]) : ROSTER[startLeague()].teams; }
// 首发外援人数 / 上限（无上限的赛区写“不限”）
function foreignCountText(key){ const n=starters(key).filter(isForeign).length, max=maxForeignFor(T(key).region); return max<5 ? `${n}/${max}` : `${n}（不限）`; }
function regionLabel(r){ return typeof classicRegionName==='function' ? classicRegionName(r) : r; }
// 经典模式降级：首页提示并可改去执教另一支 LPL 队伍
function relegationBanner(){
  if(typeof isClassic!=='function' || !isClassic() || T(S.user)?.region!=='LSPL') return '';
  const lpl=Object.values(S.teams).filter(t=>t.region==='LPL').sort((a,b)=>teamOvr(b.key)-teamOvr(a.key));
  return `<section class="card warn-card"><h3>⚠️ ${esc(teamName(S.user))} 正在次级联赛</h3>
    <p class="muted">次级联赛只模拟排名，夏季赛后你会直接参加升降级赛。也可以现在改去执教一支 LPL 队伍：</p>
    <div class="btns">${lpl.map(t=>`<button class="btn sm ghost" data-a="switchTeam" data-k="${esc(t.key)}">${esc(t.short)} · ${Math.round(teamOvr(t.key))}</button>`).join('')}</div></section>`;
}
// ---------- 主页（随当前事件动态切换，单焦点清爽版） ----------
const VIEWS = {};

function renderOffseasonHome(){
  const np = ensureNextPatch();
  const me = T(S.user);
  const roster = me.roster.map(P).filter(Boolean).sort((a,b)=>ROLES.indexOf(a.role)-ROLES.indexOf(b.role)||b.rating-a.rating);
  const exp = roster.filter(p=>p.contract<=S.year);
  const tab = UI.offTab || 'patch';
  const selPid = (UI.trainPid && P(UI.trainPid) && P(UI.trainPid).team===S.user) ? UI.trainPid : (roster[0] ? roster[0].pid : null);
  const selPl = selPid ? P(selPid) : null;

  let pane = '';
  if(tab === 'patch'){
    pane = `<div class="patch-preview">
      <div class="pp-intro">新赛季 <b>${esc(np.ver)}</b> 版本改动前瞻已公布！你可以根据下方英雄加强方向，切到「🎯 选手英雄池特训」定向安排冬训。</div>
      <div class="cols">
        <div class="pp-col buff">
          <h4>⬆️ 新版本重点加强英雄</h4>
          <ul class="pp-list">${np.buffs.map(b=>`<li>
            ${champAvatar(b.c,'xs')}
            <div class="pp-txt">
              <b>${esc(champName(b.c))}</b> <span class="pp-tag up">${b.to>=2?'晋升 T0 🔥':'晋升 T1 ↑'}</span> <small>${CH[b.c].roles.map(r=>ROLE_CN[r]).join('/')}</small>
              <div class="pp-desc">${esc(b.desc)}</div>
            </div>
          </li>`).join('')}</ul>
        </div>
        <div class="pp-col nerf">
          <h4>⬇️ 新版本回调削弱英雄</h4>
          <ul class="pp-list">${np.nerfs.map(n=>`<li>
            ${champAvatar(n.c,'xs')}
            <div class="pp-txt">
              <b>${esc(champName(n.c))}</b> <span class="pp-tag dn">强度下调</span> <small>${CH[n.c].roles.map(r=>ROLE_CN[r]).join('/')}</small>
              <div class="pp-desc">${esc(n.desc)}</div>
            </div>
          </li>`).join('')}</ul>
        </div>
      </div>
    </div>`;
  } else if(tab === 'train'){
    const targets = selPl ? (selPl.trainTargets || []) : [];
    const candChamps = selPl ? CHAMP_KEYS.slice().sort((a,b)=>{
      const ar = CH[a].roles.includes(selPl.role)?1:0, br = CH[b].roles.includes(selPl.role)?1:0;
      if(ar!==br) return br-ar;
      return (np.meta[b]||0) - (np.meta[a]||0);
    }) : [];
    pane = `<div class="train-panel">
      <p class="muted">为每位选手指定最多 <b>2 名</b> 休赛期重点练习英雄，开启新赛季时对应熟练度将大幅提升（标记 🔥/↑ 的为下版本加强英雄）。</p>
      <div class="train-layout">
        <div class="train-roster">${roster.map(p=>{
          const ts = p.trainTargets || [];
          return `<button class="tr-pl ${p.pid===selPid?'on':''}" data-a="selTrainPid" data-p="${esc(p.pid)}">
            <div><small>${ROLE_CN[p.role]}</small> <b>${esc(playerTag(p))}</b></div>
            <div class="tr-tags">${ts.length ? ts.map(c=>`<span>🎯 ${esc(champName(c))}</span>`).join('') : '<i class="muted">未指定</i>'}</div>
          </button>`;
        }).join('')}</div>
        ${selPl ? `<div class="train-picker">
          <div class="tp-hd">
            <b>${esc(playerTag(selPl))}（${ROLE_CN[selPl.role]}）当前英雄池：</b>
            <div class="pool">${(selPl.champs||[]).map(c=>{ const ti=proTier(selPl,c.c); return `<span class="pl-${ti.cls}">${ti.icon?ti.icon+' ':''}${esc(champName(c.c))}·${ti.name}</span>`; }).join('')}</div>
          </div>
          <div class="tp-sub">点选冬训目标英雄（已选 ${targets.length}/2）：</div>
          <div class="train-cgrid">${candChamps.slice(0, 42).map(k=>{
            const on = targets.includes(k);
            const m = np.meta[k]||0;
            const curP = champProfVal(selPl, k);
            const ti = curP>=25 ? proTier(selPl, k, curP) : null;
            return `<button class="tc-chip ${on?'on':''}" data-a="toggleTrain" data-p="${esc(selPl.pid)}" data-c="${esc(k)}">
              ${champAvatar(k,'xs')}
              <span>${esc(champName(k))}${m>=2?' 🔥':m>=1?' ↑':''}${ti?`<small>${ti.name}</small>`:''}</span>
            </button>`;
          }).join('')}</div>
        </div>` : ''}
      </div>
    </div>`;
  } else {
    pane = `<div class="off-contracts">
      <h4>合同到期选手（不续约将在新赛季开启时离队）</h4>
      ${exp.length?`<table class="tbl">${exp.map(p=>`<tr><td>${ROLE_CN[p.role]}</td><td><b>${esc(playerTag(p))}</b></td><td>${p.age}岁</td><td>${p.renewed?'✅ 已续约':`<button class="btn sm" data-a="renew" data-p="${esc(p.pid)}">续约2年（年薪约 ${fmtMoney(fairSalary(p)*1.1)}）</button>`}</td></tr>`).join('')}</table>`:'<p class="muted">本队没有合同到期的选手。</p>'}
      <hr class="sep">
      ${marketEmbedHtml(35)}
    </div>`;
  }

  return `<div class="off-hub">
    ${youthOffseasonCardHtml()}
    <div class="off-bar">
      <div class="off-tabs">
        <a class="${tab==='patch'?'on':''}" data-a="offTab" data-t="patch">${ico('patch')} 下版本更新日志 (${esc(np.ver)})</a>
        <a class="${tab==='train'?'on':''}" data-a="offTab" data-t="train">${ico('target')} 选手英雄池特训</a>
        <a class="${tab==='contract'?'on':''}" data-a="offTab" data-t="contract">${ico('transfer')} 续约与转会市场 ${exp.filter(p=>!p.renewed).length?`(${exp.filter(p=>!p.renewed).length})`:''}</a>
      </div>
      <button class="btn big ${inFinancialCrisis()?'danger':''}" data-a="newSeason">完成休赛期，开启 ${S.year+1} 赛季 ${ico('play')}</button>
    </div>
    ${inFinancialCrisis()?`<div class="fin-crisis">
      <div><b>🚨 财政危机</b>：当前预算 ${fmtMoney(me.budget)}，已跌破 ${fmtMoney(finCrisisLine())} 红线（还差 <b>${fmtMoney(crisisShortfall())}</b>）。已冻结付费引援与高薪续约（仅允许本队青训或不足 5 人时签底薪自由人），请出售选手回血或执行董事会强制重组。</div>
      <div class="btns"><button class="btn sm" data-a="offTab" data-t="contract">去出售选手</button><button class="btn sm danger" data-a="fireSale">董事会强制甩卖重组</button></div>
    </div>`:inFinancialWarning()?`<div class="fin-warn">
      <div><b>⚠️ 财政预警</b>：当前预算 ${fmtMoney(me.budget)}，低于 ${fmtMoney(finWarnLine())} 安全线。目前仍可正常运作，但若赤字跌破 ${fmtMoney(finCrisisLine())} 将触发财政危机限制与新赛季心态惩罚。</div>
    </div>`:''}
    ${pane}
  </div>`;
}

function finCrisisModal(){
  const me = T(S.user);
  return `<h3>🚨 财政危机 · 无法直接开启新赛季</h3>
    <p>当前预算 <b>${fmtMoney(me.budget)}</b>，已跌破 <b>${fmtMoney(finCrisisLine())}</b> 财政危机红线（还差 <b>${fmtMoney(crisisShortfall())}</b>）。</p>
    <p class="muted">建议先前往「续约与转会市场 / 阵容」出售选手回血；若实在无法回笼资金，也可接受董事会强制重组：系统将按身价从高到低自动甩卖选手抵债（不足由董事会注资兜底至红线，缺位自动补齐），但全队新赛季初始心态将 <b>-1.5</b>。</p>
    <div class="btns">
      <button type="button" class="btn" data-a="crisisGoSell">去出售选手回血</button>
      <button type="button" class="btn danger" data-a="forceCrisisNewSeason">接受董事会强制重组并开启新赛季</button>
      <button type="button" class="btn ghost" data-a="closeModal">取消</button>
    </div>`;
}

function youthOffseasonCardHtml(){
  const py = S && S.pendingYouth;
  if(!py || !Array.isArray(py.items) || !py.items.length) return '';
  const items = py.items.filter(it => P(it.pid));
  if(!items.length) return '';
  const pending = items.filter(it => !it.decision).length;
  const reserved = items.filter(it => it.decision === 'reserved').length;
  const summary = items.map(it => {
    const p = P(it.pid);
    const st = it.decision === 'accepted' ? '✅ 已提拔' : it.decision === 'reserved' ? '📌 已预留' : it.decision === 'declined' ? '已放弃' : '⏳ 待确认';
    return `<span class="youth-pill"><b>${esc(playerTag(p))}</b> <small>${ROLE_CN[p.role]}·${p.rating}</small> <em>${st}</em></span>`;
  }).join('');
  return `<div class="youth-banner ${pending?'is-pending':''}">
    <div class="youth-banner-hd">
      <div>
        <b>🌱 ${py.forYear} 赛季俱乐部青训提拔</b>
        <span class="muted">${pending ? `有 ${pending} 名青训新人等待确认去留` : reserved ? `${reserved} 名青训已预留，腾出名额后自动入队` : '本赛季青训确认已完成'}</span>
      </div>
      <button type="button" class="btn sm ${pending?'':'ghost'}" data-a="openYouthModal">${pending ? '立即确认青训 ▶' : '查看青训名单'}</button>
    </div>
    <div class="youth-pills">${summary}</div>
  </div>`;
}

function youthConfirmModal(){
  const py = S && S.pendingYouth;
  const me = T(S.user);
  if(!py || !Array.isArray(py.items) || !py.items.length || !me){
    return `<h3>🌱 俱乐部青训确认</h3><p class="muted">本赛季暂无待确认的青训新人。</p><div class="btns"><button class="btn" data-a="closeModal">关闭</button></div>`;
  }
  const full = me.roster.length >= ROSTER_MAX;
  const roster = me.roster.map(P).filter(Boolean).sort((a,b)=>ROLES.indexOf(a.role)-ROLES.indexOf(b.role)||a.rating-b.rating);
  const cards = py.items.map(it => {
    const p = P(it.pid); if(!p) return '';
    const champs = (p.champs||[]).slice(0,3).map(x=>champName(x.c)).join('、') || '暂无';
    let actHtml = '';
    if(it.decision === 'accepted'){
      actHtml = `<div class="youth-status ok">✅ 已提拔加入 ${esc(teamName(S.user))}（签约至 ${py.forYear+2} 年）</div>`;
    } else if(it.decision === 'declined'){
      actHtml = `<div class="youth-status muted">已放弃提拔，该选手已进入自由市场。</div>`;
    } else if(it.decision === 'reserved'){
      actHtml = `<div class="youth-status res">📌 已预留名额（休赛期出售、解约或合同到期腾出位置后自动入队；AI 不会抢签）</div>
        <div class="btns" style="margin-top:6px">
          ${!full ? `<button type="button" class="btn sm" data-a="youthAccept" data-p="${esc(p.pid)}">立即提拔入队</button>` : ''}
          <button type="button" class="btn sm ghost" data-a="youthDecline" data-p="${esc(p.pid)}">改为放弃（进自由市场）</button>
        </div>`;
    } else if(!full){
      actHtml = `<div class="btns">
        <button type="button" class="btn sm" data-a="youthAccept" data-p="${esc(p.pid)}">✅ 提拔入队（免转会费）</button>
        <button type="button" class="btn sm ghost" data-a="youthDecline" data-p="${esc(p.pid)}">放弃提拔（进自由市场）</button>
      </div>`;
    } else {
      const repOpts = roster.map(r => `<option value="${esc(r.pid)}">${ROLE_CN[r.role]} ${esc(playerTag(r))}（能力 ${r.rating}${r.contract<=S.year?' · 合同到期免违约金':` · 违约金 ${fmtMoney(Math.round(r.salary*0.5))}`}）</option>`).join('');
      actHtml = `<div class="youth-full-tip">⚠️ 当前阵容已满（${me.roster.length}/${ROSTER_MAX}），可先预留名额或直接替换一名现有队员：</div>
        <div class="youth-replace-row">
          <select id="youth-rep-${esc(p.pid)}">${repOpts}</select>
          <button type="button" class="btn sm" data-a="youthReplace" data-p="${esc(p.pid)}">替换并提拔</button>
        </div>
        <div class="btns" style="margin-top:6px">
          <button type="button" class="btn sm" data-a="youthReserve" data-p="${esc(p.pid)}">📌 预留名额（腾位自动入队）</button>
          <button type="button" class="btn sm ghost" data-a="youthDecline" data-p="${esc(p.pid)}">放弃提拔（进自由市场）</button>
        </div>`;
    }
    return `<div class="youth-card">
      <div class="youth-card-hd">
        <div>
          <span class="role-badge">${ROLE_CN[p.role]}</span>
          <b class="youth-name">${esc(playerTag(p))}</b>
          ${p.real ? '<span class="tag-pill">历史新秀</span>' : '<span class="tag-pill">俱乐部青训</span>'}
        </div>
        <div>${ovrBadge(p.rating)} <small class="muted">潜力 ${p.pot}</small></div>
      </div>
      <div class="youth-meta">
        <span>年龄 <b>${p.age}岁</b></span>
        <span>年薪 <b>${fmtMoney(p.salary)}</b></span>
        <span>擅长 <b>${esc(champs)}</b></span>
      </div>
      ${actHtml}
    </div>`;
  }).join('');
  const undecided = hasUndecidedYouth();
  return `<div class="youth-modal">
    <h3>🌱 S赛落幕 · ${py.forYear} 赛季俱乐部青训确认</h3>
    <p class="muted">全球总决赛已结束！在休赛期转会正式展开前，请先决定俱乐部青训营推荐的新秀是否加入一队（当前阵容 ${me.roster.length}/${ROSTER_MAX}）。</p>
    <div class="youth-list">${cards}</div>
    <div class="btns" style="margin-top:12px;justify-content:flex-end">
      <button type="button" class="btn ${undecided?'ghost':''}" data-a="closeModal">${undecided ? '稍后在休赛期主页处理' : '完成确认'}</button>
    </div>
  </div>`;
}

function maybeOpenYouthModal(){
  if(!S || curEvent()?.type !== 'off') return false;
  if(typeof hasUndecidedYouth !== 'function' || !hasUndecidedYouth()) return false;
  if(UI.modal) return false;
  if(typeof Celebrate !== 'undefined' && Celebrate.isOpen && Celebrate.isOpen()) return false;
  UI.modal = youthConfirmModal;
  return true;
}

function homeEventModal(evIdx, year){
  return () => {
    const archive = Array.isArray(S.seasonArchive) ? S.seasonArchive : [];
    const years = archive.map(a=>a.year).concat([S.year]);
    const selYear = year && years.includes(+year) ? +year : S.year;
    const isCurYear = selYear === S.year;
    const yearTabs = years.length > 1 ? `<div class="he-years">${years.slice().reverse().map(y=>`<button type="button" class="btn sm ${y===selYear?'':'ghost'}" data-a="homeEvYear" data-y="${y}">${y} 赛季</button>`).join('')}</div>` : '';

    if(isCurYear){
      const list = (S.events||[]).map((e,i)=>({e,i})).filter(({e})=>e && e.type!=='window' && e.type!=='off');
      let idx = Number.isFinite(+evIdx) && S.events[+evIdx] && S.events[+evIdx].type!=='window' && S.events[+evIdx].type!=='off'
        ? +evIdx
        : (list.find(x=>x.i===S.evIdx) || list.filter(x=>x.e.done||x.e.started).slice(-1)[0] || list[0])?.i;
      const ev = idx!=null ? S.events[idx] : null;
      const inf = ev ? (eventInfo(ev)||{}) : {};
      const evTabs = `<div class="he-evtabs">${list.map(({e,i})=>{
        const nm = ((eventInfo(e)||{}).name||'').replace(/LPL |LEC |全球总决赛 |MSI |电竞世界杯 /g,'');
        const tag = e.done ? (e.res?.champ===S.user ? ' 🏆' : ' ✓') : i===S.evIdx ? ' ·进行中' : '';
        return `<button type="button" class="btn sm ${i===idx?'':'ghost'}" data-a="homeEvResult" data-idx="${i}" data-y="${S.year}">${esc(nm)}${tag}</button>`;
      }).join('')}</div>`;
      if(!ev) return `<h3>${S.year} 赛季成绩</h3>${yearTabs}<p class="muted">暂无赛事记录。</p><div class="btns"><button class="btn" data-a="closeModal">关闭</button></div>`;

      const myMatches = [];
      let fmvp = null;
      for(const st of (ev.stages||[])){
        for(const m of (st.matches||[])){
          if(!m || !m.w) continue;
          if(m.fmvp) fmvp = m.fmvp;
          if(m.a===S.user || m.b===S.user) myMatches.push(m);
        }
      }
      const rankList = (ev.res?.final||[]).slice(0,8);
      const myRank = rankList.indexOf(S.user);
      const statusBadge = ev.done ? '<span class="tagon">已完赛</span>' : ev.started ? '<span class="tagwarn">进行中</span>' : '<span class="muted">未开赛</span>';
      return `<div class="he-modal">
        <div class="he-hd"><h3>${S.year} · ${esc(inf.name||ev.type)}</h3>${statusBadge}</div>
        ${yearTabs}${evTabs}
        ${!ev.started ? `<p class="muted">该赛事尚未开赛。</p>` : `
          <div class="he-honors">
            ${ev.res?.champ ? `<div class="he-hcard gold"><small>🏆 冠军</small><b>${teamTag(ev.res.champ)}</b></div>` : ''}
            ${ev.res?.runner ? `<div class="he-hcard"><small>🥈 亚军</small><b>${teamTag(ev.res.runner)}</b></div>` : ''}
            ${fmvp ? `<div class="he-hcard"><small>⭐ FMVP</small><b>${esc(fmvp.tag || (P(fmvp.pid)?playerTag(P(fmvp.pid)):fmvp.pid))}</b></div>` : ''}
            ${myRank>=0 ? `<div class="he-hcard"><small>我方名次</small><b>第 ${myRank+1} 名</b></div>` : ''}
          </div>
          ${myMatches.length ? `<div class="he-sec"><h4>我方战队本站战绩（${myMatches.filter(m=>m.w===S.user).length} 胜 ${myMatches.filter(m=>m.w!==S.user).length} 负）</h4>
            <div class="he-mlist">${myMatches.map(m=>{
              const won = m.w===S.user;
              const opp = m.a===S.user ? m.b : m.a;
              const sc = m.a===S.user ? `${m.s[0]}:${m.s[1]}` : `${m.s[1]}:${m.s[0]}`;
              const hasGm = Array.isArray(m.gm) && m.gm.length>0;
              return `<div class="he-mrow ${won?'win':'lose'} ${hasGm?'clickable':''}" ${hasGm?`data-a="showMatch" data-m="${esc(m.id)}"`:''}>
                <span class="he-res">${won?'胜':'负'}</span>
                <span class="he-lbl">${esc(m.label||'')}</span>
                <span class="he-vs">vs ${teamTag(opp)}</span>
                <b class="he-sc">${sc}</b>
                ${hasGm?'<small class="muted">小局 ›</small>':''}
              </div>`;
            }).join('')}</div></div>` : `<p class="muted">本队暂无已完赛的场次记录。</p>`}
          ${rankList.length ? `<div class="he-sec"><h4>最终排名</h4><div class="he-ranks">${rankList.map((k,i)=>`<span class="he-rk ${k===S.user?'me':''}"><b>#${i+1}</b> ${teamTag(k)}</span>`).join('')}</div></div>` : ''}
        `}
        <div class="btns">
          <button class="btn" data-a="goEventTab" data-i="${idx}">前往赛事页看完整赛程 ▶</button>
          <button class="btn ghost" data-a="closeModal">关闭</button>
        </div>
      </div>`;
    }

    // 往年归档赛季视图
    const arch = archive.find(a=>a.year===selYear);
    const list = arch?.events || [];
    const selI = Number.isFinite(+evIdx) && list[+evIdx] ? +evIdx : 0;
    const ae = list[selI];
    const evTabs = `<div class="he-evtabs">${list.map((e,i)=>`<button type="button" class="btn sm ${i===selI?'':'ghost'}" data-a="homeEvResult" data-idx="${i}" data-y="${selYear}">${esc((e.name||'').replace(/LPL |LEC |全球总决赛 |MSI |电竞世界杯 /g,''))}${e.champ===S.user?' 🏆':''}</button>`).join('')}</div>`;
    if(!ae) return `<h3>${selYear} 赛季成绩归档</h3>${yearTabs}<p class="muted">该赛季暂无详细归档。</p><div class="btns"><button class="btn" data-a="closeModal">关闭</button></div>`;
    const myRank = (ae.final||[]).indexOf(S.user);
    return `<div class="he-modal">
      <div class="he-hd"><h3>${selYear} · ${esc(ae.name||ae.type)}</h3><span class="tagon">往届归档</span></div>
      ${yearTabs}${evTabs}
      <div class="he-honors">
        ${ae.champ ? `<div class="he-hcard gold"><small>🏆 冠军</small><b>${teamTag(ae.champ)}</b></div>` : ''}
        ${ae.runner ? `<div class="he-hcard"><small>🥈 亚军</small><b>${teamTag(ae.runner)}</b></div>` : ''}
        ${ae.fmvp ? `<div class="he-hcard"><small>⭐ FMVP</small><b>${esc(ae.fmvp.tag||ae.fmvp.pid||'')}</b></div>` : ''}
        ${myRank>=0 ? `<div class="he-hcard"><small>我方名次</small><b>第 ${myRank+1} 名</b></div>` : ''}
      </div>
      ${(ae.myMatches||[]).length ? `<div class="he-sec"><h4>我方战队当年战绩（${ae.myMatches.filter(m=>m.w===S.user).length} 胜 ${ae.myMatches.filter(m=>m.w!==S.user).length} 负）</h4>
        <div class="he-mlist">${ae.myMatches.map(m=>{
          const won = m.w===S.user;
          const opp = m.a===S.user ? m.b : m.a;
          const sc = m.a===S.user ? `${m.s[0]}:${m.s[1]}` : `${m.s[1]}:${m.s[0]}`;
          return `<div class="he-mrow ${won?'win':'lose'}">
            <span class="he-res">${won?'胜':'负'}</span>
            <span class="he-lbl">${esc(m.label||'')}</span>
            <span class="he-vs">vs ${teamTag(opp)}</span>
            <b class="he-sc">${sc}</b>
          </div>`;
        }).join('')}</div></div>` : ''}
      ${(ae.final||[]).length ? `<div class="he-sec"><h4>当年排名</h4><div class="he-ranks">${ae.final.map((k,i)=>`<span class="he-rk ${k===S.user?'me':''}"><b>#${i+1}</b> ${teamTag(k)}</span>`).join('')}</div></div>` : ''}
      <div class="btns"><button class="btn" data-a="closeModal">关闭</button></div>
    </div>`;
  };
}

VIEWS.home = () => {
  const ev=curEvent(), info=eventInfo(ev);
  const hasArch = Array.isArray(S.seasonArchive) && S.seasonArchive.length > 0;
  const strip = `<div class="season-strip">${S.events.map((e,i)=>{
    const cls = i<S.evIdx||e.done?'past':i===S.evIdx?'now':'';
    const clickable = e.type!=='window' && e.type!=='off' && (i<=S.evIdx || e.done || e.started);
    const trophy = e.done && e.res?.champ===S.user ? ' 🏆' : '';
    const nm = ((eventInfo(e)||{}).name||'').replace(/LPL |LEC |全球总决赛 |MSI |电竞世界杯 /g,'');
    return clickable
      ? `<button type="button" class="ss-item ${cls} is-click" data-a="homeEvResult" data-idx="${i}" data-y="${S.year}" data-tip="点击查看 ${esc((eventInfo(e)||{}).name||'该赛事')} 成绩与我方战绩">${esc(nm)}${trophy}</button>`
      : `<span class="ss-item ${cls}">${esc(nm)}</span>`;
  }).join('')}${hasArch ? `<button type="button" class="ss-item past is-click ss-arch" data-a="homeArchive" data-tip="查看过往赛季各站赛事成绩归档">📜 往届</button>` : ''}</div>`;

  // 1. 转会窗口（新档开局组队 / 年中转会窗）：直接将转会操作与首发概览放到主页
  if(ev.type === 'window'){
    const me = T(S.user);
    const setup = isRosterSetup(ev);
    return `<section class="card evcard">
      ${strip}
      <div class="evh"><h2>${esc(info.name)}</h2><span>预算 ${fmtMoney(me.budget)} · 首发外援 ${foreignCountText(S.user)}</span></div>
      ${setup?`<p class="muted">${esc(info.fmt)}</p>`:''}
      <div class="win-lineup-bar">
        ${ROLES.map(r=>{ const p=P(me.lineup[r]); return `<span class="wl-slot"><small>${ROLE_CN[r]}</small><b>${p?esc(playerTag(p)):'空缺'}</b></span>`; }).join('')}
        <a class="wl-link" data-a="view" data-v="roster">调整首发/出售 →</a>
        ${setup?'':`<button class="btn big" style="margin-left:auto" data-a="endWindow">结束转会窗，继续赛程 ▶</button>`}
      </div>
      ${probs()}
      ${legendStripHtml()}
      ${setup?`<div class="btns"><button class="btn big" data-a="finishSetup">完成组队，进入${userLeague()==='LPL'?'第一赛段':esc(eventInfo(S.events[S.evIdx+1]).name)} ▶</button></div>`:''}
    </section>
    <section class="card">${marketEmbedHtml(45)}</section>`;
  }

  // 2. 年底休赛期：版本更新日志 + 选手英雄池特训 + 续约引援一站式清爽标签页
  if(ev.type === 'off'){
    return `<section class="card evcard">
      ${strip}
      <div class="evh"><h2>${S.year} 休赛期与新赛季筹备</h2><span>预算 ${fmtMoney(T(S.user).budget)}</span></div>
      ${renderOffseasonHome()}
    </section>`;
  }

  // 3. 各项赛事阶段（LPL赛段 / 先锋赛 / MSI / EWC / 世界赛）：直接把当前赛事的实时赛程/积分/对阵图放到主页！
  let topBody = '';
  let stageCard = '';
  if(!ev.started){
    topBody = `<p class="muted">${/^(lpl|lec)_s1$/.test(ev.type)&&transferWindowOpen()?'开赛前转会窗仍开放，确认首发无误后即可开赛。':esc(info.fmt)}</p>${probs()}
      <div class="btns"><button class="btn big" data-a="startEv">开始 ${esc(info.name)} ▶</button>${skipPhaseBtn()}</div>${skipPhaseHint()}`;
  } else if(ev.done){
    topBody = `<div class="done">${ico('check','g')} ${esc(info.name)}已结束 ${ev.res.champ?`· ${ico('trophy','gold')} 冠军 ${teamTag(ev.res.champ)}`:''}</div>${eventSummary(ev)}
      <div class="btns"><button class="btn big" data-a="nextEvent">进入下一阶段 ${ico('play')}</button></div>`;
    // 赛段结束后干净展示积分（LPL赛段显示全年积分榜，国际赛可折叠回顾对阵）
    stageCard = /^lpl_s/.test(ev.type)
      ? `<section class="card"><h3>LPL 全年世界赛积分榜</h3>${pointsTable()}</section>`
      : (ev.stages.length ? `<section class="card">${stageView(ev.stages[ev.stages.length-1])}</section>` : '');
  } else {
    const nxt = nextReadyMatch();
    const myNext = findMyNext();
    const inEvent = eventHasUser(ev);
    topBody = `<div class="stage">当前阶段：<b>${esc(ev.stages[ev.si]?ev.stages[ev.si].name:'')}</b></div>
      ${myNext?`<div class="nextm"><div class="lbl">${esc(myNext.m.label)} · BO${myNext.m.bo}</div>
         <div class="vs"><div class="side">${teamTag(myNext.m.a,'big')}</div><em>VS</em><div class="side">${teamTag(myNext.m.b,'big')}</div></div></div>`:
        `<p class="muted">${inEvent?'等待本轮其他比赛结果…':'本队未参加此项赛事（或已止步），可模拟观看赛果。'}</p>`}
      <div class="btns">
        ${nextMatchBtn(nxt)}
        ${curSkipPhase()?`<button class="btn" data-a="simStage" title="只模拟当前这一轮的比赛">${ico('skip')} 模拟本轮</button>`:''}
        ${skipPhaseBtn()}
      </div>
      ${skipPhaseHint()}
      ${probs()}`;
    // 直接把当前赛事正在打的小组赛/瑞士轮/淘汰赛对阵放到主页下方
    const activeIdxs = ev.parallel && ev.si<=Math.max(...ev.parallel) ? ev.parallel : [ev.si];
    stageCard = `<section class="card">${activeIdxs.map(idx=>ev.stages[idx]?stageView(ev.stages[idx]):'').join('')}</section>`;
  }

  return `
    <section class="card evcard">
      ${strip}
      <div class="evh"><h2>${info.name}</h2><span>${info.date}${info.loc?' · '+info.loc:''}</span></div>
      ${topBody}
    </section>
    ${stageCard}
    ${S.news.length?`<section class="card compact-news"><h4>${ico('news')} 最新赛场动态</h4><ul class="news">${S.news.slice(0,5).map(n=>`<li>${esc(n.t)}</li>`).join('')}</ul></section>`:''}`;
};
// 可跳过的阶段（引擎 eventSkipPhase：LPL 常规赛、FST/EWC 小组、Worlds 瑞士轮；其余返回 null）
function curSkipPhase(){
  try{ return typeof eventSkipPhase==='function' && typeof skipEventPhase==='function' ? eventSkipPhase() : null; }catch(e){ return null; }
}
function skipPhaseBtn(){
  const ph = curSkipPhase();
  return ph ? `<button class="btn" data-a="skipPhase" title="${ph.stopsAt?`在「${esc(ph.stopsAt)}」开始前停下`:''}">${ico('skip')} ${esc(ph.label)}</button>` : '';
}
function skipPhaseHint(){
  const ph = curSkipPhase();
  return ph && ph.stopsAt ? `<p class="muted skip-hint">「${esc(ph.label)}」会在「${esc(ph.stopsAt)}」开始前停下</p>` : '';
}
// 每次只推进 nextReadyMatch 这一场：玩家比赛直接进入，AI 比赛逐场结算
function nextMatchBtn(nxt){
  if(UI.match && UI.matchSuspended){
    return `<button class="btn big" data-a="resumeMatch">${ico('play')} 返回进行中的比赛（${UI.match.wa}:${UI.match.wb}）</button>`;
  }
  if(!nxt || !nxt.m) return '';
  if(userInvolved(nxt.m)){
    return `<button class="btn big" data-a="enterMatch">${ico('play')} 进入比赛</button><button class="btn" data-a="simMyMatch" data-tip="不进入 BP 与观战，直接模拟出本场系列赛结果（常规赛、季后赛、淘汰赛与决赛均可）">${ico('skip')} 直接模拟本场</button>`;
  }
  if(typeof playNextAiMatch!=='function') return '';
  const vs = nxt.m.a && nxt.m.b ? `${teamName(nxt.m.a)} vs ${teamName(nxt.m.b)}` : '';
  const ev = curEvent(); const mine = ev && eventHasUser(ev);
  return `<button class="btn big" data-a="nextAiMatch" title="${esc(vs)}">${ico('play')} 推进下一场 AI 对阵</button><button class="btn" data-a="skipToMine" title="${mine?'连续模拟 AI 对阵，停在我方下一场比赛开始前':'连续模拟 AI 对阵：本队还有比赛时停在开赛前，否则一直模拟到赛事结束'}">${ico('skip')} ${mine?'快进到我的下一场':'快进（到我的比赛或赛事结束）'}</button>`;
}
// BP 页「自动模拟剩余系列赛」：仅当引擎 canAutoSeries(m) 允许（系列赛属于可跳阶段）
function canAutoSeriesNow(){
  const M = UI.match;
  try{ return !!(M && M.item && typeof canAutoSeries==='function' && canAutoSeries(M.item.m)); }catch(e){ return false; }
}
function probs(){ const p=lineupProblems(S.user); return p.length?`<p class="warn">${ico('warn')} ${p.join('；')} —— 请到“阵容”调整后方可参赛</p>`:''; }
function eventHasUser(ev){ return ev.stages.some(st=>st.matches.some(m=>userInvolved(m)&&!m.w)) || ev.stages.some(st=>(st.teams||[]).includes(S.user)&&st.kind==='swiss'&&st.rec[S.user][0]<3&&st.rec[S.user][1]<3) || (ev.stages[ev.si]&&ev.stages[ev.si].kind==='rr'&&Object.values(ev.stages[ev.si].groups).some(g=>g.includes(S.user))); }
function findMyNext(){ const ev=curEvent(); if(!ev.started||ev.done) return null; for(const st of ev.stages){ if(st.kind==='br') resolveBR(st); const m=st.matches.find(m=>!m.w&&userInvolved(m)&&m.a&&m.b); if(m) return {m,st}; } return null; }
function seasonTimeline(){
  return `<ol class="tl">${S.events.map((e,i)=>{ const inf=eventInfo(e)||{};
    const st = i<S.evIdx||e.done?'past':i===S.evIdx?'now':'';
    return `<li class="${st}"><b>${inf.name}</b> <small>${inf.date}</small> ${e.res&&e.res.champ?`· 冠军 ${teamTag(e.res.champ)}`:''}</li>`; }).join('')}</ol>`;
}
function pointsTable(){
  const rows=S.lplOrder.slice().sort((a,b)=>(S.points[b]||0)-(S.points[a]||0));
  return `<table class="tbl"><tr><th>#</th><th>战队</th><th>积分</th></tr>${rows.map((k,i)=>`<tr class="${k===S.user?'me':''}"><td>${i+1}</td><td>${teamTag(k)}</td><td><b>${S.points[k]||0}</b></td></tr>`).join('')}</table>`;
}
function eventSummary(ev){
  const r=ev.res || {};
  const lines = [];
  if(r.champ) lines.push(`<li><span class="eb-lbl">${ico('trophy','gold')} 冠军</span><span class="eb-val">${teamTag(r.champ)}</span></li>`);
  if(r.runner) lines.push(`<li><span class="eb-lbl">${ico('shield')} 亚军</span><span class="eb-val">${teamTag(r.runner)}</span></li>`);
  if(r.seeds && Array.isArray(r.seeds)){
    r.seeds.forEach((t,i)=>lines.push(`<li><span class="eb-lbl">${ico('globe')} LPL ${i+1}号种子</span><span class="eb-val">${teamTag(t)}</span></li>`));
  }
  if(r.final && r.final.length){
    r.final.slice(0,8).forEach((t,i)=>lines.push(`<li><span class="eb-lbl">第 ${i+1} 名</span><span class="eb-val">${teamTag(t)}</span></li>`));
  }
  return lines.length ? `<ul class="ev-bulletin">${lines.join('')}</ul>` : '';
}

// ---------- 阵容 ----------
VIEWS.roster = () => {
  const t=T(S.user); const ps=(t.roster||[]).map(P).filter(Boolean);
  const sal=ps.reduce((s,p)=>s+(p.salary||0),0);
  const chem = teamChemistry(S.user);
  const coresHtml = chem.cores.length
    ? chem.cores.map(c=>`<span class="chem-core">${ico('chem')} ${c.label}：${c.members.map(esc).join(' · ')}</span>`).join('')
    : '<span class="muted">暂无长期老搭档核心，多赛段同队出战将逐步形成羁绊</span>';
  const win = transferWindowOpen();
  const { slots, subs } = dbSquad(t);
  return `<section class="card roster-view"><h2>${esc(t.name)} ${t.cn?`<small>${esc(t.cn)}</small>`:''}</h2>
   <p>战力 ${ovrBadge(teamOvr(S.user))} · 团队化学反应 <span class="chem-pill ${chem.cls}">${ico('chem')} <b>${chem.score}</b> ${chem.label}</span> · 预算 ${fmtMoney(t.budget)} · 年薪总额 ${fmtMoney(sal)} · 阵容 <b class="${ps.length>ROSTER_MAX?'r':''}">${ps.length}/${ROSTER_MAX}</b> · 首发外援 ${foreignCountText(S.user)}</p>
   <div class="chem-bar-row">${coresHtml}</div>
   ${bondTagsHtml(S.user)}
   <p class="rs-note muted">${ico('chem')} 默契：选手与当前其余首发队友的平均羁绊（<span class="bd-val hi">72+</span> 高 · <span class="bd-val mid">50–71</span> 中 · <span class="bd-val lo">&lt;50</span> 低），同队出战越久越高，并影响团队化学反应。</p>
   ${probs()}
   <div class="rs-head"><h3>首发</h3><button class="btn sm ghost" data-a="autoLineup">自动最佳合规阵容</button></div>
   <div class="rs-grid">${slots.map(({r,p})=>p ? rosterCard(p, r, win)
     : `<div class="rs-card empty"><div class="rs-top"><span class="rs-role">${ROLE_SVG[r]} 首发·${ROLE_CN[r]}</span></div><div class="rs-empty">空缺</div></div>`).join('')}</div>
   <div class="rs-head"><h3>替补 <small>${subs.length} 人</small></h3></div>
   ${subs.length ? `<div class="rs-grid">${subs.map(p=>rosterCard(p, null, win)).join('')}</div>` : '<p class="muted">暂无替补。</p>'}
   ${win?'':'<p class="muted">转会窗口关闭中（季后/休赛期与赛段之间开放），目前只能调整首发。</p>'}
   ${honorWallHtml(S.user)}</section>`;
};
function rosterActsHtml(p, slot, win, inCard){
  return `${slot?(inCard?'':`<span class="tagon">首发·${ROLE_CN[slot]}</span>`):`<button class="btn sm" data-a="setStarter" data-p="${esc(p.pid)}" data-r="${p.role}">设为${ROLE_CN[p.role]||''}首发</button>`}
    ${win?`<button class="btn sm ghost" data-a="sell" data-p="${esc(p.pid)}">出售</button><button class="btn sm ghost" data-a="release" data-p="${esc(p.pid)}">解约</button>`:''}`;
}
function rosterCard(p, slot, win){
  const bd = playerTeamBond(p);
  const off = slot && p.role!==slot;
  const tr = traitChips(p);
  const dl = ratingDeltaHtml(p);
  const acts = rosterActsHtml(p, slot, win, true);
  return `<div class="rs-card ${slot?'starter':'sub'} rar-${rarityOfP(p).k} is-card-click" data-a="rsPlayer" data-p="${esc(p.pid)}">
    <div class="rs-top"><span class="rs-role">${ROLE_SVG[slot||p.role]||''} ${slot?`首发·${ROLE_CN[slot]}`:`替补·${ROLE_CN[p.role]||esc(p.role||'')}`}</span>${rarityTag(p)}${off?'<em class="rs-off">非本位</em>':''}${isForeign(p)?'<small class="fx">外援</small>':''}</div>
    <div class="rs-open">
      ${playerAvatar(p,'md')}
      <span class="rs-name"><b>${esc(playerTag(p))}</b><small>${esc(p.name||'')}</small></span>
      <span class="rs-more muted">详情 ›</span>
    </div>
    <div class="rs-rt">${ovrBadge(p.rating||0)}${specialtyChip(p)}${slot?`<small class="rs-eff" data-tip="含状态与位置修正的出场能力">出场 ${Math.round(effRating(p,slot))}</small>`:''}</div>
    ${dl?`<div class="rs-dl">${dl}</div>`:''}
    <div class="rs-chips">${formChip(p,true)}${mentalChip(p,true)}<span class="rs-bd" data-tip="默契：与其余首发队友的平均羁绊">默契 <span class="bd-val ${bondCls(bd)}">${bd}</span></span></div>
    ${tr?`<div class="rs-trs">${tr}</div>`:''}
    <div class="pool rs-pool">${poolChipsHtml(p,{limit:4})||'<small class="muted">英雄池 —</small>'}</div>
    <div class="rs-meta">${esc(p.nat||'—')} · ${p.age!=null?p.age+' 岁':'—'} · 潜力 ${p.pot!=null?p.pot:'—'} · 生涯 ${longevityLabel(p)}<br>身价 ${fmtMoney(playerValue(p))} · 年薪 ${fmtMoney(p.salary||0)} · 合同至 ${p.contract!=null?p.contract:'—'}</div>
    ${acts.trim()?`<div class="rs-act">${acts}</div>`:''}
  </div>`;
}

// 转会窗口里置顶展示尚未签约的传奇自由选手（只有玩家能签）
function legendStripHtml(){
  const ls=Object.values(S.players).filter(p=>p.legend && !p.team && !p.retired);
  if(!ls.length) return '';
  return `<div class="legend-strip"><b>传奇自由选手</b><span class="muted">无需转会费，只付年薪；AI 球队不会签约</span>
    ${ls.map(p=>`<span class="legend-card is-card-click" data-a="mkPlayer" data-p="${esc(p.pid)}">${playerAvatar(p)} <span class="pl-link"><b>${esc(playerTag(p))}</b></span> ${rarityTag(p)} <small>${ROLE_CN[p.role]} · ${p.age}岁</small> ${ovrBadge(p.rating)} <small class="muted">${p.champs.slice(0,3).map(x=>CH[x.c]?.cn||x.c).join('、')}</small> <small>年薪 ${fmtMoney(Math.round(p.salary*1.1))}</small>${transferWindowOpen()?` <button class="btn sm" data-a="offer" data-p="${esc(p.pid)}">签约</button>`:''}</span>`).join('')}
  </div>`;
}
// ---------- 转会市场（含季中建队非卖品过滤） ----------
function marketEmbedHtml(limit){
  const f=UI.mk;
  const midWin = isMidSeasonWindow();
  const poolMode = !!(f.pool && typeof isClassic==='function' && isClassic());
  let ps=poolMode ? retiredPool() : Object.values(S.players).filter(p=>!p.retired && !p.youthPending && p.team!==S.user);
  if(poolMode){} else if(f.fa) ps=ps.filter(p=>!p.team); else ps=ps.filter(p=>p.team);
  if(midWin && !f.fa && f.hideLock) ps=ps.filter(p=>!isUntouchable(p));
  if(f.region!=='ALL' && !poolMode) ps=ps.filter(p=>p.team&&T(p.team).region===f.region);
  if(f.role!=='ALL') ps=ps.filter(p=>p.role===f.role);
  if(f.q) ps=ps.filter(p=>(playerTag(p)+p.name+(p.team||'')).toLowerCase().includes(f.q.toLowerCase()));
  const anyAttrs = ps.some(hasAttrs);
  const keys={rating:p=>-p.rating, value:p=>-playerValue(p), age:p=>p.age, pot:p=>-p.pot};
  if(anyAttrs) attrKeys().forEach(k=>{ keys['a_'+k] = p=>-(hasAttrs(p) ? Number(p.attrs[k]) : p.rating); });
  const key=keys[f.sort] || keys.rating;
  ps.sort((a,b)=>(f.fa?(!!b.legend)-(!!a.legend):0) || key(a)-key(b));
  const open=transferWindowOpen();
  const maxShow = limit || 120;
  return `<div class="mk-wrap">
  <div class="mk-hd"><h3>转会市场 ${open?'<span class="on">窗口开放</span>':'<span class="off">窗口关闭</span>'}</h3><span class="muted">我的预算 <b>${fmtMoney(T(S.user).budget)}</b> · 阵容 <b>${T(S.user).roster.length}/${ROSTER_MAX}</b></span></div>
  ${open?'':`<p class="warn">当前不在转会窗口内，仅可浏览名单。窗口在${userLeague()==='LPL'?'第一赛段':'赛季'}开赛前、先锋赛后、EWC后及休赛期开放。</p>`}
  <div class="filters">
    <select data-f="region">${['ALL',...regionsInPlay()].map(r=>`<option ${f.region===r?'selected':''} value="${r}">${r==='ALL'?'全部赛区':regionLabel(r)}</option>`).join('')}</select>
    <select data-f="role">${['ALL',...ROLES].map(r=>`<option ${f.role===r?'selected':''} value="${r}">${r==='ALL'?'全部位置':ROLE_CN[r]}</option>`).join('')}</select>
    <select data-f="sort">${[['rating','按能力'],['value','按身价'],['pot','按潜力'],['age','按年龄'],...(anyAttrs?attrKeys().map(k=>['a_'+k,'按'+attrCn(k)]):[])].map(([k,n])=>`<option ${f.sort===k?'selected':''} value="${k}">${n}</option>`).join('')}</select>
    <label><input type="checkbox" data-f="fa" ${f.fa?'checked':''}> 只看自由球员/新秀</label>
    ${typeof isClassic==='function' && isClassic()?`<label title="一整个赛年无人签约而退役的选手，可免转会费签回复出（能力 -${CLASSIC_COMEBACK_PENALTY}）"><input type="checkbox" data-f="pool" ${f.pool?'checked':''}> 只看退役池（可复出）</label>`:''}
    ${midWin&&!f.fa?`<label><input type="checkbox" data-f="hideLock" ${f.hideLock?'checked':''}> 隐藏季中非卖核心</label>`:''}
    <input data-f="q" placeholder="搜索选手/战队" value="${esc(f.q)}">
  </div>
  <table class="tbl"><tr><th>选手</th><th>战队</th><th>位置</th><th>年龄</th><th>能力</th><th>潜力</th><th>身价</th><th>要价</th><th>合同至</th><th></th></tr>
  ${ps.slice(0,maxShow).map(p=>{
    const locked = isUntouchable(p);
    const crossMid = midWin && isCrossRegionFor(p, S.user);
    return `<tr class="mk-row" data-a="mkPlayer" data-p="${esc(p.pid)}"><td><span class="mk-nm">${playerAvatar(p)}<button type="button" class="pl-link" data-a="mkPlayer" data-p="${esc(p.pid)}" title="查看选手资料"><b>${esc(playerTag(p))}</b></button></span> ${rarityTag(p)}${isForeign(p)?'<small class="fx">外援</small>':''}${crossMid?`<small class="cr-tag" title="跨赛区年中极难离队">${ico('globe')}跨区极难</small>`:''}</td><td>${p.team?teamTag(p.team):'<i>自由球员</i>'}</td><td>${ROLE_CN[p.role]}</td><td>${p.age}</td><td>${ovrBadge(p.rating)}${specialtyChip(p)}</td><td>${p.pot}</td><td>${fmtMoney(playerValue(p))}</td><td>${locked?'<span class="muted">非卖品</span>':p.team?fmtMoney(askPrice(p, S.user)):'—'}</td><td>${p.contract}</td>
    <td>${!open?'':poolMode?`<button class="btn sm" data-a="comeback" data-p="${esc(p.pid)}">劝说复出</button>`:locked?`<span class="nft-tag">${ico('lock')} 季中非卖</span>`:`<button class="btn sm" data-a="offer" data-p="${esc(p.pid)}">${p.team?'报价':'签约'}</button>`}</td></tr>`;
  }).join('')}</table>
  ${ps.length>maxShow?`<p class="muted">共 ${ps.length} 人，当前显示前 ${maxShow} 人，请使用上方筛选缩小范围。</p>`:''}
  </div>`;
}
VIEWS.market = () => `<section class="card">${marketEmbedHtml(150)}</section>`;
// 报价评估区：输入转会费/切换交换选手时只局部刷新这一块，避免整页重绘把输入框重置（“回溯”）
function offerEvalHtml(pid, cash, give){
  const p=P(pid); if(!p||!p.team) return '';
  const e = evaluateOffer(pid,cash,give||null);
  const verdict = e.crossMid
    ? (e.ratio>=1.45?'<b class="y">高额溢价下有一定机会</b>':'<b class="r">季中跨赛区极难挖角，大概率拒绝</b>')
    : e.ratio>=1.05?'<b class="g">对方大概率接受</b>':e.ratio>=0.9?'<b class="y">有机会，对方在犹豫</b>':'<b class="r">对方很可能拒绝</b>';
  return `评估：${verdict}（报价价值 ${fmtMoney(e.offerVal)}）`;
}
const offerCashNow = p => UI.offerCash!=null?UI.offerCash:(p.team?askPrice(p, S.user):0);
function refreshOfferEval(pid){
  const box=document.getElementById('offer-eval'); if(!box) return;
  box.innerHTML = offerEvalHtml(pid, offerCashNow(P(pid)), UI.offerGive||'');
}
function offerModal(pid){
  return () => { const p=P(pid); const me=T(S.user);
    const cash = offerCashNow(p); const give=UI.offerGive||'';
    const cashTxt = UI.offerCashRaw!=null ? UI.offerCashRaw : String(cash);
    const e = p.team? evaluateOffer(pid,cash,give||null):null;
    const chemPv = previewChemWith(S.user, pid, p.role);
    return `<h3>${ico('transfer')} ${p.team?'报价':'签约'}：${esc(playerTag(p))} <small>${ROLE_CN[p.role]} · ${p.team?teamTag(p.team):'自由球员'}</small></h3>
     <p>能力 ${ovrBadge(p.rating)} · 潜力 ${p.pot} · ${p.age}岁 · 身价 ${fmtMoney(playerValue(p))} · 预计年薪 ${fmtMoney(Math.max(p.salary,fairSalary(p)))}</p>
     ${chemPv?`<div class="chem-pv">${ico('chem')} 化学反应预计：<b>${chemPv.before.score}</b> → <b class="${chemPv.delta>=0?'g':'r'}">${chemPv.after.score}（${chemPv.delta>=0?'+':''}${chemPv.delta}）</b>${chemPv.keptFriends.length?` · <span class="g">保留老搭档羁绊：${chemPv.keptFriends.map(esc).join(' / ')}</span>`:''}</div>`:''}
     ${e&&e.crossMid?`<p class="warn">${ico('globe')} 当前为年中转会窗，跨赛区俱乐部几乎不愿中途放人，仅极高溢价才有小概率放行；建议等到年底休赛期再运作跨区引援。</p>`:''}
     ${p.team?`<label>转会费（万）：<input type="text" inputmode="numeric" pattern="[0-9]*" autocomplete="off" data-o="cash" data-p="${esc(pid)}" value="${esc(cashTxt)}"></label>
     <label>附加交换选手：<select data-o="give" data-p="${esc(pid)}"><option value="">（不交换）</option>${me.roster.map(P).filter(Boolean).map(x=>`<option value="${esc(x.pid)}" ${give===x.pid?'selected':''}>${esc(playerTag(x))} · ${ROLE_CN[x.role]} · ${x.rating.toFixed(0)} · 身价${fmtMoney(playerValue(x))}</option>`).join('')}</select></label>
     <p id="offer-eval">${offerEvalHtml(pid,cash,give)}</p>`:'<p>自由球员可直接签约，无需转会费。</p>'}
     ${rosterFull(S.user)?`<p class="warn">阵容已满（${me.roster.length}/${ROSTER_MAX}，5 名首发 + 1 名替补）。${p.team?'只能用“附加交换选手”做一换一，或先出售/解约。':'请先出售或解约一名选手再签约。'}</p>`:''}
     <div class="btns"><button class="btn" data-a="doOffer" data-p="${esc(pid)}">${p.team?'提交报价':'签约'}</button><button class="btn ghost" data-a="closeModal">取消</button></div>`; };
}
function sellModal(pid, bids){
  return () => `<h3>出售 ${esc(playerTag(P(pid)))}</h3>${bids.length?`<p>收到以下报价：</p><table class="tbl">${bids.map(b=>`<tr><td>${teamTag(b.t)}</td><td>${fmtMoney(b.price)}</td><td><button class="btn sm" data-a="acceptBid" data-p="${esc(pid)}" data-t="${b.t}" data-price="${b.price}">接受</button></td></tr>`).join('')}</table>`:'<p>暂时没有球队有能力或意愿报价。</p>'}
   <button class="btn ghost" data-a="closeModal">关闭</button>`;
}

// ---------- 赛事浏览 ----------
VIEWS.events = () => {
  const i = UI.evSel==null? S.evIdx : UI.evSel;
  const evs=S.events.map((e,k)=>[e,k]).filter(([e])=>!['window','off'].includes(e.type));
  const ev=S.events[i];
  const histTab = `<a data-a="evHist" class="${UI.evSel==='hist'?'on':''}">${ico('trophy','gold')} 历届世界赛</a>`;
  if(UI.evSel==='hist') return `<section class="card"><div class="evtabs">${evs.map(([e,k])=>`<a data-a="evSel" data-i="${k}">${esc((eventInfo(e)||{}).name||'')}</a>`).join('')}${histTab}</div>${worldsHistoryHtml()}</section>`;
  return `<section class="card"><div class="evtabs">${evs.map(([e,k])=>`<a data-a="evSel" data-i="${k}" class="${k===i?'on':''}">${esc((eventInfo(e)||{}).name||'')}</a>`).join('')}${histTab}</div>
   ${!ev||['window','off'].includes(ev.type)?'<p>请选择赛事</p>': !ev.started?'<p class="muted">赛事尚未开始。</p><p class="fmt">'+esc((eventInfo(ev)||{}).fmt||'')+'</p>' :
     ev.stages.map(st=>stageView(st)).join('') + eventSummary(ev)}</section>`;
};
function matchCell(m){
  return `<div class="mc ${userInvolved(m)?'me':''}" ${m.gm?`data-a="showMatch" data-m="${m.id}"`:''}>
    <div class="${m.w&&m.w===m.a?'win':''}">${m.a?teamTag(m.a):'<i>待定</i>'}<b>${m.w?m.s[0]:''}</b></div>
    <div class="${m.w&&m.w===m.b?'win':''}">${m.b?teamTag(m.b):'<i>待定</i>'}<b>${m.w?m.s[1]:''}</b></div>
    <small>${esc(m.label)} · BO${m.bo}${m.gm?' · 🔍':''}</small></div>`;
}
function stageView(st){
  if(st.kind==='rr'){
    return `<h3>${esc(st.name)}</h3><div class="cols">${Object.keys(st.groups).map(g=>`<div><h4>${g}</h4><table class="tbl"><tr><th>#</th><th>战队</th><th>胜</th><th>负</th><th>小局</th></tr>${rrTable(st,g).map((r,i)=>`<tr class="${r.t===S.user?'me':''}"><td>${i+1}</td><td>${teamTag(r.t)}</td><td>${r.w}</td><td>${r.l}</td><td>${r.gw}-${r.gl}</td></tr>`).join('')}</table></div>`).join('')}</div>
     <details><summary>全部比赛（${st.matches.filter(m=>m.w).length}/${st.matches.length}）</summary><div class="mlist">${st.matches.map(matchCell).join('')}</div></details>`;
  }
  if(st.kind==='swiss'){
    const rows=st.teams.slice().sort((a,b)=>(st.rec[b][0]-st.rec[b][1])-(st.rec[a][0]-st.rec[a][1]));
    return `<h3>${esc(st.name)}</h3><table class="tbl"><tr><th>战队</th><th>战绩</th><th>状态</th></tr>${rows.map(t=>`<tr class="${t===S.user?'me':''}"><td>${teamTag(t)}</td><td>${st.rec[t][0]}-${st.rec[t][1]}</td><td>${st.rec[t][0]>=3?'✅ 晋级':st.rec[t][1]>=3?'❌ 淘汰':'进行中'}</td></tr>`).join('')}</table>
     <details><summary>全部比赛</summary><div class="mlist">${st.matches.map(matchCell).join('')}</div></details>`;
  }
  const cols={}; st.matches.forEach(m=>(cols[m.col]=cols[m.col]||[]).push(m));
  return `<h3>${esc(st.name)}</h3><div class="bracket">${Object.keys(cols).sort((a,b)=>a-b).map(c=>`<div class="bcol">${cols[c].sort((a,b)=>a.row-b.row).map(matchCell).join('')}</div>`).join('')}</div>`;
}
function matchDetail(mid){
  return () => { let m=null; S.events.forEach(e=>e.stages.forEach(st=>st.matches.forEach(x=>{ if(x.id===mid) m=x; })));
    if(!m) return '无数据';
    return `<h3>${teamTag(m.a)} ${m.s[0]} : ${m.s[1]} ${teamTag(m.b)} <small>${esc(m.label)}</small></h3>
     ${m.gm.map((g,i)=>`<div class="gd"><b>第${i+1}局</b> 胜者 ${teamTag(g.w==='A'?m.a:m.b)} · ${g.dur}分钟 · 击杀 ${g.kA}:${g.kB}
       ${g.turA!=null?` · 推塔 ${g.turA}:${g.turB} · 小龙 ${g.dragA}:${g.dragB} · 大龙 ${g.baronA}:${g.baronB}`:''}
       · MVP ${esc(g.mvpTag||g.mvp||'')} · 蓝色方 ${teamTag(g.blue==='A'?m.a:m.b)}
       ${g.rid && findReplay(g.rid) && findReplay(g.rid).rec ? ` <button class="btn sm" data-a="openReplay" data-id="${esc(g.rid)}">▶ 观看回放</button>` : ''}
       <div class="gp"><div>${teamTag(m.a)} ${ROLES.map(r=>champName(g.picks.A[r])).join(' / ')}<br><small>禁用：${g.bans.A.map(champName).join(' ')}</small></div>
       <div>${teamTag(m.b)} ${ROLES.map(r=>champName(g.picks.B[r])).join(' / ')}<br><small>禁用：${g.bans.B.map(champName).join(' ')}</small></div></div>
       ${masteryChipsHtml(g.masteryChanges)}
       ${g.events&&g.events.length?`<ul class="evlog-sm">${g.events.map(ev=>`<li><b>${esc(ev.t)}</b> ${esc(ev.text)}</li>`).join('')}</ul>`:''}
     </div>`).join('')}
     <button class="btn ghost" data-a="closeModal">关闭</button>`; };
}

// ---------- 版本 ----------
VIEWS.meta = () => {
  const strong=CHAMP_KEYS.filter(k=>S.meta[k]>=1).sort((a,b)=>S.meta[b]-S.meta[a]);
  const t0Cnt = strong.filter(k=>S.meta[k]>=2).length, t1Cnt = strong.length - t0Cnt;
  const st=Object.entries(S.log).map(([c,v])=>({c,...v})).sort((a,b)=>(b.p+b.b)-(a.p+a.b)).slice(0,30);
  return `<section class="card"><h2>${ico('patch')} 当前版本 ${S.year%100}.${S.patchNo} <small>T0 ${t0Cnt} 名 · T1 ${t1Cnt} 名（分位置严格定额）</small></h2><p>版本强势英雄（${ico('flame','c-t0')} T0，${ico('up','c-t1')} T1）：</p>
   <div class="chips">${strong.map(k=>`<span class="chip ${S.meta[k]>=2?'t0':'t1'}">${S.meta[k]>=2?ico('flame','c-t0'):ico('up','c-t1')} ${CH[k].cn} <small>${CH[k].roles.map(r=>ROLE_CN[r]).join('/')}</small></span>`).join('')}</div>
   <h3>本赛季英雄数据（全部赛区）</h3><table class="tbl"><tr><th>英雄</th><th>登场</th><th>禁用</th><th>胜率</th></tr>${st.map(x=>`<tr><td>${CH[x.c]?CH[x.c].cn:x.c}</td><td>${x.p}</td><td>${x.b}</td><td>${x.p?Math.round(x.w/x.p*100)+'%':'-'}</td></tr>`).join('')}</table></section>`;
};
VIEWS.news = () => `<section class="card"><h2>新闻</h2><ul class="news">${S.news.map(n=>`<li><small>${n.y} · ${esc(n.ev)}</small> ${esc(n.t)}</li>`).join('')}</ul>
  <h3>历届冠军</h3><table class="tbl"><tr><th>年份</th><th>LPL S1/S2/S3</th>${userLeague()==='LEC'?'<th>LEC Versus/春/夏</th>':''}<th>先锋赛</th><th>MSI</th><th>EWC</th><th>世界赛</th></tr>${(S.history||[]).map(h=>`<tr><td>${h.year}</td><td>${h.lpl.map(k=>teamTag(k)).join(' ')}</td>${userLeague()==='LEC'?`<td>${(h.lec||[]).map(k=>teamTag(k)).join(' ')}</td>`:''}<td>${teamTag(h.fst)}</td><td>${teamTag(h.msi)}</td><td>${teamTag(h.ewc)}</td><td>${teamTag(h.worlds)}</td></tr>`).join('')}</table></section>`;
VIEWS.rules = () => `<section class="card"><h2>赛制说明（${typeof isClassic==='function' && isClassic() ? `经典模式 · ${S.year}` : '2026'}）</h2><p>✅ = 已从拳头官方/主流媒体核实；⚠️ = 未查到官方细则，游戏内为推测或简化。</p>
  ${(typeof isClassic==='function' && isClassic() ? S.events.filter(e=>e.type!=='window'&&e.type!=='off').map(e=>eventInfo(e)).filter(Boolean) : (userLeague()==='LEC' ? ['lec_s1','fst','lec_s2','msi','ewc','lec_s3','worlds'] : ['lpl_s1','fst','lpl_s2','msi','ewc','lpl_s3','lpl_rf','worlds']).map(k=>EVENT_INFO[k])).map(i=>`<h3>${esc(i.name)} <small>${esc(i.date||'')} · ${esc(i.loc||'')}</small></h3><p class="fmt">${esc(i.fmt||'')}</p>`).join('')}
  <h3>BP与选边规则</h3><p class="fmt">标准职业BP：禁3-选3（1-2-2-1）-禁2-选2。✅ 经典蓝先红后制：蓝色方永远为 BP 先手（一楼先抢），红色方永远为 BP 后手（拥有五楼康特位）。✅ 选边规则：系列赛首局开赛前进行峡谷 1v1 SOLO 赛（一血 / 百刀 / 一塔定胜负，10 分钟后火圈收缩、12 分钟前必分胜负），胜者战队获得首局选边权；BO3 与 BO5 从第二局起每一局均由上一局败者直接选边。✅ 全程无畏征召：同一系列赛中任一方用过的英雄，双方都不能再选。✅ 支持选人阶段与赛前摇摆换位，并支持法核下路、长手上路等战术奇招（非合理跨位则有轻度胜率惩罚）。✅ 英雄熟练度分五档（招牌/精通/熟练/略懂/生疏），随比赛与休赛期特训动态成长或自然衰退。</p>
  <h3>其他说明</h3><p class="fmt">✅ LPL首发外援上限2人（赛前强制校验，AI 战队同样遵守），其他赛区不限。✅ EWC卫冕冠军：Gen.G（EWC 2025冠军），之后赛季为上届冠军。⚠️ 其他赛区不进行逐场模拟，按战力+随机生成各赛段排名。⚠️ 选手能力值、潜力、身价均为游戏估算。✅ 选手状态/心态各分五档；大赛、淘汰赛、稳定性、抗压特质依据 Leaguepedia 2023 年以来的职业比赛数据统计得出（样本不足的选手不打标签）。</p></section>`;
function accountPanelHtml(){
  const logged = CloudSync.isLoggedIn();
  const isReg = UI.authTab === 'register';
  return `<div class="acct-box">
    <h3>☁️ 账号与多平台云同步</h3>
    <p class="muted">同步状态：<b>${esc(CloudSync.statusText)}</b>${CloudSync.lastSyncAt?` · 上次同步 ${esc(fmtTime(CloudSync.lastSyncAt))}`:''}</p>
    ${logged ? `
      <div class="acct-user">
        <div>当前账号：<b>${esc(CloudSync.auth.user.email)}</b> <small>（${esc(detectPlatformLabel())}）</small></div>
        <div class="btns">
          <button class="btn" data-a="cloudSyncNow" ${UI.authBusy?'disabled':''}>${CloudSync.conflict?'处理存档差异':'立即同步云端'}</button>
          ${S?`<button class="btn ghost" data-a="cloudPushNow" ${UI.authBusy?'disabled':''}>上传本地进度到云端</button>`:''}
          <button class="btn ghost" data-a="cloudSignOut" ${UI.authBusy?'disabled':''}>退出登录</button>
        </div>
      </div>`
    : UI.verifyEmail ? `<div class="acct-form">
        <p>验证码已发送至 <b>${esc(UI.verifyEmail)}</b>，请输入邮件中的数字验证码完成绑定：</p>
        <div class="form-row">
          <input id="auth-otp" class="otp-input light" type="text" inputmode="numeric" maxlength="8" placeholder="输入邮箱验证码">
        </div>
        <div class="btns">
          <button class="btn big" data-a="cloudVerifyOtp" ${UI.authBusy?'disabled':''}>${UI.authBusy?'验证中…':'验证并绑定当前进度'}</button>
          <button id="btn-resend-otp" class="btn ghost" data-a="cloudResendOtp" ${UI.authBusy||UI.resendCd>0?'disabled':''}>${UI.resendCd>0?`重新发送 (${UI.resendCd}s)`:'重新发送验证码'}</button>
          <button class="btn ghost" data-a="cancelOtp">返回修改</button>
        </div>
      </div>`
    : `<div class="acct-form">
        <p class="muted">当前为游客模式（进度仅保存在本设备）。登录或注册账号后，当前进度将自动绑定云端，在 Windows、Mac 与手机间无缝同步。</p>
        <div class="acct-subtabs">
          <a class="${!isReg?'on':''}" data-a="authTab" data-t="login">账号登录</a>
          <a class="${isReg?'on':''}" data-a="authTab" data-t="register">注册新账号</a>
        </div>
        <div class="form-row">
          <input id="auth-email" type="email" placeholder="邮箱地址">
          <input id="auth-pass" type="password" placeholder="${isReg?'设置密码（至少 6 位）':'密码'}">
          ${isReg?`<input id="auth-pass2" type="password" placeholder="再次输入密码以确认">`:''}
        </div>
        <div class="btns">
          <button class="btn big" data-a="${isReg?'cloudSignUp':'cloudSignIn'}" ${UI.authBusy?'disabled':''}>${UI.authBusy?'请稍候…':(isReg?'发送验证码并注册':'登录并同步云端')}</button>
        </div>
      </div>`}
  </div>`;
}

function updateSectionHtml(){
  const upd = typeof AppUpdater !== 'undefined' ? AppUpdater : null;
  return `<h3>${ico('update')} 版本更新</h3>
  <p>当前客户端版本：<b>v${esc(upd ? upd.currentVersion : '2.1.23')}</b> · 状态：<b>${esc(upd ? upd.statusText : '已是最新版本')}</b></p>
  <div class="btns">
    <button class="btn" data-a="checkAppUpdate">${ico('update')} 立即检查云端更新</button>
    ${upd && upd.available ? `<button class="btn big" data-a="runAppUpdate" ${upd.busy?'disabled':''}>${esc(upd.actionLabel())}</button>${upd.available.mode!=='reload' ? ` <a class="btn ghost" href="${esc(upd.available.url)}" target="_blank" rel="noopener">查看更新说明</a>` : ''}` : ''}
  </div>`;
}
function storageInfoHtml(){
  return `<h3>${ico('shield')} 本地存档</h3>
  <p>存储方式：<b>${StorageBridge.mode==='tauri-file'?'独立软件本地文件存档（不随浏览器缓存清理丢失）':'浏览器本地存储'}</b>${StorageBridge.savePath?`<br><small>存档 1 路径：${esc(StorageBridge.savePath)}</small>`:''}</p>`;
}
VIEWS.sys = () => `<section class="card">
  ${accountPanelHtml()}
  <hr class="sep">
  ${updateSectionHtml()}
  <hr class="sep">
  ${photoPackHtml()}
  <hr class="sep">
  ${storageInfoHtml()}
  <p>当前存档位：<b>存档 ${SaveSlots.active}</b>（游戏中自动保存到这里）</p>
  <div class="btns"><button class="btn" data-a="toLobby">返回存档页（切换存档）</button><button class="btn ghost" data-a="export">导出存档 JSON</button><label class="btn ghost">导入到存档 ${SaveSlots.active}<input type="file" id="imp" accept=".json,application/json" hidden></label><button class="btn ghost" data-a="reset">删除存档 ${SaveSlots.active}</button></div>
</section>`;

// ================= 赛前情报：状态 / 心态 / 历史特质 =================
const TIER_CLS = t => t>=2?'t2':t===1?'t1':t===0?'t0':t===-1?'tn1':'tn2';
const TRAIT_TIPS = {
  '大赛爆发': '国际赛（先锋赛 / MSI / EWC / 全球总决赛）舞台越打越强，临场能力获得显著加成。',
  '大赛软脚': '国际赛高压舞台容易紧张，临场发挥会有小幅下滑。',
  '大心脏': '淘汰赛、冒泡赛与生死关键局越战越勇，临场能力额外提升。',
  '关键局手软': '淘汰赛与关键决胜局承压能力偏弱，临场发挥容易打折扣。',
  '稳定输出': '状态波动极小，整个赛季都能保持非常稳定的竞技水准。',
  '起伏较大': '状态波动幅度大，手感火热时能爆种，低迷时也容易失常。',
  '抗压强': '心态韧性极佳，输掉比赛或连败时心态掉得更慢，恢复得更快。',
  '容易上头': '失利或处于逆风时心态容易下滑，连败期间需留意及时轮换调整。'
};
const FORM_DESC = ['状态冰冷：当前手感低迷，出场战力明显下滑','状态偏冷：近期手感欠佳，出场战力略有折扣','状态平稳：保持常规训练与比赛水准','状态火热：手感出色，出场战力获得加成','状态爆棚：巅峰手感，出场战力大幅提升'];
const MENTAL_DESC = ['心态崩盘：高压局发挥严重受限，极易出现失误','心态动摇：关键时刻容易保守或上头','心态平稳：正常应对常规与高压对局','心态自信：顺逆风都能稳定执行战术','心态坚如磐石：决胜局与高压时刻抗压拉满'];
function formChip(p, short){ if(!p) return ''; const t = formTier(p); return `<span class="tchip ${TIER_CLS(t)}" data-tip-title="状态 · ${FORM_TIERS[t+2]}" data-tip="${esc(FORM_DESC[t+2]||'')}">${short?'':'状态 '}<b>${FORM_TIERS[t+2]}</b></span>`; }
function mentalChip(p, short){ if(!p) return ''; const t = mentalTier(p); return `<span class="tchip m ${TIER_CLS(t)}" data-tip-title="心态 · ${MENTAL_TIERS[t+2]}" data-tip="${esc(MENTAL_DESC[t+2]||'')}">${short?'':'心态 '}<b>${MENTAL_TIERS[t+2]}</b></span>`; }
function traitChips(p){ if(!p) return ''; return playerTraits(p).tags.map(x=>`<span class="trchip ${x.c}" data-tip-title="${esc(x.t)}" data-tip="${esc(TRAIT_TIPS[x.t]||'选手历史特质词条')}">${esc(x.t)}</span>`).join(''); }
// 熟练度显示档位：优先用后端 playerProfTier（未经职业出场验证的旧随机高熟练不会被标成招牌）
function proTier(p, c, v){
  const val = v!=null ? v : champProfVal(p, c);
  if(p && typeof playerProfTier==='function'){ try{ return playerProfTier(p, c, val); }catch(e){} }
  return profTier(val);
}
function poolChipsHtml(p, opts={}){
  const list = (p && Array.isArray(p.champs) ? p.champs : []).filter(e=>e && e.c);
  const shown = opts.limit ? list.slice(0, opts.limit) : list;
  const html = shown.map(e=>{ const v = champProfVal(p, e.c); const ti = proTier(p, e.c, v);
    return `<span class="pl-${ti.cls}" data-tip-title="${esc(champName(e.c))} · ${esc(ti.name)}" data-tip="熟练度 ${Math.round(v)}/100，熟练度越高在 BP 与实战中的发挥越强">${ti.icon?ti.icon+' ':''}${esc(champName(e.c))}${opts.val?' '+Math.round(v):''}</span>`; }).join('');
  return html + (opts.limit && list.length>opts.limit ? `<span class="pl-more">+${list.length-opts.limit}</span>` : '');
}
// ================= 能力细分（引擎提供 p.attrs；缺失时整块隐藏，见 docs/CODEX_SUBSTATS_SPEC.md） =================
const ATTR_ORDER = ['lane','tf','react','macro','pool','ment'];
const ATTR_LABEL = {lane:'对线', tf:'团战', react:'反应', macro:'运营', pool:'英雄池', ment:'心态'};
const ATTR_TIP = {lane:'前 14 分钟的补刀、换血、单杀，以及被抓时能否活下来', tf:'4v4 以上团战的站位、输出与存活', react:'小规模遭遇战、抓人与反蹲、躲关键技能、极限操作', macro:'龙与大龙的时机、转线支援、视野与带线决策', pool:'英雄熟练度涨得多快、掉得多快，被针对禁用时损失多少', ment:'心态与状态的稳定性，劣势和高压时刻的发挥'};
const attrKeys = () => (typeof ATTR_KEYS!=='undefined' && Array.isArray(ATTR_KEYS) && ATTR_KEYS.length) ? ATTR_KEYS : ATTR_ORDER;
const attrCn = k => (typeof ATTR_CN!=='undefined' && ATTR_CN && ATTR_CN[k]) || ATTR_LABEL[k] || k;
const hasAttrs = p => !!(p && p.attrs && attrKeys().every(k=>Number.isFinite(Number(p.attrs[k]))));
const attrCls = v => v>=90?'a-s':v>=82?'a-a':v>=74?'a-b':v>=66?'a-c':'a-d';
const attrNorm = v => Math.max(0.04, Math.min(1, (Number(v)-40)/59));
// 雷达图用更窄的刻度（50–99），让同为高分的选手也能看出形状差异
const radarNorm = v => Math.max(0.06, Math.min(1, (Number(v)-50)/49));
function specialtyOf(p){
  if(!hasAttrs(p)) return null;
  if(typeof playerSpecialty==='function'){ try{ const k = playerSpecialty(p); if(k && p.attrs[k]!=null) return k; }catch(e){} }
  const w = (typeof ATTR_W!=='undefined' && ATTR_W && ATTR_W[p.role]) || {};
  return ['lane','tf','react','macro'].reduce((b,k)=>{ const v=+p.attrs[k], bv=+p.attrs[b]; return v>bv || (v===bv && (w[k]||0)>(w[b]||0)) ? k : b; }, 'lane');
}
function specialtyChip(p){
  const k = specialtyOf(p); if(!k) return '';
  return `<small class="sp-chip sp-${k}" data-tip-title="特长 · ${attrCn(k)} ${Math.round(p.attrs[k])}" data-tip="${esc(ATTR_TIP[k]||'')}">${attrCn(k)}</small>`;
}
function attrRadarSvg(p){
  const keys = attrKeys(), n = keys.length, R = 58, cx = 84, cy = 80;
  const pt = (i, r) => { const a = -Math.PI/2 + i*2*Math.PI/n; return [cx + r*Math.cos(a), cy + r*Math.sin(a)]; };
  const poly = vals => vals.map((f,i)=>pt(i,R*f).map(x=>x.toFixed(1)).join(',')).join(' ');
  const ys = p.attrsYearStart && keys.every(k=>Number.isFinite(Number(p.attrsYearStart[k]))) ? poly(keys.map(k=>radarNorm(p.attrsYearStart[k]))) : '';
  const labels = keys.map((k,i)=>{ const [x,y] = pt(i,R+12); const anc = Math.abs(x-cx)<4 ? 'middle' : x>cx ? 'start' : 'end';
    return `<text x="${x.toFixed(1)}" y="${(y+4).toFixed(1)}" text-anchor="${anc}">${attrCn(k)}<tspan class="ar-v" dx="3">${Math.round(p.attrs[k])}</tspan></text>`; }).join('');
  return `<svg class="attr-radar" viewBox="0 0 168 160" role="img" aria-label="能力雷达图">
    ${[1,0.75,0.5,0.25].map(f=>`<polygon class="ar-ring" points="${poly(keys.map(()=>f))}"/>`).join('')}
    ${keys.map((_,i)=>{ const [x,y] = pt(i,R); return `<line class="ar-axis" x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}"/>`; }).join('')}
    ${ys?`<polygon class="ar-prev" points="${ys}"><title>赛季初</title></polygon>`:''}
    <polygon class="ar-shape" points="${poly(keys.map(k=>radarNorm(p.attrs[k])))}"/>
    ${labels}</svg>`;
}
function attrBarsHtml(p){
  const ys = p.attrsYearStart || {}, seg = p.attrDelta || {};
  const sp = specialtyOf(p);
  return attrKeys().map(k=>{
    const v = Number(p.attrs[k]);
    const sd = Number.isFinite(Number(seg[k])) && Math.abs(seg[k])>=0.05 ? Number(seg[k]) : null;
    const yd = Number.isFinite(Number(ys[k])) ? v - Number(ys[k]) : null;
    const d = sd!=null ? sd : yd;
    const dHtml = d!=null && Math.abs(d)>=0.05 ? `<small class="rt-d ${d>0?'up':'dn'}" title="${sd!=null?'本赛段变化':'相对赛季初'}">${fmtDelta(d)}</small>` : '';
    return `<div class="ab-row ${k===sp?'is-sp':''}" title="${esc(ATTR_TIP[k]||'')}">
      <span class="ab-k">${attrCn(k)}${k===sp?'<small>特长</small>':''}</span>
      <span class="ab-bar"><i class="${attrCls(v)}" style="width:${Math.round(attrNorm(v)*100)}%"></i></span>
      <b class="ab-v ${attrCls(v)}">${Math.round(v)}</b>${dHtml}</div>`;
  }).join('');
}
function attrPanelHtml(p){
  if(!hasAttrs(p)) return '';
  return `<div class="attr-panel">${attrRadarSvg(p)}<div class="attr-bars">${attrBarsHtml(p)}</div></div>`;
}
// 能力变化：本赛段 p.ratingDelta 与相对赛季初 p.ratingYearStart（旧档可能缺省）
const fmtDelta = v => { const r = Math.round(v*10)/10; return r>0 ? `+${r}` : r<0 ? `${r}` : '±0'; };
function ratingDeltaHtml(p){
  if(!p) return '';
  const out = [];
  const seg = Number(p.ratingDelta);
  if(p.ratingDelta!=null && Number.isFinite(seg)) out.push(`<span class="rt-d ${seg>=0.05?'up':seg<=-0.05?'dn':''}" title="本赛段能力变化">本赛段 ${fmtDelta(seg)}</span>`);
  const ys = Number(p.ratingYearStart);
  if(p.ratingYearStart!=null && Number.isFinite(ys) && Number.isFinite(Number(p.rating))){
    const yd = Number(p.rating) - ys;
    out.push(`<span class="rt-d ${yd>=0.05?'up':yd<=-0.05?'dn':''}" title="相对赛季初（${Math.round(ys*10)/10}）">赛季 ${fmtDelta(yd)}</span>`);
  }
  return out.join('');
}
const bondCls = bd => bd>=72?'hi':bd>=50?'mid':'lo';
// 熟练度变化（g.masteryChanges，仅玩家队伍）：实际增加量，已满 100 显示“满级”
function masteryChipsHtml(list){
  const rows = (Array.isArray(list) ? list : []).filter(x=>x && x.champ);
  if(!rows.length) return '';
  return `<div class="mastery-box"><span class="mb-lbl">英雄熟练度</span>${rows.map(x=>{
    const gain = Math.max(0, Math.round(Number(x.gain)||0));
    const next = Math.round(Number(x.next)||0), prev = Math.round(Number(x.prev)||0);
    const p = P(x.pid);
    let up = '';
    if(p && gain>0){ const a = proTier(p, x.champ, prev), b = proTier(p, x.champ, next); if(b.tier>a.tier && b.tier>=2) up = ` <em>晋升${esc(b.name)}</em>`; }
    const val = gain>0 ? `<b>+${gain}</b><small>${next}/100</small>` : next>=100 ? '<b class="full">满级</b>' : '<b class="full">+0</b>';
    return `<span class="ms-chip ${gain>0?'':'max'}">${esc(x.tag||(p?playerTag(p):x.pid||''))} · ${esc(champName(x.champ))} ${val}${up}</span>`;
  }).join('')}</div>`;
}
// impacts 中的熟练度条目与 masteryChanges 重复时剔除，避免叠加
function impactsWithoutMastery(g){
  const imp = Array.isArray(g && g.impacts) ? g.impacts : [];
  return (g && Array.isArray(g.masteryChanges) && g.masteryChanges.length) ? imp.filter(s=>!/熟练度/.test(String(s))) : imp;
}
function intelPanel(M){
  const m = M.item.m, ctx = matchCtx(M);
  const col = (key, side) => {
    const lu = lineupMap(key);
    return `<div class="intel-col ${side===M.me?'me':''}">
      <div class="intel-hd">${teamTag(key)} ${side===M.me?'<em class="me-pill">我方</em>':''}</div>
      ${ROLES.map(r=>{ const p = lu[r]; if(!p) return ''; return `<div class="intel-row">
        <span class="ir-role">${ROLE_SVG[r]}</span><b class="ir-nm">${esc(playerTag(p))}</b>
        <span class="ir-chips">${formChip(p,true)}${mentalChip(p,true)}</span>
        <span class="ir-tags">${traitChips(p)}</span></div>`; }).join('')}
    </div>`;
  };
  return `<div class="intel-panel">
    <div class="intel-title"><b>赛前情报</b><span class="intel-ctx">${esc(ctxLabel(ctx))}</span><small>左为状态，右为心态；国际赛、淘汰赛、决胜局压力越大，心态影响越明显</small></div>
    <div class="intel-cols">${col(m.a,'A')}${col(m.b,'B')}</div>
  </div>`;
}

// ================= 回放 =================
function startReplayWatch(r, kind){
  if(kind==='solo' && r.solo){
    const so = r.solo;
    Watch.start({ kind:'solo', replay:true, rec:so.rec, dur:so.rec.f.length-1, meta:so.meta, log:so.log, winner:so.winner, teamA:so.teamA, teamB:so.teamB, me: r.a===S.user?'A':'B' });
  } else if(r.rec){
    Watch.start({ kind:'g5', replay:true, rec:r.rec, dur:r.rec.dur, me: r.a===S.user?'A':'B' });
  }
}
function replayScreen(){
  const R = UI.replay, r = findReplay(R.id);
  if(!r){ UI.replay = null; Watch.stop(); return ''; }
  const sw = (k, lb) => `<button class="hex-btn sm ${R.kind===k?'':'ghost'}" data-a="replayKind" data-k="${k}">${lb}</button>`;
  return `<div class="match hex mode-live replay-screen">
    <header class="rp-head">
      <div class="rp-t"><span class="hex-eyebrow">回放 · ${esc(String(r.y))} ${esc(r.label||'')}</span>
        <h2>${teamTag(r.a)} <b>${r.kA}</b> : <b>${r.kB}</b> ${teamTag(r.b)} <small>第 ${r.gi} 局 · ${r.dur} 分钟 · 胜者 ${teamName(r.w==='A'?r.a:r.b)}</small></h2></div>
      <div class="rp-btns">${r.solo&&r.rec?sw('solo','1v1 选边赛')+sw('g5','5v5 正赛'):''}
        <button class="hex-btn sm ${r.kept?'':'ghost'}" data-a="keepReplay" data-id="${esc(r.id)}">${r.kept?'★ 已永久保留':'☆ 永久保留'}</button></div>
    </header>
    ${R.kind==='solo' ? `<div class="hex-panel solo-watch-panel">${Watch.shellSolo()}</div>` : Watch.shell5()}
  </div>`;
}
function replayKdaHtml(r){
  if(!r.pl || !(r.pl.A||[]).length) return '';
  const side = rows => rows.map(([tag,c,k,d,a])=>`<div class="rp-pl"><span class="rp-tag">${esc(tag)}</span><span class="rp-ch">${esc(CH[c]?CH[c].cn:(c||''))}</span><b>${k}/${d}/${a}</b></div>`).join('');
  return `<details class="rp-kda"><summary>选手数据</summary><div class="rp-sides"><div>${side(r.pl.A)}</div><div>${side(r.pl.B)}</div></div></details>`;
}
VIEWS.replays = () => {
  const list = (S.replays||[]);
  const kept = list.filter(r=>r.kept).length;
  const row = r => `<tr class="${r.kept?'kept':''}">
    <td>${esc(String(r.y))}<br><small>${esc(r.label||'')}</small></td>
    <td>${teamTag(r.a)} <b>${r.kA}:${r.kB}</b> ${teamTag(r.b)}<br><small>第 ${r.gi} 局 · ${r.dur} 分钟 · MVP ${esc(r.mvpTag||'')}</small>${replayKdaHtml(r)}</td>
    <td>${(r.w==='A'?r.a:r.b)===S.user?'<span class="tagon">胜</span>':'<span class="tagoff">负</span>'}</td>
    <td class="act">${r.rec?`<button class="btn sm" data-a="openReplay" data-id="${esc(r.id)}">▶ 观看</button>${r.solo?`<button class="btn sm ghost" data-a="openReplay" data-id="${esc(r.id)}" data-k="solo">1v1 回放</button>`:''}
      <button class="btn sm ${r.kept?'':'ghost'}" data-a="keepReplay" data-id="${esc(r.id)}">${r.kept?'★ 取消保留':'☆ 永久保留'}</button>`:'<small class="muted">仅保留比分与数据</small>'}</td></tr>`;
  return `<section class="card"><h2>比赛回放</h2>
    <p class="muted">自动保存你最近 10 局比赛的完整回放；另可永久保留最多 ${REPLAY_MAX_KEPT} 局（已保留 ${kept} 局）。更早的比赛只保留比分和选手 KDA，最多保留 200 条记录。</p>
    ${list.length?`<table class="tbl replays"><tr><th>赛事</th><th>对局</th><th>结果</th><th></th></tr>${list.map(row).join('')}</table>`:'<p>还没有比赛回放。打一场你自己战队的比赛后，这里会自动出现。</p>'}
  </section>`;
};

// ---------- 设置（回放 / 对局 / 音频 / 规则 / 账号与存档 合并入口） ----------
const SET_TABS = [['replays','回放'],['game','对局'],['audio','音频'],['rules','规则'],['sys','账号与存档']];
VIEWS.audio = () => {
  const muted = typeof BGM!=='undefined' && BGM.isMuted();
  const vol = typeof BGM!=='undefined' ? Math.round(BGM.getVolume()*100) : 55;
  const tracks = typeof BGM!=='undefined' ? BGM.TRACKS : [];
  return `<section class="card set-audio"><h2>背景音乐与战歌</h2>
    <p class="muted">默认内置五套风格合成编曲；你也可以为任意场景导入本机 MP3/OGG 原曲（例如第三把《开天》、第五把《Silver Scrapes》），导入后持久保存在本设备并优先播放。</p>
    <div class="bgm-ctrl-row">
      <button type="button" class="btn sm ${muted?'ghost':''}" data-a="toggleBgm">${muted?'🔇 背景音乐已关闭（点击开启）':'♪ 背景音乐已开启（点击静音）'}</button>
      <label class="bgm-vol-wrap"><span>音量 <b>${vol}%</b></span><input type="range" min="0" max="100" value="${vol}" class="bgm-vol-slider"></label>
    </div>
    <div class="bgm-track-list">${tracks.map(t=>{
      const hasCustom = typeof BGM!=='undefined' && BGM.hasCustom(t.key);
      return `<div class="bgm-tr-row">
        <div class="bgm-tr-info"><b>${esc(t.name)}</b><small class="muted">${esc(t.desc)} · 文件名 <code>${esc(t.key)}.mp3</code></small></div>
        <div class="bgm-tr-acts">
          <span class="bgm-src-tag ${hasCustom?'custom':''}">${hasCustom?'已导入本地音频':'内置编曲 / assets'}</span>
          <label class="btn sm ghost">导入音频<input type="file" class="bgm-imp" data-track="${esc(t.key)}" accept="audio/*" hidden></label>
          ${hasCustom?`<button type="button" class="btn sm ghost" data-a="bgmResetTrack" data-track="${esc(t.key)}">恢复内置</button>`:''}
        </div>
      </div>`;
    }).join('')}</div>
  </section>`;
};
// 设置 › 对局：玩家每手 BP（禁用与选人）时限
VIEWS.game = () => {
  const cur = bpTurnSeconds(), level = aiBpLevel();
  const saved = UI.bpTurnSaved;
  return `<section class="card set-game"><h2>对局</h2>
    <fieldset class="seg-field" data-testid="bp-turn-limit">
      <legend>BP 每手时限</legend>
      <p class="muted">轮到你禁用或选人时的倒计时，超时自动锁定预选或教练推荐英雄。对手 AI 每手仍约 5 秒。</p>
      <div class="seg" role="radiogroup" aria-label="BP 每手时限">${BP_TURN_OPTS.map(v=>`<label class="seg-opt ${v===cur?'on':''}"><input type="radio" name="bp-turn-sec" id="bp-turn-${v}" value="${v}" data-testid="bp-turn-${v}" ${v===cur?'checked':''}><span>${v} 秒${v===BP_TURN_DEFAULT?'<small>默认</small>':''}</span></label>`).join('')}</div>
      <p class="muted seg-note" data-testid="bp-turn-note" aria-live="polite">${saved===false?'本设备暂时无法保存设置，本次打开期间有效。':'设置保存在本设备上，下一次轮到你禁用或选人时生效。'}</p>
    </fieldset>
    <fieldset class="seg-field" data-testid="ai-bp-level">
      <legend>对手 BP 难度</legend>
      <p class="muted">简单和普通会在几个好选项里随机取舍，困难始终选最优解；任何难度都不会选让自己预估胜率下降的英雄。</p>
      <div class="seg" role="radiogroup" aria-label="对手 BP 难度">${AI_BP_LEVEL_OPTS.map(([v,n])=>`<label class="seg-opt ${v===level?'on':''}"><input type="radio" name="ai-bp-level" id="ai-bp-${v}" value="${v}" data-testid="ai-bp-${v}" ${v===level?'checked':''}><span>${n}${v===AI_BP_LEVEL_DEFAULT?'<small>默认</small>':''}</span></label>`).join('')}</div>
      <p class="muted seg-note" data-testid="ai-bp-note" aria-live="polite">${UI.aiBpSaved===false?'本设备暂时无法保存设置，本次打开期间有效。':'设置保存在本设备上，对手下一手 BP 时生效。'}</p>
    </fieldset>
  </section>`;
};
VIEWS.settings = () => {
  const tab = SET_TABS.some(([k])=>k===UI.setTab) ? UI.setTab : 'replays';
  return `<nav class="off-tabs set-tabs">${SET_TABS.map(([k,n])=>`<a data-a="setTab" data-t="${k}" class="${tab===k?'on':''}">${n}</a>`).join('')}</nav>
  ${VIEWS[tab]()}`;
};

// ---------- 资料库（只读：赛区 → 战队 → 首发 / 替补 → 选手详情，始终读取当前存档） ----------
function dbState(){
  const st = UI.db || (UI.db = {region:null, team:null});
  const myT = T(S.user);
  const list = regionsInPlay();
  const region = list.includes(st.region) ? st.region : (myT && list.includes(myT.region) ? myT.region : list[0]);
  const teams = Object.values(S.teams||{}).filter(t=>t && t.region===region);
  const team = teams.find(t=>t.key===st.team) || teams.find(t=>t.key===S.user) || teams[0] || null;
  return { region, teams, team };
}
function dbSquad(t){
  const ids = (t.roster||[]).filter(id=>P(id));
  const lu = t.lineup || {};
  const used = new Set();
  const slots = ROLES.map(r=>{ const id=lu[r]; const p = id && ids.includes(id) && !used.has(id) ? P(id) : null; if(p) used.add(id); return { r, p }; });
  const subs = ids.filter(id=>!used.has(id)).map(P).sort((a,b)=>{ const ia=ROLES.indexOf(a.role), ib=ROLES.indexOf(b.role); return (ia<0?9:ia)-(ib<0?9:ib) || (b.rating||0)-(a.rating||0); });
  return { slots, subs };
}
function dbRow(p, roleLbl, off){
  return `<tr class="db-row" data-a="dbPlayer" data-p="${esc(p.pid)}">
    <td>${roleLbl}</td><td><b>${esc(playerTag(p))}</b> ${rarityTag(p)}${off?' <em class="muted">非本位</em>':''}<br><small>${esc(p.name||'')}</small></td>
    <td>${ovrBadge(p.rating||0)}${specialtyChip(p)}</td><td>${formChip(p,true)}${mentalChip(p,true)}</td><td class="act"><span class="muted">详情 ›</span></td></tr>`;
}
VIEWS.db = () => {
  const { region, teams, team } = dbState();
  const regionNav = `<nav class="off-tabs db-sel">${regionsInPlay().map(r=>`<a data-a="dbRegion" data-r="${r}" class="${r===region?'on':''}">${r}</a>`).join('')}</nav>`;
  const teamNav = teams.length
    ? `<nav class="off-tabs db-sel">${teams.map(t=>`<a data-a="dbTeam" data-k="${esc(t.key)}" class="${team&&t.key===team.key?'on':''}" title="战力 ${Math.round(teamOvr(t.key))}">${esc(t.short||t.key)} <small class="db-tovr">${Math.round(teamOvr(t.key))}</small></a>`).join('')}</nav>`
    : '<p class="muted">该赛区暂无战队。</p>';
  let body = '';
  if(team){
    const { slots, subs } = dbSquad(team);
    const head = '<tr><th>位置</th><th>选手</th><th>能力</th><th>状态/心态</th><th></th></tr>';
    body = `<h3>${esc(team.name||team.short||team.key)} ${team.cn?`<small>${esc(team.cn)}</small>`:''} <span class="db-ovr">战力 ${ovrBadge(teamOvr(team.key))}</span></h3>
      <h4>首发</h4>
      <table class="tbl db-tbl">${head}${slots.map(({r,p})=>p
        ? dbRow(p, `<span class="tagon">首发·${ROLE_CN[r]}</span>`, p.role!==r)
        : `<tr><td><span class="tagon">首发·${ROLE_CN[r]}</span></td><td colspan="4"><em class="muted">空缺</em></td></tr>`).join('')}</table>
      <h4>替补</h4>
      ${subs.length ? `<table class="tbl db-tbl">${head}${subs.map(p=>dbRow(p, `<span class="tagoff">替补</span> ${ROLE_CN[p.role]||esc(p.role||'')}`, false)).join('')}</table>` : '<p class="muted">暂无替补。</p>'}
      ${honorWallHtml(team.key)}`;
  }
  return `<section class="card"><h2>资料库</h2>${regionNav}${teamNav}${body}</section>`;
};
function dbPlayerModal(pid, opts={}){
  return () => {
    const p = P(pid);
    const t = p && p.team ? T(p.team) : null;
    // 自由球员（无战队）也可查看；有战队时须仍在该队名单中
    if(!p || p.retired || (p.team && (!t || !(t.roster||[]).includes(pid)))) return `<h3>资料库</h3><p class="muted">该选手已不在此战队名单中。</p><div class="btns"><button class="btn ghost" data-a="closeModal">关闭</button></div>`;
    const slot = t ? ROLES.find(r=>(t.lineup||{})[r]===pid) : null;
    const bd = t ? playerTeamBond(p) : null;
    const regional = regionalTagsHtml(p);
    const kv = (k, v) => `<tr><th>${k}</th><td>${v}</td></tr>`;
    const pool = poolChipsHtml(p, {val:true});
    const dl = ratingDeltaHtml(p);
    const manage = opts.manage && t && t.key===S.user;
    const market = opts.market && p.team!==S.user ? marketActHtml(p) : '';
    const rar = rarityOfP(p);
    const honors = playerHonorsHtml(p);
    return `<div class="pcard rar-${rar.k}"><span class="pcard-rar">${rar.n}</span>
      <div class="pcard-hd">${playerAvatar(p,'lg')}<div>
      <h3>${esc(playerTag(p))} <small>${esc(p.name||'')}</small></h3>
      <p>${t ? `${teamTag(t.key)} ${slot?`<span class="tagon">首发·${ROLE_CN[slot]}</span>`:'<span class="tagoff">替补</span>'}${slot&&p.role!==slot?' <em class="muted">非本位</em>':''}` : '<span class="tagoff">自由球员</span>'}</p></div></div>
      ${attrPanelHtml(p)}
      <table class="tbl db-kv">
        ${kv('位置', ROLE_CN[p.role]||esc(p.role||''))}
        ${kv('国籍', esc(p.nat||'—')+(isForeign(p)?'<small class="fx">外援</small>':''))}
        ${kv('年龄', p.age!=null?p.age:'—')}
        ${kv('能力', ovrBadge(p.rating||0)+(dl?` <span class="rs-dl">${dl}</span>`:''))}
        ${kv('潜力', p.pot!=null?p.pot:'—')}
        ${kv('生涯', `<span title="按真实生涯长度设定：长青衰退晚、掉得慢，早衰反之">${longevityLabel(p)}</span>`)}
        ${kv('当前状态', formChip(p,true))}
        ${kv('当前心态', mentalChip(p,true))}
        ${kv('特质', traitChips(p)||'<small class="muted">—</small>')}
        ${regional?kv('赛区标签', regional):''}
        ${honors?kv('荣誉', honors):''}
        ${t?kv('默契', `<span class="bd-val ${bondCls(bd)}">${bd}</span> <small class="muted">与其余首发队友的平均羁绊</small>`):''}
        ${playerMatesHtml(p)}
        ${kv('身价', fmtMoney(playerValue(p)))}
        ${kv('年薪', fmtMoney(p.salary||0))}
        ${kv('合同至', p.contract!=null?p.contract:'—')}
        ${kv('英雄池', pool?`<span class="pool">${pool}</span>`:'<small class="muted">—</small>')}
      </table></div>
      <div class="btns">${manage?rosterActsHtml(p, slot, transferWindowOpen()):''}${market}<button class="btn ghost" data-a="closeModal">关闭</button></div>`;
  };
}
// 资料卡上的报价/签约按钮：与转会表同一套条件（窗口开放、非季中非卖）
function marketActHtml(p){
  if(!transferWindowOpen()) return '<span class="muted">转会窗口关闭，仅可浏览</span>';
  if(p.team && isUntouchable(p)) return `<span class="nft-tag">${ico('lock')} 季中非卖</span>`;
  return `<button class="btn" data-a="offer" data-p="${esc(p.pid)}">${p.team?'报价':'签约'}</button>`;
}
// 赛区表现（引擎接口 playerRegionalTags，edge 为百分点）：没有数据时不显示
function regionalTagsHtml(p){
  if(typeof playerRegionalTags!=='function') return '';
  let tags;
  try{ tags = playerRegionalTags(p); }catch(e){ return ''; }
  if(!Array.isArray(tags)) return '';
  tags = tags.filter(t=>t && t.active!==false);
  if(!tags.length) return '';
  return tags.map(t=>{
    const edge = Number(t && t.edge) || 0;
    const games = Number(t && t.games) || 0;
    const cls = edge>0 ? 'up' : edge<0 ? 'dn' : '';
    const pts = `${edge>0?'+':''}${Math.round(edge*10)/10}`;
    return `<span class="rg-tag ${cls}" data-tip-title="外战标签 · ${esc(t.label||t.region||'')}" data-tip="国际赛对阵 ${esc(t.region||'')} 赛区：${edge<0?'低于':'高于'}赛前预期 ${Math.abs(Math.round(edge*10)/10)} 个百分点，样本 ${games} 局">${esc(t.label||t.region||'')} <b>${pts}%</b> <small>${games} 局</small></span>`;
  }).join(' ');
}
// 选手荣誉（引擎接口 playerHonors）：逐条列出 FMVP 与冠军（赛事＋年份＋当时战队），以及单局 MVP 次数
function playerHonorsHtml(p){
  if(typeof playerHonors!=='function') return '';
  let h;
  try{ h = playerHonors(p); }catch(e){ return ''; }
  if(!h) return '';
  const fm = Array.isArray(h.fmvp) ? h.fmvp : [], ti = Array.isArray(h.titles) ? h.titles : [];
  const mvp = Number(h.mvp) || 0;
  if(!fm.length && !ti.length && !mvp) return '<small class="muted">暂无</small>';
  const item = x => `<li>${esc(x.name || `${x.year||''} ${x.ev||''}`)}${x.team&&T(x.team)?` <small class="muted">${esc(T(x.team).short||x.team)}</small>`:''}</li>`;
  const sec = (cls, lbl, arr) => arr.length ? `<div class="ph-sec ${cls}"><b>${lbl} ×${arr.length}</b><ul>${arr.map(item).join('')}</ul></div>` : '';
  return `<div class="ph">${sec('ph-fmvp', '🏅 FMVP', fm)}${sec('ph-title', '🏆 冠军', ti)}${mvp?`<div class="ph-sec"><b>单局 MVP</b> <span>${mvp} 次</span></div>`:''}</div>`;
}
// 战队荣誉列表：优先用引擎 teamHonors；引擎未提供时从 S.honors 读取（兼容旧格式 {year, worlds, runner}）
function teamHonorList(key){
  if(typeof teamHonors==='function'){
    try{ const r = teamHonors(key); if(Array.isArray(r)) return r; }catch(e){}
  }
  const out = [];
  for(const h of (S.honors||[])){
    if(!h) continue;
    const champ = h.champ || h.worlds, ev = h.ev || (h.worlds ? 'worlds' : '');
    const name = h.name || `${h.year||''} ${(EVENT_INFO[ev]&&EVENT_INFO[ev].name)||ev}`;
    if(champ===key) out.push({year:h.year, ev, name, place:1, fmvpTag:h.fmvpTag||null});
    else if(h.runner===key) out.push({year:h.year, ev, name, place:2, fmvpTag:null});
  }
  return out.sort((a,b)=>(b.year||0)-(a.year||0));
}
// ================= 历届世界赛冠军榜（存档开始前的年份用真实历史补全） =================
const REAL_WORLDS = [
  [2011,'Fnatic','EU','against All authority'],
  [2012,'台北暗杀星 TPA','LMS','Azubu Frost'],
  [2013,'SK Telecom T1','LCK','皇族 Royal Club'],
  [2014,'Samsung White','LCK','星辰皇族 Star Horn Royal Club'],
  [2015,'SK Telecom T1','LCK','KOO Tigers'],
  [2016,'SK Telecom T1','LCK','Samsung Galaxy'],
  [2017,'Samsung Galaxy','LCK','SK Telecom T1'],
  [2018,'Invictus Gaming IG','LPL','Fnatic'],
  [2019,'FunPlus Phoenix FPX','LPL','G2 Esports'],
  [2020,'DAMWON Gaming','LCK','苏宁 Suning'],
  [2021,'EDward Gaming EDG','LPL','DWG KIA'],
  [2022,'DRX','LCK','T1'],
  [2023,'T1','LCK','微博 Weibo Gaming'],
  [2024,'T1','LCK','Bilibili Gaming BLG'],
  [2025,'T1','LCK','KT Rolster'],
];
function saveStartYear(){
  if(S.classic && S.classic.start) return S.classic.start;
  const ys=(S.history||[]).map(h=>h.year).concat((S.honors||[]).map(h=>h&&h.year).filter(Boolean));
  return Math.min(2026, S.year, ...ys);
}
function worldsHistoryHtml(){
  const start=saveStartYear();
  const game=(S.honors||[]).filter(h=>h && h.ev==='worlds' && h.champ).sort((a,b)=>b.year-a.year);
  const gameYears=new Set(game.map(h=>h.year));
  const plTag=id=>{ const p=P(id); return p?`<a class="wh-pl" data-a="dbPlayer" data-p="${esc(id)}">${esc(playerTag(p))}</a>`:''; };
  const rows=game.map(h=>`<tr><td class="wh-y">${h.year}</td><td>${ico('trophy','gold')} ${teamTag(h.champ)}</td><td>${h.runner?teamTag(h.runner):'—'}</td><td>${h.fmvp&&P(h.fmvp)?plTag(h.fmvp):h.fmvpTag?esc(h.fmvpTag):'—'}</td><td class="wh-roster">${(h.champRoster||[]).map(plTag).filter(Boolean).join(' · ')||'—'}</td></tr>`);
  const real=REAL_WORLDS.filter(([y])=>y<start && !gameYears.has(y)).sort((a,b)=>b[0]-a[0])
    .map(([y,c,r,ru])=>`<tr class="wh-real"><td class="wh-y">${y}</td><td>${ico('trophy','gold')} <b>${esc(c)}</b> <small class="muted">${esc(r)}</small></td><td>${esc(ru)}</td><td>—</td><td><span class="wh-badge">真实历史</span></td></tr>`);
  const champCount={};
  game.forEach(h=>{ champCount[h.champ]=(champCount[h.champ]||0)+1; });
  const top=Object.entries(champCount).sort((a,b)=>b[1]-a[1]).slice(0,5);
  return `<h2>${ico('trophy','gold')} 历届全球总决赛冠军</h2>
    <p class="muted">${start} 赛季起为本存档实际打出的结果；更早的年份为现实世界的历届冠军。点击战队名可查看战队资料卡。</p>
    ${top.length?`<div class="wh-top">${top.map(([k,n])=>`<span class="wh-topi">${teamTag(k)} <b>${n}</b> 冠</span>`).join('')}</div>`:''}
    ${rows.length||real.length?`<table class="tbl wh-tbl"><tr><th>年份</th><th>冠军</th><th>亚军</th><th>FMVP</th><th>冠军首发</th></tr>${rows.join('')}${real.join('')}</table>`:'<p class="muted">还没有世界赛冠军记录。</p>'}`;
}

// ================= 战队资料卡与羁绊词条 =================
function bondTagsHtml(key, opts={}){
  const bt = typeof teamBondTags==='function' ? teamBondTags(key) : {tags:[]};
  if(!bt.tags.length) return opts.full ? '<p class="muted bt-none">首发中还没有同队满 1 年的搭档，暂无羁绊词条。</p>' : '';
  return `<div class="bt-row">${bt.tags.map(t=>`<span class="bt-tag bt-${t.key}" data-tip-title="羁绊 · ${esc(t.label)}" data-tip="${esc(t.desc)}">${ico('chem')} <b>${esc(t.label)}</b>${opts.full?` <small>${t.members.map(esc).join(' · ')}</small>`:''}</span>`).join('')}</div>
    ${opts.full?`<ul class="bt-desc">${bt.tags.map(t=>`<li><b>${esc(t.label)}</b>：${esc(t.desc)}</li>`).join('')}</ul>`:''}`;
}
function playerMatesHtml(p){
  if(typeof playerMateTags!=='function') return '';
  const ms=playerMateTags(p.pid);
  if(!ms.length) return '';
  const fmtY=y=>Number.isInteger(y)?`${y}`:y.toFixed(1);
  const li=ms.map(m=>m.split
    ? `<li class="pm-split"><a data-a="dbPlayer" data-p="${esc(m.pid)}">${esc(m.tag)}</a> <small>前搭档 · 同队 ${fmtY(m.years)} 年 · ${esc(m.expiry)}</small></li>`
    : `<li><a data-a="dbPlayer" data-p="${esc(m.pid)}">${esc(m.tag)}</a> <small>同队首发 ${fmtY(m.years)} 年</small></li>`).join('');
  return `<tr><th>搭档</th><td><ul class="pm-list">${li}</ul><small class="muted">同队首发满 1 年可形成羁绊词条；转会后一起到新队仍有效，拆散半年后过期。</small></td></tr>`;
}
function teamCardModal(key){
  return () => {
    const t=T(key);
    if(!t) return `<h3>战队资料卡</h3><p class="muted">该战队不存在。</p><div class="btns"><button class="btn ghost" data-a="closeModal">关闭</button></div>`;
    const { slots, subs } = dbSquad(t);
    const chem = teamChemistry(key);
    const pl = p => `<a class="tc-p" data-a="dbPlayer" data-p="${esc(p.pid)}">${esc(playerTag(p))}</a>`;
    const starterRows = slots.map(({r,p})=>`<tr><td><span class="tagon">${ROLE_CN[r]}</span></td><td>${p?pl(p):'<em class="muted">空缺</em>'}</td><td>${p?ovrBadge(p.rating||0):''}</td><td>${p?esc(p.nat||''):''}</td><td>${p&&p.age!=null?p.age+' 岁':''}</td></tr>`).join('');
    const coach = key===S.user ? '<span class="tagon">我的战队</span>' : '';
    return `<div class="team-card">
      <h3>${esc(t.name||t.short||key)} ${t.cn?`<small>${esc(t.cn)}</small>`:''} ${coach}</h3>
      <p>${esc(t.region||'')} · 战力 ${ovrBadge(teamOvr(key))} · 团队化学反应 <span class="chem-pill ${chem.cls}">${ico('chem')} <b>${chem.score}</b> ${chem.label}</span>${t.budget!=null?` · 预算 ${fmtMoney(t.budget)}`:''}</p>
      <h4>羁绊词条</h4>
      ${bondTagsHtml(key,{full:true})}
      <h4>首发</h4>
      <table class="tbl tc-tbl">${starterRows}</table>
      <h4>替补 <small class="muted">${subs.length} 人</small></h4>
      ${subs.length?`<p class="tc-subs">${subs.map(p=>`${pl(p)} <small class="muted">${ROLE_CN[p.role]||''}</small>`).join('　')}</p>`:'<p class="muted">暂无替补。</p>'}
      ${honorWallHtml(key)}
      </div><div class="btns"><button class="btn ghost" data-a="closeModal">关闭</button></div>`;
  };
}

// 荣誉墙：冠军为奖杯牌，亚军为小号银牌
function honorWallHtml(key){
  const hs = teamHonorList(key);
  const wins = hs.filter(h=>h.place===1), runs = hs.filter(h=>h.place===2);
  const body = hs.length
    ? `${wins.length?`<div class="hw-grid">${wins.map(h=>`<div class="hw-cup ${h.ev==='worlds'?'worlds':h.ev==='league'||/^(lpl|lec)_/.test(h.ev||'')?'league':'intl'}">${ico('trophy','gold')}<b>${esc(h.name||'')}</b>${h.fmvpTag?`<small>FMVP ${esc(h.fmvpTag)}</small>`:''}</div>`).join('')}</div>`:''}
      ${runs.length?`<div class="hw-runs"><span class="muted">亚军</span>${runs.map(h=>`<span class="hw-run">🥈 ${esc(h.name||'')}</span>`).join('')}</div>`:''}`
    : `<p class="muted">${key===S.user?'荣誉墙还是空的，去拿下第一座奖杯吧。':'暂无荣誉。'}</p>`;
  return `<div class="honor-wall"><h4>${ico('trophy','gold')} 荣誉墙 ${wins.length?`<small>${wins.length} 冠</small>`:''}</h4>${body}</div>`;
}

// ================= 比赛（1v1 选边赛 + LoL 海克斯风格 BP）界面 =================
function needsSolo1v1(M){
  // 仅在每个系列赛首局开赛前打 1v1 决定选边；之后 BO3/BO5 每打完一把均由上一局输方直接选边
  return M.games.length === 0;
}
function enterNextGamePhase(M){
  const m = M.item.m, me = M.me, op = me==='A'?'B':'A';
  stopBpClock();
  M.draft = null; M.sel = null; M.roleSel = null; M.swapFrom = null;
  M.solo = null; M.soloAiBlue = null; Watch.stop();
  if(needsSolo1v1(M)){
    const myTeamKey = m[me==='A'?'a':'b'];
    const def = defaultSoloPick(myTeamKey);
    M.soloMyRole = def.role;
    M.soloMyChamp = def.champ;
    M.phase = 'solo_pick';
    return;
  }
  // 非 1v1 局：由上一局败者选边（无论我方还是对手选边，均停在赛前准备页，玩家可先暂离回主页，确认进入 BP 后才锁定）
  M.aiChosenBlue = null; M.aiChosenSide = null;
  if(M.chooser === me){
    M.phase = 'choose';
  } else {
    const opSide = aiChooseSide(m[op==='A'?'a':'b'], m[me==='A'?'a':'b'], M.locked, matchCtx(M).gameSeed);
    const blue = opSide === 'blue' ? op : me;
    M.aiChosenBlue = blue;
    M.aiChosenSide = opSide;
    M.phase = 'choose';
  }
}
function canSuspendMatch(M){
  if(!M) return false;
  if(M.phase === 'solo_pick') return true;
  if(M.phase === 'solo_watch' && !!M.solo) return true;
  if(M.phase === 'choose') return true;
  if(M.phase === 'result'){
    const need = Math.ceil((M.item?.m?.bo || 1)/2);
    return Math.max(M.wa, M.wb) < need;
  }
  return false;
}
function beginUserMatch(item){
  const m=item.m; const me = m.a===S.user?'A':'B';
  UI.match = {
    item, me, wa:0, wb:0, games:[], locked:[],
    chooser: null,
    phase:'solo_pick', draft:null,
    solo:null, pendingSolo:null, soloMyRole:null, soloMyChamp:null, soloAiBlue:null,
    sel:null, roleSel:null, swapFrom:null,
    filter:'ALL', q:'', onlyAvail:false, showLocked:false, clock:30
  };
  matchCtx(UI.match);   // 开赛即初始化系列赛种子与系列赛状态，手玩与快进共用同一随机流
  enterNextGamePhase(UI.match);
  render();
}
// 本局比赛场合：国际赛 / 淘汰赛 / 决胜局（影响选手心态发挥）
function matchCtx(M){
  const m = M.item.m;
  if(!m.ctx) m.ctx = findMatchCtx(m) || {intl:false, ko:false};
  ensureSeriesForm(m.ctx);
  return seriesGameContext(m,M.wa,M.wb,M.games.length);
}
// 系列赛首局 1v1 的种子（与后端 simSeries 一致，gameIndex = -1）
function soloSimOpts(M){
  const ctx = matchCtx(M);
  return typeof seriesSimulationSeed==='function' ? {record:true, seed:seriesSimulationSeed(ctx,-1)} : {record:true};
}
function setDraftCtx(M, d){ d.ctx = matchCtx(M); return d; }
// 回放：1v1 录像在下一局 5v5 时一起存
function soloReplayData(res){
  if(!res || !res.rec) return null;
  const meta = s => ({ tag:res[s].tag, champ:res[s].champ, cn:CH[res[s].champ]?CH[res[s].champ].cn:'', role:res[s].role, sum2:res[s].sum2, items:res[s].items.slice() });
  return { rec:res.rec, meta:{A:meta('A'), B:meta('B')}, log:res.log.map(x=>({t:x.t, sec:x.sec, side:x.side, tag:x.tag, text:x.text, hl:x.hl})), winner:res.winner, winReason:res.winReason, teamA:res.teamA, teamB:res.teamB };
}
function storeUserReplay(M, g){
  const m = M.item.m;
  const entry = { y:S.year, ev:(curEvent()||{}).type||'', label:m.label, a:m.a, b:m.b, gi:M.games.length+1, w:g.w, kA:g.kA, kB:g.kB, dur:g.dur,
    mvpTag:g.mvpTag, blue:g.blue, rec:g.rec||null, solo:M.pendingSolo||null, kept:false,
    // 录像被裁剪后仍保留：每名选手 [选手, 英雄, 击杀, 死亡, 助攻]
    pl:{A:(g.sa||[]).map(x=>[x.tag, x.c, x.k, x.d, x.a]), B:(g.sb||[]).map(x=>[x.tag, x.c, x.k, x.d, x.a])} };
  g.rid = pushReplay(entry);
  delete g.rec;
  M.pendingSolo = null;
}
function setupDraft(blue){
  const M=UI.match;
  Watch.stop();
  clearBpSplash();
  M.draft = newDraft(M.item.m.a, M.item.m.b, blue, M.locked);
  setDraftCtx(M, M.draft);
  M.phase = 'draft'; M.sel = null; M.roleSel = null; M.swapFrom = null; M._lastPh = -1;
  cancelAiDraft();
  queueAI();
}

// 英雄角标含义解析（用于桌面端悬停浮层 & 手机端点击详情，不带括号数字）
const TAG_CN = {engage:'开团',poke:'消耗',pick:'抓单',scale:'后期',protect:'保护',split:'分推',early:'前期'};
const DMG_CN = {AD:'物理伤害',AP:'法术伤害',MIX:'混合伤害'};
function champBadgeInfo(d, M, k){
  const ch = CH[k]; if(!ch) return { badges:[], metaText:'' };
  const opp = M.me==='A'?'B':'A';
  const myLu = lineupMap(d[M.me]), oppLu = lineupMap(d[opp]);
  const badges = [];
  if((S.meta[k]||0) >= 2) badges.push({ icon:ico('flame','c-t0'), cls:'t0', text:'版本 T0 强势英雄，当前版本强度极高' });
  else if((S.meta[k]||0) === 1) badges.push({ icon:ico('up','c-t1'), cls:'t1', text:'版本 T1 热门英雄，版本契合度良好' });
  for(const r of ROLES){
    if(d.picks[M.me][r]) continue;
    const p = myLu[r]; if(!p) continue;
    const ti = proTier(p, k);
    if(ti.tier >= 2){
      const pIco = ti.tier>=4 ? ico('crown','c-gold') : ti.tier===3 ? ico('pick','c-teal') : ico('bolt','c-ice');
      badges.push({ icon: pIco, cls:'mine', text:`我方 ${ROLE_CN[r]} ${playerTag(p)} · ${ti.name}英雄` });
    }
  }
  for(const r of ROLES){
    if(d.picks[opp][r]) continue;
    const p = oppLu[r]; if(!p) continue;
    const pv = champProfVal(p, k);
    const ti = proTier(p, k, pv);
    if(ti.tier >= 4 || (ti.tier >= 3 && pv >= 80)){
      badges.push({ icon:ico('warn','c-red'), cls:'opp', text:`对手 ${ROLE_CN[r]} ${playerTag(p)} 的${ti.tier>=4?'招牌':'拿手'}英雄，建议针对` });
    }
  }
  const metaText = `${ch.roles.map(r=>ROLE_CN[r]).join(' / ')} · ${DMG_CN[ch.dmg]||ch.dmg} · ${ch.tags.map(t=>TAG_CN[t]||t).join(' / ')}`;
  return { badges, metaText };
}
// 推进 BP：玩家回合按设置时限开时钟；对手回合排一个绑定 match + draft + step 的思考计时，同一步重复调用只保留一个
function queueAI(){
  const M=UI.match; if(!M||M.phase!=='draft'||!M.draft){ cancelAiDraft(); return; }
  const d=M.draft, cur=draftSide(d);
  if(!cur){ stopBpClock(); M.phase='ready'; M.sel=null; render(); return; }
  if(cur.side===M.me){ cancelAiDraft(); resetBpClock(); return; }
  const k=_aiDraftKey;
  if(_aiDraftTimer && k && k.M===M && k.d===d && k.step===d.step) return;
  cancelAiDraft();
  const step=d.step, ms=aiDraftWaitMs();
  resetBpClock(Math.ceil(ms/1000), true);
  const key={M, d, step};
  _aiDraftKey=key;
  _aiDraftTimer=setTimeout(()=>{
    if(_aiDraftKey!==key) return;
    _aiDraftTimer=null; _aiDraftKey=null;
    runAiDraftStep(M, d, step);
  }, ms);
}
function aiDraftChoice(d, deep){
  if(deep){ try{
    const level=aiBpLevel();
    const ch=(level!=='hard' && typeof aiChooseLevel==='function') ? aiChooseLevel(d, level) : aiChoose(d, {lookahead:true});
    if(ch && ch.c) return ch; }catch(e){ if(typeof console!=='undefined') console.warn('[BP] 深思考选择失败，改用常规选择', e); } }
  return aiChoose(d);
}
function runAiDraftStep(M, d, step){
  if(UI.match!==M || M.phase!=='draft' || M.draft!==d || d.step!==step) return;
  const cur=draftSide(d);
  if(!cur || cur.side===M.me) return;
  let ch=aiDraftChoice(d, true);
  let ok=!!(ch && ch.c) && draftAct(d, ch.c, ch.role, ch.offrole);
  if(!ok){ ch=aiDraftChoice(d, false); ok=!!(ch && ch.c) && draftAct(d, ch.c, ch.role, ch.offrole); }
  if(!ok){ if(typeof console!=='undefined') console.warn('[BP] 对手无法完成本步', step); return; }
  if(cur.kind==='pick') optimizeAiFlex(d, cur.side);
  triggerLockFlash(cur.kind, ch.c);
  queueAI();
  render();
}

// 计算当前 4 阶段索引（0=Ban1, 1=Pick1, 2=Ban2, 3=Pick2, 4=Done）
function draftPhaseIndex(step){
  if(step<6) return 0;
  if(step<12) return 1;
  if(step<16) return 2;
  if(step<20) return 3;
  return 4;
}

// 渲染单侧（蓝方左 / 红方右）5 个独立 Ban 槽（按 3 + 2 分组）
function renderBanRow(d, side, cur, isBlue){
  const bans = d.bans[side];
  const isMyBanTurn = cur && cur.kind==='ban' && cur.side===side;
  const activeIdx = isMyBanTurn ? bans.length : -1;
  const slotHtml = i => {
    const c = bans[i];
    const active = i === activeIdx;
    return `<div class="ban-slot ${c?'filled':''} ${active?'pulsing':''}" title="${c?esc(champName(c)):'待禁用'}">
      ${c ? `${champAvatar(c,'sm')}<div class="ban-slash"></div><span class="ban-lbl">${esc(champName(c))}</span>`
          : `<span class="ban-empty">${active?'BAN':(i+1)}</span>`}
    </div>`;
  };
  const group1 = `<div class="ban-grp">${[0,1,2].map(slotHtml).join('')}</div>`;
  const group2 = `<div class="ban-grp">${[3,4].map(slotHtml).join('')}</div>`;
  // 蓝方从左到右 1-2-3 | 4-5；红方镜像 5-4 | 3-2-1 贴近 LoL 原生对称
  return `<div class="ban-side ${isBlue?'blue':'red'} ${isMyBanTurn?'turn-ban':''}">
    ${isBlue ? `${group1}<i class="ban-sep"></i>${group2}` : `<div class="ban-grp">${[4,3].map(slotHtml).join('')}</div><i class="ban-sep"></i><div class="ban-grp">${[2,1,0].map(slotHtml).join('')}</div>`}
  </div>`;
}

// 渲染单侧（蓝方左 / 红方右）5 个大号 Pick 槽位 + 实时阵容情报
function renderSideColumn(M, d, side, cur, isBlue){
  const key = d[side];
  const lu = lineupMap(key);
  const isMe = side === M.me;
  const isMyPickTurn = cur && cur.kind==='pick' && cur.side===side;
  const canSwap = isMe && (M.phase==='draft' || M.phase==='ready') && Object.keys(d.picks[side]).length>=1;

  // 若轮到我 Pick 且已选中英雄，提前算出将落入哪个目标槽位做实时预览！
  let previewRole = null;
  if(isMe && isMyPickTurn && M.sel){
    const chk = canPickChamp(d, side, M.sel);
    if(chk.ok){
      previewRole = (M.roleSel && chk.openRoles.includes(M.roleSel)) ? M.roleSel : bestRoleFor(d, side, M.sel, chk.offrole);
    }
  } else if(isMyPickTurn){
    // 对手或未选中时，高亮第一个空缺位置作为视觉提示
    previewRole = openRolesFor(d, side)[0] || null;
  }

  const slotsHtml = ROLES.map(r=>{
    const p = lu[r];
    const c = d.picks[side][r];
    const isPreview = !c && isMyPickTurn && r===previewRole;
    const isSwapSrc = isMe && M.swapFrom===r;
    const isSwapTarget = isMe && M.swapFrom && M.swapFrom!==r;
    const pv = c ? champProfVal(p, c) : 0;
    const ti = c ? proTier(p, c, pv) : null;
    const offRole = c && !CH[c].roles.includes(r);
    const okKind = offRole ? offRoleKind(c, r).kind : 'native';
    const fitTag = !c ? '' : offRole
      ? (okKind!=='mismatch' ? `<span class="fit-badge flex">奇招·${ti.name}</span>` : `<span class="fit-badge bad">跨位·${ti.name}</span>`)
      : `<span class="fit-badge ${ti.tier>=4?'sig':ti.tier>=2?'ok':ti.tier===1?'fam':'low'}">${ti.name}</span>`;
    const swapAttr = canSwap && (c || M.swapFrom) ? `data-a="dSwap" data-r="${r}"` : '';
    const fT = p ? formTier(p) : 0, mT = p ? mentalTier(p) : 0;
    const trList = p ? playerTraits(p).tags.map(x=>x.t) : [];
    const hoverInfo = p ? `${playerTag(p)} · 状态:${FORM_TIERS[fT+2]} · 心态:${MENTAL_TIERS[mT+2]}${trList.length?' · 特质:'+trList.join('/'):''}${canSwap?'（点击可摇摆换位）':''}` : '';
    // BP 内选手槽位极简状态提示（仅高/低异常状态显示小圆点，完整状态/心态/特质悬停可见，避免堆叠冗杂）
    const miniDot = !p ? '' : fT>=2 ? `<i class="st-dot hot" data-tip="${esc(hoverInfo)}"></i>` : fT<=-2 ? `<i class="st-dot cold" data-tip="${esc(hoverInfo)}"></i>` : mT<=-2 ? `<i class="st-dot tilt" data-tip="${esc(hoverInfo)}"></i>` : '';

    return `<div class="pk-slot ${c?'locked':''} ${isPreview?'picking':''} ${isSwapSrc?'swap-src':''} ${isSwapTarget?'swap-dst':''} ${canSwap&&(c||M.swapFrom)?'swappable':''}" ${swapAttr} data-tip="${esc(hoverInfo)}">
      <div class="pk-ava-wrap">
        ${c ? champAvatar(c,'sm')
            : (isPreview && isMe && M.sel) ? `${champAvatar(M.sel,'sm preview')}<span class="preview-tag">预选</span>`
            : `<div class="c-ava empty sm"><span class="role-ico">${ROLE_SVG[r]}</span></div>`}
      </div>
      <div class="pk-meta">
        <div class="pk-top">
          <span class="pk-role">${ROLE_SVG[r]}</span>
          <b class="pk-player">${p?esc(playerTag(p)):'—'}</b>
          ${miniDot}
          ${p?`<span class="pk-ovr">${Math.round(effRating(p,r))}</span>`:''}
        </div>
        <div class="pk-bot">
          ${c ? `<span class="pk-champ">${esc(champName(c))}</span>${fitTag}`
              : (isPreview && isMe && M.sel) ? `<span class="pk-champ preview-txt">${esc(champName(M.sel))}...</span>`
              : isPreview ? `<span class="pk-waiting">正在选择…</span>`
              : `<span class="pk-idle">等待选人</span>`}
        </div>
      </div>
      ${isSwapSrc?'<span class="swap-pill">换位中</span>':''}
    </div>`;
  }).join('');

  // 实时阵容构成情报
  const pickedList = Object.values(d.picks[side]).filter(Boolean);
  const ci = compInfo(pickedList);
  const chem = teamChemistry(key);
  const totalDmg = Math.max(1, ci.ad + ci.ap);
  const adPct = pickedList.length ? Math.round(ci.ad/totalDmg*100) : 50;
  const apPct = 100 - adPct;

  return `<aside class="hex-side ${isBlue?'blue':'red'} ${cur&&cur.side===side?(cur.kind==='ban'?'active-ban':'active-pick'):''}">
    <div class="side-head">
      <div class="side-id">
        <span class="side-badge ${isBlue?'blue':'red'}">${isBlue?'蓝方':'红方'}</span>
        <span class="ord-badge">${d.first===side?'先手':'后手'}</span>
        <span class="chem-mini ${chem.cls}" title="团队化学反应：${chem.label}">${ico('chem')}${chem.score}</span>
      </div>
      <div class="side-team">${teamTag(key)} ${isMe?'<em class="me-pill">我方</em>':''}</div>
    </div>
    <div class="pk-list">${slotsHtml}</div>
    <div class="side-intel">
      <div class="intel-row">
        <span>伤害分布</span>
        <span><b class="c-ad">AD ${adPct}%</b> / <b class="c-ap">AP ${apPct}%</b></span>
      </div>
      <div class="dmg-bar"><i class="ad" style="width:${adPct}%"></i><i class="ap" style="width:${apPct}%"></i></div>
      <div class="intel-tags">
        ${pickedList.length?`<span class="style-chip">${STYLE_CN[ci.style]}阵</span>`:''}
        ${ci.notes.slice(0,2).map(n=>`<span class="note-chip ${/缺乏|纯/.test(n)?'warn':''}">${esc(n)}</span>`).join('')}
      </div>
      ${canSwap?`<div class="swap-hint">${M.swapFrom?`已选中 <b>${ROLE_CN[M.swapFrom]}</b>，点另一槽位互换`:`${ico('transfer')} 点己方槽位可摇摆换位`}</div>`:''}
    </div>
  </aside>`;
}

// BP 实时面板：只展示后端 draftFeedback 的结论（胜率 / 最近一步变化 / 双方关键优劣），UI 不自行算分
function bpFeedbackData(M, d, cur){
  if(!d || typeof draftFeedback!=='function') return null;
  const myTurn = cur && cur.side===M.me;
  let fb = null, preview = false;
  try{
    if(myTurn && M.sel && CH[M.sel] && !unavailable(d).has(M.sel)){
      let role = null, ok = true;
      if(cur.kind==='pick'){
        const chk = canPickChamp(d, M.me, M.sel);
        ok = chk.ok;
        // 与「确认选择」落位规则一致：手动指定位置优先，否则按最佳位置
        if(ok) role = (M.roleSel && chk.openRoles.includes(M.roleSel)) ? M.roleSel : bestRoleFor(d, M.me, M.sel, chk.offrole);
      }
      if(ok){
        fb = draftFeedback(d, M.sel, role);
        preview = !!(fb && fb.last && fb.last.champ===M.sel && fb.last.kind===cur.kind && fb.last.side===cur.side);
        if(!preview) fb = null;
      }
    }
    if(!fb) fb = draftFeedback(d);
  }catch(e){ return null; }
  if(!fb || !Number.isFinite(Number(fb.pA))) return null;
  return { fb, preview };
}
function fbNotes(side){
  const s = side || {};
  return { adv:(Array.isArray(s.advantages)?s.advantages:[]).filter(Boolean), risk:(Array.isArray(s.risks)?s.risks:[]).filter(Boolean) };
}
function bpFeedbackHtml(M, d, cur, leftSide){
  const res = bpFeedbackData(M, d, cur); if(!res) return '';
  const { fb, preview } = res;
  const rightSide = leftSide==='A' ? 'B' : 'A';
  const pA = clamp(Number(fb.pA), 0, 1);
  const leftP = Math.round((leftSide==='A' ? pA : 1-pA)*100), rightP = 100-leftP;
  const myD = (Number(fb.deltaA)||0) * (M.me==='A' ? 1 : -1) * 100;
  const last = fb.last && fb.last.champ ? fb.last : null;
  const who = s => s===M.me ? '我方' : '对手';
  const act = k => k==='ban' ? '禁用' : '选择';
  let lastTxt, dTxt = '';
  if(last){
    lastTxt = preview ? `若${act(last.kind)}「${esc(champName(last.champ))}」` : `${who(last.side)}${act(last.kind)}「${esc(champName(last.champ))}」`;
    if(Math.abs(myD) < 0.05) dTxt = `<span class="fb-d flat">胜率无变化${last.kind==='ban' && fb.banReason ? ` · ${esc(fb.banReason)}` : ''}</span>`;
    else dTxt = `<span class="fb-d ${myD>0?'up':'dn'}">我方胜率 ${myD>0?'+':''}${myD.toFixed(1)}%</span>`;
  } else lastTxt = '尚未选禁：按双方首发与先手的初始预测';
  const sideHtml = (side, isBlue) => {
    const n = fbNotes(fb[side]);
    const chips = [...n.adv.slice(0,3).map(t=>`<span class="fb-chip adv">${esc(t)}</span>`), ...n.risk.slice(0,2).map(t=>`<span class="fb-chip risk">${esc(t)}</span>`)];
    return `<div class="fb-side ${isBlue?'blue':'red'}"><b>${isBlue?'蓝方':'红方'} ${esc((T(d[side])||{}).short||d[side]||'')}${side===M.me?' <em>我方</em>':''}</b>${chips.length?chips.join(''):'<span class="fb-none">暂无明显优劣</span>'}</div>`;
  };
  return `<div class="bp-fb ${preview?'is-preview':''}">
    <div class="fb-hd">
      <span class="fb-st ${preview?'pv':'now'}">${preview?'选择预览':'实时'}</span>
      <span class="fb-st ${fb.partial?'est':'fin'}" title="${fb.partial?'阵容未完成，胜率为暂估':'阵容已完整'}">${fb.partial?'暂估':'阵容完整'}</span>
      <span class="fb-last">${lastTxt}</span>${dTxt}
      <span class="fb-prob" title="${fb.partial?'暂估':'预测'}胜率（左蓝右红）"><b class="bl">${leftP}%</b><span class="prob-track"><span class="bl" style="width:${leftP}%"></span><span class="rd" style="width:${rightP}%"></span></span><b class="rd">${rightP}%</b></span>
    </div>
    <div class="fb-cols">${sideHtml(leftSide, true)}${sideHtml(rightSide, false)}</div>
  </div>`;
}

// 赛前 BP 复盘：后端 draftReview 逐步评估我方禁用/选择；按阵容缓存，换位后重算
function bpReviewData(M, d){
  if(!d || typeof draftReview!=='function') return null;
  const key = JSON.stringify([d.step, d.bans, d.picks]);
  if(M._review && M._review.key===key) return M._review.data;
  let data = null;
  try{ data = draftReview(d, M.me); }catch(e){ data = null; }
  M._review = {key, data};
  return data;
}
const RV_GRADE = {good:['好','good'], ok:['一般','ok'], bad:['失误','bad']};
const pct1 = x => `${x>0?'+':''}${(x*100).toFixed(1)}%`;
function bpReviewHtml(M, d){
  const rv = bpReviewData(M, d);
  if(!rv || !rv.steps.length) return '';
  const chips = (pros, cons) => [...(pros||[]).map(t=>`<span class="fb-chip adv">${esc(t)}</span>`), ...(cons||[]).map(t=>`<span class="fb-chip risk">${esc(t)}</span>`)].join('');
  const who = s => `${esc(s.label)} ${esc(champName(s.champ))}`;
  const betterTxt = b => `更好的选择：<b>${esc(champName(b.champ))}</b>${b.role?`（${ROLE_CN[b.role]}）`:''} · 约 ${pct1(b.gain)}${b.pros.length?` · ${b.pros.map(esc).join('；')}`:''}`;
  const sumLi = (s, good) => good
    ? `<li><b>${who(s)}</b>：${s.pros.slice(0,2).map(esc).join('；')}</li>`
    : `<li><b>${who(s)}</b>：${s.cons.length?esc(s.cons[0])+'；':''}${s.better?betterTxt(s.better):''}</li>`;
  const goodList = rv.good.length ? rv.good.map(s=>sumLi(s,true)).join('') : '<li class="rv-none">没有特别亮眼的一手</li>';
  const badList = rv.bad.length ? rv.bad.map(s=>sumLi(s,false)).join('') : '<li class="rv-none">每一步都接近当时的最佳选择</li>';
  const hurtList = rv.hurt.length
    ? rv.hurt.map(h=>`<li><b>${esc(champName(h.champ))}</b>${h.role?`（${ROLE_CN[h.role]}）`:''}：比对手的常规选择多拿约 ${pct1(h.impact)}${h.pros.length?`，${h.pros.map(esc).join('；')}`:''}</li>`).join('')
    : '<li class="rv-none">对手没有特别针对我们的选择</li>';
  const rows = rv.steps.map(s=>{
    const [gTxt, gCls] = RV_GRADE[s.grade] || RV_GRADE.ok;
    const num = s.kind==='ban'
      ? `<span class="rv-num">对手受影响 ${(s.denied*100).toFixed(1)}%${s.cost>=0.005?` · 我方代价 ${(s.cost*100).toFixed(1)}%`:''}</span>`
      : `<span class="rv-num">比常规选择 ${pct1(s.edge)}</span>`;
    const gapTxt = s.gap>=0.005 ? `比当时最佳低 ${(s.gap*100).toFixed(1)}%` : '当时最佳';
    return `<li class="rv-row g-${gCls} is-${s.kind}">
      ${champAvatar(s.champ,'sm')}
      <div class="rv-main">
        <div class="rv-top"><span class="rv-lbl">${esc(s.label)}</span><b>${esc(champName(s.champ))}</b>${s.kind==='pick'&&s.role?`<em>${ROLE_CN[s.role]}</em>`:''}<span class="rv-grade">${gTxt}</span>${num}<span class="rv-gap">${gapTxt}</span></div>
        <div class="rv-why">${chips(s.pros, s.cons) || '<span class="fb-none">没有明显的加分或扣分点</span>'}</div>
        ${s.better?`<div class="rv-better">${betterTxt(s.better)}</div>`:''}
      </div>
    </li>`;
  }).join('');
  return `<div class="bp-review">
    <h4>BP 复盘 <small>我方每一步与当时最佳选择的对比</small></h4>
    <div class="rv-sum">
      <div class="rv-box good"><b>做得好</b><ul>${goodList}</ul></div>
      <div class="rv-box bad"><b>需要改进</b><ul>${badList}</ul></div>
      <div class="rv-box hurt"><b>对手最伤我们的选择</b><ul>${hurtList}</ul></div>
    </div>
    <ol class="rv-steps">${rows}</ol>
  </div>`;
}

function matchScreen(){
  const M=UI.match, m=M.item.m; const opp = M.me==='A'?'B':'A';
  const d = M.draft;
  const cur = d ? draftSide(d) : null;

  // 永远保证蓝色方在左、红色方在右！（在选边阶段尚未确定蓝红时，先按 A 左 B 右显示）
  const leftSide  = d ? d.blue : 'A';
  const rightSide = leftSide==='A' ? 'B' : 'A';
  const leftTeam  = m[leftSide==='A'?'a':'b'];
  const rightTeam = m[rightSide==='A'?'a':'b'];
  const leftScore = leftSide==='A' ? M.wa : M.wb;
  const rightScore = rightSide==='A' ? M.wa : M.wb;

  const modeCls = M.phase==='draft' && cur
    ? (cur.kind==='ban' ? 'mode-ban' : 'mode-pick')
    : M.phase==='ready' ? 'mode-ready'
    : M.phase==='result' ? 'mode-result' : 'mode-choose';

  const phIdx = d ? draftPhaseIndex(d.step) : -1;
  const stepPills = ['禁用 Ⅰ','选择 Ⅰ','禁用 Ⅱ','选择 Ⅱ'].map((lb,idx)=>
    `<span class="ph-step ${idx<phIdx?'done':idx===phIdx?'cur':''} ${idx%2===0?'is-ban':'is-pick'}">${lb}</span>`
  ).join('');

  const allowSuspend = canSuspendMatch(M);
  // 顶部职业转播 + 海克斯大屏顶栏
  const head = `<header class="mh-lol">
    <div class="mh-team left ${d?'is-blue':''}">
      <div class="mh-tmeta">${teamTag(leftTeam,'big')}${d?`<span class="side-mini blue">蓝色方 · ${d.first===leftSide?'先手':'后手'}</span>`:''}</div>
      <div class="mh-score">${leftScore}</div>
    </div>
    <div class="mh-center">
      <div class="mh-title">${esc(m.label)} · BO${m.bo} · 第 ${M.phase==='result'?M.games.length:M.games.length+1} 局</div>
      ${d&&M.phase!=='live'?`<div class="ph-track">${stepPills}</div>`:''}
      <div class="fearless-row">
        <button class="fl-btn ${M.showLocked?'on':''}" data-a="toggleLocked">${ico('chain')} 无畏征召已锁 <b>${M.locked.length}</b> 名英雄 ${M.locked.length?(M.showLocked?'▲':'▼'):''}</button>
        ${allowSuspend ? `<button class="fl-btn fl-home" data-a="suspendMatch" data-tip="暂时返回主页查看赛程、资料或轮换替补，进入 BP 后将不可返回">🏠 暂离回主页</button>` : ''}
        ${refreshBtnHtml('fl-btn')}
        ${bgmBtnHtml()}
      </div>
    </div>
    <div class="mh-team right ${d?'is-red':''}">
      <div class="mh-score">${rightScore}</div>
      <div class="mh-tmeta">${teamTag(rightTeam,'big')}${d?`<span class="side-mini red">红色方 · ${d.first===rightSide?'先手':'后手'}</span>`:''}</div>
    </div>
  </header>
  ${M.showLocked && M.locked.length ? `<div class="fl-drawer">
    <div class="fl-drawer-hd">本系列赛无畏征召全局锁定池（双方均不可再选）：</div>
    <div class="fl-chips">${M.locked.map(c=>`<span class="fl-chip">${champAvatar(c,'xs')}<span>${esc(champName(c))}</span></span>`).join('')}</div>
  </div>` : ''}`;

  // -------- 阶段 0A：赛前峡谷 1v1 SOLO 选边出战配置 --------
  if(M.phase==='solo_pick'){
    const myKey = m[M.me==='A'?'a':'b'], oppKey = m[opp==='A'?'a':'b'];
    const myLu = lineupMap(myKey);
    const curPl = myLu[M.soloMyRole] || Object.values(myLu)[0];
    // 推荐列表：当前选手招牌英雄 + 该位置常见 SOLO 英雄
    const sigs = (curPl && curPl.champs ? curPl.champs.slice().sort((a,b)=>b.p-a.p).map(x=>x.c) : []);
    const roleChamps = CHAMP_KEYS.filter(k=>CH[k].roles.includes(M.soloMyRole) && !sigs.includes(k)).slice(0, 12);
    const soloChamps = [...sigs, ...roleChamps];

    return `<div class="match hex mode-choose">${head}
      <div class="hex-panel solo-panel">
        <div class="hex-eyebrow">系列赛首局选边战 · 峡谷 1v1 SOLO</div>
        <h2>派出你的单挑王争夺选边权</h2>
        <p class="hex-sub">规则：中路 1v1 单挑，率先拿到 <b>一血</b>、<b>100 补刀</b> 或 <b>推掉一塔</b> 的选手获胜；10 分钟后火圈收缩，12 分钟前必分胜负，所在战队获得本局蓝/红方选边权（蓝色方永远为 BP 先手）。</p>
        <div class="solo-setup">
          <div class="solo-box">
            <h4>1. 选择出战选手（${teamName(myKey)}）</h4>
            <div class="solo-players">${SOLO_ROLES.map(r=>{
              const p = myLu[r]; if(!p) return '';
              const on = M.soloMyRole===r;
              return `<button class="sp-btn ${on?'on':''}" data-a="soloRole" data-r="${r}">
                <span class="sp-r">${ROLE_SVG[r]}${ROLE_CN[r]}</span>
                <b>${esc(playerTag(p))}</b>
              </button>`;
            }).join('')}</div>
          </div>
          <div class="solo-box">
            <h4>2. 选择出战英雄（已自动推荐招牌）</h4>
            <div class="solo-champs">${soloChamps.map(c=>{
              const isSig = sigs.includes(c);
              const on = M.soloMyChamp===c;
              return `<button class="sc-btn ${on?'on':''}" data-a="soloChamp" data-c="${esc(c)}">
                ${champAvatar(c,'xs')}
                <span>${esc(champName(c))}${isSig?' 👑':''}</span>
              </button>`;
            }).join('')}</div>
          </div>
        </div>
        <div class="solo-go-row">
          <button class="lock-btn is-pick big-go" data-a="startSolo">⚔ 开始峡谷 1v1 选边赛</button>
          <button class="hex-btn ghost" data-a="skipSolo" data-tip="用上面选定的选手和英雄直接得出 1v1 结果，之后照常选边和 BP">跳过 1v1，直接看结果</button>
          <button class="hex-btn ghost" data-a="suspendMatch">🏠 暂离回主页</button>
        </div>
        ${intelPanel(M)}
      </div>
    </div>`;
  }

  // -------- 阶段 0B：峡谷 1v1 SOLO 实时观战（Canvas 中路对线，1x/2x/4x/8x、暂停、跳过） --------
  if(M.phase==='solo_watch' && !M.solo){
    return `<div class="match hex mode-choose mode-live">${head}
      <div class="hex-panel solo-watch-panel">
        <div class="solo-watch-hd"><span class="hex-eyebrow">⚔ 峡谷 1v1 SOLO 选边赛 · 观战直播</span><span class="w-rules">一血 · 100 补刀 · 一塔 · 10 分钟后火圈收缩</span></div>
        ${Watch.shellSolo()}
      </div>
    </div>`;
  }
  // -------- 阶段 0C：1v1 结果 + 选边 --------
  if(M.phase==='solo_watch' && M.solo){
    const s = M.solo;
    const myWon = s.winner === M.me;
    const card = side => {
      const f = s[side], tKey = side==='A' ? s.teamA : s.teamB, isWin = s.winner===side;
      return `<div class="solo-fighter ${side==='A'?'left':'right'} ${isWin?'winner':'loser'}">
        <div class="sf-top">${champAvatar(f.champ,'md')}
          <div class="sf-id"><div class="sf-team">${teamTag(tKey)} ${side===M.me?'<em class="me-pill">我方</em>':''}</div>
            <div class="sf-name"><b>${esc(f.tag)}</b> · ${esc(champName(f.champ))}</div><div class="sf-role">${ROLE_CN[f.role]||''} · ${f.lvl} 级</div></div></div>
        <div class="sf-substats"><span>🌾 补刀 <b>${f.cs}</b></span><span>${isWin?'🏆 胜者':'败者'}</span></div>
      </div>`;
    };
    return `<div class="match hex ${myWon?'mode-pick':'mode-ban'}">${head}
      <div class="hex-panel solo-watch-panel">
        <div class="solo-watch-hd"><span class="hex-eyebrow">⚔ 峡谷 1v1 SOLO 选边赛</span><span class="solo-done-tag">已完赛 · ${esc(s.winReason)} · ${fmtSec(s.dur)}</span></div>
        <div class="solo-arena">${card('A')}<div class="solo-clock-box"><div class="solo-time">${fmtSec(s.dur)}</div><div class="solo-vs">1 v 1</div><div class="solo-event-pill">${esc(s.winReason)}</div></div>${card('B')}</div>
        <div class="solo-result-bar">
          <h3>🏆 ${esc(s[s.winner].tag)}（${esc(champName(s[s.winner].champ))}）通过「${esc(s.winReason)}」获胜！${teamTag(s.winner==='A'?s.teamA:s.teamB)} 赢得本局选边权</h3>
          ${myWon ? `
            <p class="hex-sub">请你选择本局阵营（蓝色方永远为 BP 先手，红色方永远为 BP 后手）：</p>
            <div class="choose-cards single">
              <button class="hex-choice blue" data-a="chooseSideOnly" data-c="blue"><b>选择 蓝色方</b><small>BP 先手 · 一楼优先抢版本强势英雄</small></button>
              <button class="hex-choice red" data-a="chooseSideOnly" data-c="red"><b>选择 红色方</b><small>BP 后手 · 掌控五楼康特 Counter 位</small></button>
            </div>
            <div class="solo-go-row" style="margin-top:10px"><button class="hex-btn ghost" data-a="suspendMatch">🏠 暂离回主页</button></div>`
          : `
            <p class="hex-sub">对手已选择 <b>${M.soloAiBlue===opp?'蓝色方（BP 先手）':'红色方（BP 后手）'}</b>，本局你将位于 <b>${M.soloAiBlue===M.me?'蓝色方（BP 先手）':'红色方（BP 后手）'}</b>。</p>
            <div class="solo-go-row"><button class="lock-btn is-pick" data-a="soloEnterDraft">进入 BP 阶段 ▶</button><button class="hex-btn ghost" data-a="suspendMatch">🏠 暂离回主页</button></div>`}
        </div>
        ${intelPanel(M)}
        <details class="solo-log"><summary>对线全过程</summary><div class="solo-feed">${s.log.slice().reverse().map(f=>`<div class="solo-line ${f.side==='A'?'sa':f.side==='B'?'sb':''} ${f.hl?'hl':''}"><span class="sl-t">${esc(f.t)}</span><span class="sl-tag">${esc(f.tag)}</span><span class="sl-txt">${esc(f.text)}</span></div>`).join('')}</div></details>
      </div>
    </div>`;
  }

  // -------- 阶段 L：5v5 召唤师峡谷实时观战 --------
  if(M.phase==='live'){
    return `<div class="match hex mode-live">${head}${Watch.shell5()}</div>`;
  }

  // -------- 阶段 1：第 2–5 局赛前准备与选边（我方选边或展示对手选边结果，确认进入 BP 后不可返回主页） --------
  if(M.phase==='choose'){
    const myChoice = M.chooser === M.me;
    const aiSideBlue = M.aiChosenSide === 'blue';
    const myIsBlue = M.aiChosenBlue === M.me;
    return `<div class="match hex ${modeCls}">${head}
      <div class="hex-panel choose-panel">
        <div class="hex-eyebrow">第 ${M.games.length+1} 局赛前准备 · 败者选边规则</div>
        ${myChoice ? `
          <h2>你拥有本局选边权</h2>
          <p class="hex-sub">请选择本局地图阵营：<b>蓝色方固定为 BP 先手</b>，<b>红色方固定为 BP 后手（五楼康特位）</b>。进入 BP 后将无法暂离返回主页。</p>
          <div class="choose-cards single">
            <button class="hex-choice blue" data-a="chooseSideOnly" data-c="blue"><b>选择 蓝色方</b><small>BP 先手 · 一楼先抢核心英雄</small></button>
            <button class="hex-choice red" data-a="chooseSideOnly" data-c="red"><b>选择 红色方</b><small>BP 后手 · 握有五楼康特位</small></button>
          </div>
          <div class="solo-go-row" style="margin-top:10px"><button class="hex-btn ghost" data-a="suspendMatch">🏠 暂离回主页</button></div>`
        : `
          <h2>对手已完成本局选边</h2>
          <p class="hex-sub">对手拥有选边权并选择了 <b>${aiSideBlue?'蓝色方（BP 先手）':'红色方（BP 后手）'}</b>，本局你将位于 <b>${myIsBlue?'蓝色方（BP 先手）':'红色方（BP 后手）'}</b>。你可以先暂离回主页查看情报或轮换替补，确认进入 BP 后不可返回。</p>
          <div class="solo-go-row">
            <button class="lock-btn is-pick big-go" data-a="aiSideEnterDraft">进入第 ${M.games.length+1} 局 BP ▶</button>
            <button class="hex-btn ghost" data-a="suspendMatch">🏠 暂离回主页</button>
          </div>`}
        ${intelPanel(M)}
      </div>
    </div>`;
  }

  // -------- 顶部独立 Ban 栏 + 中央阶段横幅（固定左蓝右红） --------
  const myTurn = cur && cur.side===M.me;
  const actingIsBlue = cur && cur.side===leftSide;
  let bannerHtml = '';
  if(M.phase==='draft' && cur){
    const isBan = cur.kind==='ban';
    bannerHtml = `<div class="phase-banner ${isBan?'is-ban':'is-pick'} ${myTurn?'my-turn':'opp-turn'}">
      <div class="pb-dir ${actingIsBlue?'left':'right'}">${actingIsBlue?'◀ 蓝色方行动':'红色方行动 ▶'}</div>
      <div class="pb-main">
        <span class="pb-tag">${isBan?`${ico('ban')} 禁用阶段 · BAN`:`${ico('pick')} 选择阶段 · PICK`}</span>
        <b class="pb-msg">${myTurn ? (isBan?'轮到你禁用一名英雄':'轮到你选择一名英雄') : (isBan?`${teamName(d[cur.side])} 正在禁用…`:`${teamName(d[cur.side])} 正在选人…`)}</b>
      </div>
      <div class="pb-clock">
        ${myTurn?'':`<small class="pb-level" data-testid="bp-ai-level">对手 · ${aiBpLevelName()}</small>`}
        <span id="bp-clock-num" class="${!M.clockAi && M.clock<=5?'urgent':''}">${String(M.clock).padStart(2,'0')}</span>
        <div class="pb-clock-bar"><i id="bp-clock-fill" style="width:${M.clock/(M.clockMax||30)*100}%"></i></div>
      </div>
    </div>`;
  } else if(M.phase==='ready'){
    bannerHtml = `<div class="phase-banner is-ready">
      <div class="pb-main"><span class="pb-tag">✓ 阵容锁定完毕</span><b class="pb-msg">可点击两侧己方位置互换摇摆位，确认后进入召唤师峡谷</b></div>
    </div>`;
  } else {
    const g = M.games[M.games.length-1];
    const won = g && g.w===M.me;
    bannerHtml = `<div class="phase-banner is-result ${won?'win':'lose'}">
      <div class="pb-main"><span class="pb-tag">${won?'🏆 VICTORY':'💀 DEFEAT'}</span><b class="pb-msg">第 ${M.games.length} 局结束 · ${g?`${g.dur}分钟 · 击杀 ${leftSide==='A'?g.kA:g.kB} : ${leftSide==='A'?g.kB:g.kA}`:''}</b></div>
    </div>`;
  }

  const banBar = `<section class="ban-bar">
    ${renderBanRow(d, leftSide, cur, true)}
    ${bannerHtml}
    ${renderBanRow(d, rightSide, cur, false)}
  </section>`;

  // -------- 中央主舞台（BP英雄池 / Ready赛前分析 / Result战报） --------
  let center = '';
  const un = unavailable(d);
  const bannedSet = new Set([...d.bans.A, ...d.bans.B]);
  const pickedSet = new Set([...Object.values(d.picks.A), ...Object.values(d.picks.B)].filter(Boolean));
  const lockedSet = new Set(M.locked);

  if(M.phase==='draft'){
    const isBan = cur && cur.kind==='ban';
    const myLu = lineupMap(d[M.me]), oppLu = lineupMap(d[opp]);
    const suggestions = myTurn ? coachSuggest(d, M.me) : [];
    const offroleFallback = myTurn && !isBan && !hasAnyOnRoleChamp(d, M.me);

    const list = CHAMP_KEYS.filter(k=>{
      if(M.filter!=='ALL' && !CH[k].roles.includes(M.filter)) return false;
      if(M.q && !(k+CH[k].cn).toLowerCase().includes(M.q.toLowerCase())) return false;
      if(M.onlyAvail){
        if(un.has(k)) return false;
        if(myTurn && !isBan && !canPickChamp(d, M.me, k).ok) return false;
      }
      return true;
    }).sort((a,b)=>{
      // 可用排前、版本强势略靠前
      const da = un.has(a)?1:0, db = un.has(b)?1:0;
      if(da!==db) return da-db;
      return (S.meta[b]||0) - (S.meta[a]||0);
    });

    // 选中英雄详情与锁定台（手机/触控轻点英雄即展示全部角标原因，再点右侧独立确认按键锁定）
    let selInfoHtml = `<div class="dock-empty">${myTurn ? (isBan?'轻点上方英雄查看详情，再点右侧「确认禁用」':'轻点上方英雄查看详情，再点右侧「确认选择」') : '等待对手完成本步操作…'}</div>`;
    if(myTurn && M.sel && CH[M.sel]){
      const ch = CH[M.sel];
      const info = champBadgeInfo(d, M, M.sel);
      const rolePickHtml = !isBan ? roleChooser(d, M.me, M.sel) : '';
      let fitLine = '';
      if(isBan){
        const oppMatches = openRolesFor(d, opp).filter(r=>ch.roles.includes(r));
        const threat = oppMatches.map(r=>({r, p:oppLu[r], f:champFit(oppLu[r],M.sel,r)})).sort((a,b)=>b.f-a.f)[0];
        fitLine = threat ? `敌方威胁：${ROLE_CN[threat.r]} ${esc(playerTag(threat.p))} · ${threat.f>=4.5?'招牌绝活':threat.f>=1.5?'熟练':'一般'}` : '对手该位置已锁定或非常规选位';
      } else {
        const chk = canPickChamp(d, M.me, M.sel);
        const r = (M.roleSel && chk.openRoles.includes(M.roleSel)) ? M.roleSel : bestRoleFor(d, M.me, M.sel, true);
        const ti = r ? proTier(myLu[r], M.sel) : null;
        const ok = r ? offRoleKind(M.sel, r).kind : 'native';
        const offDesc = !r || ch.roles.includes(r) ? ''
          : ok==='apc_bot' ? ' · ✨ 法核下路奇招（菜刀队补法伤可获胜率加成）'
          : ok==='ranged_top' ? ' · ✨ 长手上路奇招（对阵笨重短手前排可获对线压制加成）'
          : ok!=='mismatch' ? ' · ✨ 战术摇摆选位' : ' · ⚠️ 非常规跨位（存在轻度胜率惩罚）';
        fitLine = r ? `分配给 ${ROLE_CN[r]} ${esc(playerTag(myLu[r]))} · 熟练档位：${ti.icon?ti.icon+' ':''}${ti.name}${offDesc}` : '';
      }
      selInfoHtml = `<div class="dock-sel">
        ${champAvatar(M.sel,'sm')}
        <div class="dock-meta">
          <div class="dock-name"><b>${esc(ch.cn)}</b> <small>${esc(info.metaText)}</small></div>
          <div class="dock-fit">${fitLine}</div>
          ${info.badges.length?`<div class="dock-badges">${info.badges.map(b=>`<span class="dbadge ${b.cls}">${b.icon} ${esc(b.text)}</span>`).join('')}</div>`:''}
          ${rolePickHtml}
        </div>
      </div>`;
    }

    center = `<section class="hex-center ${isBan?'stage-ban':'stage-pick'}">
      ${bpFeedbackHtml(M, d, cur, leftSide)}
      ${myTurn && suggestions.length ? `<div class="coach-bar">
        <span class="coach-lbl">${isBan?'教练建议禁用':'教练建议选择'}</span>
        <div class="coach-list">${suggestions.map(s=>`<button class="coach-chip ${M.sel===s.c?'sel':''}" data-a="dSel" data-c="${esc(s.c)}" ${s.role?`data-r="${s.role}"`:''}>
          ${champAvatar(s.c,'xs')}<span><b>${esc(champName(s.c))}</b><small>${esc(s.reason)}</small></span>
        </button>`).join('')}</div>
      </div>` : ''}

      <div class="pool-tools">
        <div class="role-tabs">${['ALL',...ROLES].map(r=>`<button class="rtab ${M.filter===r?'on':''}" data-a="dFilter" data-r="${r}" title="${r==='ALL'?'全部位置':ROLE_CN[r]}">${ROLE_SVG[r]}<span>${r==='ALL'?'全部':ROLE_CN[r]}</span></button>`).join('')}</div>
        <div class="pool-search">
          <label class="avail-chk"><input type="checkbox" data-d="avail" ${M.onlyAvail?'checked':''}> 只看可选</label>
          <input data-d="q" placeholder="搜索英雄中/英文…" value="${esc(M.q)}">
        </div>
      </div>

      ${offroleFallback?`<div class="fallback-tip">⚠️ 本位置常规英雄已在无畏征召中耗尽，已自动解锁跨位强选保底！</div>`:''}

      <div class="cgrid-lol">${list.map(k=>{
        const isLocked = lockedSet.has(k);
        const isBanned = bannedSet.has(k);
        const isPicked = pickedSet.has(k);
        const unavail = un.has(k);
        const cantPick = myTurn && !isBan && !canPickChamp(d, M.me, k).ok;
        const dis = unavail || cantPick;
        const sel = M.sel === k;
        // 计算我方未选位置选手对该英雄的最高熟练度档位（同时展示 👑招牌 / ◆精通 / ✦熟练）
        let bestMyTier = 0, bestMyIcon = '', bestMyCls = '';
        for(const r of ROLES){
          if(d.picks[M.me][r] || !myLu[r]) continue;
          const ti = proTier(myLu[r], k);
          if(ti.tier > bestMyTier){ bestMyTier = ti.tier; bestMyIcon = ti.icon; bestMyCls = ti.cls; }
        }
        const oppSig = ROLES.find(r=>{ if(d.picks[opp][r] || !oppLu[r]) return false; const v = champProfVal(oppLu[r], k); if(v < 80) return false; return proTier(oppLu[r], k, v).tier>=3; });
        const stamp = isLocked ? `<span class="c-stamp fl">无畏锁</span>`
                    : isBanned ? `<span class="c-stamp bn">已禁</span>`
                    : isPicked ? `<span class="c-stamp pk">已选</span>` : '';
        return `<div class="ch-card ${dis?'dis':''} ${bestMyTier>=2&&!dis?'my-prof':''} ${sel?(isBan?'sel-ban':'sel-pick'):''}" data-ch="${esc(k)}" ${dis||!myTurn?'':`data-a="dSel" data-c="${esc(k)}"`}>
          <div class="ch-thumb">
            ${champAvatar(k,'grid')}
            ${S.meta[k]>=2?`<span class="meta-dot t0">${ico('flame')}</span>`:S.meta[k]>=1?`<span class="meta-dot t1">${ico('up')}</span>`:''}
            ${bestMyTier>=2?`<span class="sig-dot mine ${bestMyCls}">${bestMyTier>=4?ico('crown'):bestMyTier===3?ico('pick'):ico('bolt')}</span>`:''}
            ${oppSig?`<span class="sig-dot opp ${bestMyTier>=2?'shift':''}">${ico('warn')}</span>`:''}
            ${stamp}
            ${sel && isBan ? '<div class="sel-overlay ban"><span>BAN</span></div>' : ''}
            ${sel && !isBan ? '<div class="sel-overlay pick"><span>PICK</span></div>' : ''}
          </div>
          <div class="ch-name">${esc(CH[k].cn)}</div>
        </div>`;
      }).join('')}</div>

      <div class="lock-dock">
        ${selInfoHtml}
        <div class="dock-actions">
          ${myTurn ? `<button class="lock-btn ${isBan?'is-ban':'is-pick'}" data-a="dLock" ${M.sel?'':'disabled'}>
            ${isBan ? (M.sel?`${ico('ban')} 确认禁用 · ${esc(champName(M.sel))}`:`${ico('ban')} 确认禁用`)
                    : (M.sel?`${ico('pick')} 确认选择 · ${esc(champName(M.sel))}`:`${ico('pick')} 确认选择`)}
          </button>` : `<div class="ai-wait-pill">对手思考中…</div>`}
          <div class="dock-sub-btns">
            <button class="hex-btn sm ghost" data-a="dAuto">自动完成本局BP</button>
            ${canAutoSeriesNow()?`<button class="hex-btn sm ghost" data-a="autoSeries">自动模拟剩余系列赛</button>`:''}
          </div>
        </div>
      </div>
    </section>`;

  } else if(M.phase==='ready'){
    const e = evalDraft(d);
    const leftE  = leftSide==='A' ? e.a : e.b;
    const rightE = rightSide==='A' ? e.a : e.b;
    const leftP  = Math.round((leftSide==='A' ? e.pA : 1-e.pA)*100);
    const rightP = 100 - leftP;
    const se = styleEdge(leftE.comp.style, rightE.comp.style);
    const rfb = bpFeedbackData(M, d, null);
    const rcNotes = (side, E) => {
      const n = rfb ? fbNotes(rfb.fb[side]) : null;
      if(n && (n.adv.length || n.risk.length)) return `<div class="rc-chips">${n.adv.map(t=>`<span class="fb-chip adv">${esc(t)}</span>`).join('')}${n.risk.map(t=>`<span class="fb-chip risk">${esc(t)}</span>`).join('')}</div>`;
      return `<p>${E.comp.notes.length?E.comp.notes.map(esc).join(' · '):'均衡常规阵'}</p>`;
    };
    const curveBar = (label, lv, rv) => {
      const p = clamp(Math.round(sigmoid((lv-rv)/3.5)*100), 15, 85);
      return `<div class="curve-row"><span>${label}</span><div class="curve-bar"><i class="bl" style="width:${p}%"></i><i class="rd" style="width:${100-p}%"></i></div><span>${p}% / ${100-p}%</span></div>`;
    };
    center = `<section class="hex-center ready-stage">
      <h3>赛前阵容评估</h3>
      <div class="prob-box">
        <div class="prob-lbls"><span class="bl">${teamName(leftTeam)} <b>${leftP}%</b></span><small>预测胜率</small><span class="rd"><b>${rightP}%</b> ${teamName(rightTeam)}</span></div>
        <div class="prob-track"><div class="bl" style="width:${leftP}%"></div><div class="rd" style="width:${rightP}%"></div></div>
      </div>
      <div class="ready-compare">
        <div class="rc-card blue">
          <h4>${teamName(leftTeam)} · ${STYLE_CN[leftE.comp.style]}阵</h4>
          ${rcNotes(leftSide, leftE)}
        </div>
        <div class="rc-vs">${se>0?'◀ 体系克制':se<0?'体系克制 ▶':'体系均势'}</div>
        <div class="rc-card red">
          <h4>${teamName(rightTeam)} · ${STYLE_CN[rightE.comp.style]}阵</h4>
          ${rcNotes(rightSide, rightE)}
        </div>
      </div>
      <div class="curve-box">
        ${curveBar('前期对线 (0-14m)', leftE.early, rightE.early)}
        ${curveBar('中期资源 (14-24m)', leftE.mid, rightE.mid)}
        ${curveBar('后期团战 (25m+)', leftE.late, rightE.late)}
      </div>
      ${bpReviewHtml(M, d)}
      <p class="hex-sub">提示：开赛前仍可在侧栏点击己方两个槽位进行摇摆换位，胜率与熟练度将实时重算。</p>
      <div class="ready-actions">
        <button class="lock-btn is-pick big-go" data-a="playGame">⚔ 进入召唤师峡谷 · 开始对局</button>
      </div>
    </section>`;

  } else if(M.phase==='result'){
    const g = M.games[M.games.length-1];
    const won = g.w === M.me;
    const fin = Math.max(M.wa, M.wb) >= Math.ceil(m.bo/2);
    const lK = leftSide==='A'?g.kA:g.kB, rK = rightSide==='A'?g.kA:g.kB;
    const lTur = leftSide==='A'?g.turA:g.turB, rTur = rightSide==='A'?g.turA:g.turB;
    const lDrg = leftSide==='A'?g.dragA:g.dragB, rDrg = rightSide==='A'?g.dragA:g.dragB;
    const lBar = leftSide==='A'?g.baronA:g.baronB, rBar = rightSide==='A'?g.baronA:g.baronB;
    const gDiff = leftSide==='A' ? g.goldDiff : -g.goldDiff;

    // 伤害占比（引擎每行提供 dmg：对英雄伤害；旧存档缺失时显示 -）
    const hasDmg = [...(g.sa||[]), ...(g.sb||[])].some(x=>Number.isFinite(x.dmg) && x.dmg>0);
    const gd14 = g.lane14 && Number.isFinite(Number(g.lane14.gold)) ? (leftSide==='A' ? Number(g.lane14.gold) : -Number(g.lane14.gold)) : null;

    const box = (side, isBlue) => {
      const rows = side==='A'?g.sa:g.sb;
      const totK = Math.max(1, side==='A'?g.kA:g.kB);
      const totD = Math.max(1, rows.reduce((t,x)=>t+(Number(x.dmg)||0),0));
      const dmgCell = x => { if(!hasDmg || !Number.isFinite(x.dmg)) return '<td>-</td>'; const pct = x.dmg/totD*100;
        return `<td class="dmgsh" title="对英雄伤害 ${(x.dmg/1000).toFixed(1)}k"><b>${pct.toFixed(1)}%</b><span class="dmg-bar"><i style="width:${Math.min(100,pct*2.5).toFixed(0)}%"></i></span></td>`; };
      return `<div class="res-team ${isBlue?'blue':'red'}">
        <div class="res-th">${teamTag(d[side])} <span>${g.w===side?'VICTORY':'DEFEAT'}</span></div>
        <table class="hex-tbl">
          <tr><th>位置</th><th>选手</th><th>英雄</th><th>K/D/A</th><th>补刀</th><th>经济</th><th title="对英雄伤害占全队的比例">伤害占比</th><th>参团</th></tr>
          ${rows.map(x=>{
            const kp = Math.min(100, Math.round((x.k+x.a)/totK*100));
            return `<tr class="${x.pid===g.mvp?'is-mvp':''}">
              <td>${ROLE_CN[x.r]}</td>
              <td><b>${esc(x.tag||x.pid||'')}</b>${x.pid===g.mvp?' <span class="mvp-b">MVP</span>':''}</td>
              <td class="td-ch">${champAvatar(x.c,'xs')}<span>${esc(champName(x.c))}</span></td>
              <td class="td-kda">${x.k}/${x.d}/${x.a}</td>
              <td>${x.cs!=null?x.cs:'-'}</td>
              <td>${x.gold!=null?(x.gold/1000).toFixed(1)+'k':'-'}</td>
              ${dmgCell(x)}
              <td>${kp}%</td>
            </tr>`;
          }).join('')}
        </table>
      </div>`;
    };

    center = `<section class="hex-center result-stage">
      <div class="res-hero ${won?'win':'lose'}">
        <h2>${won?'VICTORY · 胜利':'DEFEAT · 失利'}</h2>
        <div class="res-objs">
          <span>⏱ ${g.dur} 分钟</span>
          <span>⚔ 击杀 ${lK} : ${rK}</span>
          <span>🏰 防御塔 ${lTur} : ${rTur}</span>
          <span>🐉 小龙 ${lDrg} : ${rDrg}</span>
          <span>👾 大龙 ${lBar} : ${rBar}</span>
          <span>💰 经济差 ${gDiff>=0?teamName(leftTeam):teamName(rightTeam)} +${Math.abs(gDiff).toFixed(1)}k</span>
          ${gd14!=null?`<span class="l14" title="14 分钟时的经济差">📊 14分经济 ${gd14>=0?teamName(leftTeam):teamName(rightTeam)} +${(Math.abs(gd14)/1000).toFixed(1)}k</span>`:''}
        </div>
      </div>

      <div class="res-tables">
        ${box(leftSide, true)}
        ${box(rightSide, false)}
      </div>

      ${g.events&&g.events.length ? `<div class="timeline-box">
        <h4>对局关键时间轴</h4>
        <ul class="ev-timeline">${g.events.map(ev=>`<li class="${ev.side===leftSide?'blue':'red'}">
          <span class="ev-t">${esc(ev.t)}</span>
          <span class="ev-tag">${esc(ev.tag||'事件')}</span>
          <span class="ev-txt">${esc(ev.text)}</span>
        </li>`).join('')}</ul>
      </div>` : ''}

      ${masteryChipsHtml(g.masteryChanges)}
      ${impactsWithoutMastery(g).length ? `<div class="impact-box">
        ${impactsWithoutMastery(g).map(s=>`<span class="imp-chip">✦ ${esc(s)}</span>`).join('')}
      </div>` : ''}

      <div class="ready-actions">
        ${g.rid && findReplay(g.rid) && findReplay(g.rid).rec ? `<button class="hex-btn ghost" data-a="openReplay" data-id="${esc(g.rid)}">▶ 观看本局回放</button>` : ''}
        ${fin
          ? `<div class="series-fin">系列赛结束：${teamTag(m.a)} <b>${M.wa} : ${M.wb}</b> ${teamTag(m.b)}</div>
             <button class="lock-btn is-pick" data-a="finishSeries">确认赛果并返回 ▶</button>`
          : `<button class="lock-btn is-pick" data-a="nextGame">进入第 ${M.games.length+1} 局（无畏征召累计锁定 ${M.locked.length} 人）▶</button>
             <button class="hex-btn ghost" data-a="suspendMatch">🏠 暂离回主页</button>`}
      </div>
    </section>`;
  }

  // 阶段切换（Ban <-> Pick）触发独立瞬态过场动画层（挂载于 body，严格 1 秒自动消失，绝不因重绘残留）
  if(M.phase === 'draft' && cur && phIdx >= 0 && phIdx <= 3){
    if(M._lastPh !== phIdx){
      M._lastPh = phIdx;
      triggerBpSplash(cur.kind, phIdx);
    }
  }

  return `<div class="match hex bp-fit ${modeCls}">
    ${head}
    ${banBar}
    <div class="draft-lol">
      ${renderSideColumn(M, d, leftSide, cur, true)}
      ${center}
      ${renderSideColumn(M, d, rightSide, cur, false)}
    </div>
    <div id="ch-tip" class="ch-tip" style="display:none"></div>
  </div>`;
}

function roleChooser(d, side, c){
  const chk = canPickChamp(d, side, c);
  const open = chk.openRoles;
  if(open.length<=1) return '';
  const M=UI.match;
  const cur = M.roleSel && open.includes(M.roleSel) ? M.roleSel : bestRoleFor(d, side, c, chk.offrole);
  return `<div class="rolesel-lol"><span>分配位置：</span>${open.map(r=>`<button class="rs-btn ${r===cur?'on':''}" data-a="dRole" data-r="${r}">${ROLE_CN[r]}</button>`).join('')}</div>`;
}

function endUserGame(g){
  const M=UI.match; M.games.push(g); if(g.w==='A')M.wa++; else M.wb++;
  M.locked = M.locked.concat(Object.values(g.picks.A),Object.values(g.picks.B)).filter(Boolean);
  M.chooser = g.w==='A'?'B':'A'; M.phase='result'; M.swapFrom=null;
  stopBpClock();
}

function guardMatchActive(){
  if(UI.match){ toast('当前系列赛进行中，请先返回完成比赛'); return true; }
  return false;
}
function checkLineupBeforeMatch(){
  const ps = lineupProblems(S.user);
  if(ps.length){ toast('请先修复阵容问题：'+ps.join('；')); return false; }
  return true;
}

// ================= 交互 =================
// 本队真实新秀出道：选择留下或放进自由市场；阵容已满时先挑一名放走的选手
function rookieChoiceModal(){
  const p=classicPendingRookies()[0]; if(!p){ UI.modal=null; return ''; }
  const t=T(S.user), full=t.roster.length>=ROSTER_MAX;
  const cur=P(t.lineup[p.role]);
  const pick=UI.rookieDrop && UI.rookieDrop.pid===p.pid;
  const list=pick ? t.roster.map(P).filter(Boolean).sort((a,b)=>a.rating-b.rating).map(x=>`<button class="btn sm ghost" data-a="rookieKeepDrop" data-p="${esc(p.pid)}" data-d="${esc(x.pid)}">${esc(playerTag(x))} · ${ROLE_CN[x.role]} · ${ovrBadge(x.rating)}</button>`).join(' ') : '';
  return `<h3>🌱 青训新人出道：${esc(playerTag(p))}</h3>
    <p>${ROLE_CN[p.role]} · ${p.age} 岁 · 能力 ${ovrBadge(p.rating)} · 潜力 ${Math.round(p.pot||p.rating)}${cur?`（你的同位置首发 ${esc(playerTag(cur))} ${ovrBadge(cur.rating)}）`:''}</p>
    <p class="muted">留下：签约两年，年薪 ${fmtMoney(p.salary)}${full?`；阵容已满（${ROSTER_MAX} 人），需要先放走一名选手`:''}。放进自由市场：他会进入本赛区自由市场，其他队伍可以签他。</p>
    ${pick?`<p><b>选一名放走的选手</b>（进入本赛区自由市场，不付违约金）：</p><div class="btns" style="flex-wrap:wrap">${list}</div>`:''}
    <div class="btns">${pick?'':`<button class="btn" data-a="rookieKeep" data-p="${esc(p.pid)}">留下</button>`}<button class="btn ghost" data-a="rookieRelease" data-p="${esc(p.pid)}">放进自由市场</button></div>`;
}
const ACT = {
  rookieKeep:d=>{ const r=classicRookieDecide(d.p, true); if(r.need==='drop'){ UI.rookieDrop={pid:d.p}; UI.modal=rookieChoiceModal; render(); return; } UI.rookieDrop=null; UI.modal=null; save(); render(); },
  rookieKeepDrop:d=>{ const r=classicRookieDecide(d.p, true, d.d); if(!r.ok){ toast(r.msg); return; } UI.rookieDrop=null; UI.modal=null; save(); render(); },
  rookieRelease:d=>{ classicRookieDecide(d.p, false); UI.rookieDrop=null; UI.modal=null; save(); render(); },
  view:d=>{ UI.moreNav=false; if(['replays','game','audio','rules','sys'].includes(d.v)){ UI.setTab=d.v; UI.view='settings'; } else UI.view=d.v; UI.evSel=null; render(); },
  toggleMoreNav:()=>{ UI.moreNav=!UI.moreNav; render(); },
  closeMoreNav:()=>{ UI.moreNav=false; render(); },
  toggleBgm:()=>{ if(typeof BGM!=='undefined') BGM.toggleMute(); render(); },
  bgmResetTrack:async d=>{ if(typeof BGM!=='undefined'){ await BGM.clearCustom(d.track); render(); toast('已恢复内置合成曲目'); } },
  setTab:d=>{ UI.setTab=d.t; render(); },
  dbRegion:d=>{ UI.db={region:d.r, team:null}; render(); },
  dbTeam:d=>{ const t=T(d.k); UI.db={region:t?t.region:(UI.db||{}).region, team:d.k}; render(); },
  dbPlayer:d=>{ UI.modal=dbPlayerModal(d.p); render(); },
  mkPlayer:d=>{ clearTimeout(UI._t); UI.modal=dbPlayerModal(d.p,{market:true}); render(); },
  photoClear:async()=>{ try{ await PhotoPack.clear(); toast('已移除选手照片'); }catch(e){ toast('移除失败，请重试'); } render(); },
  rsPlayer:d=>{ UI.modal=dbPlayerModal(d.p,{manage:true}); render(); },
  authTab:d=>{ UI.authTab=d.t; UI.verifyEmail=null; render(); },
  cancelOtp:()=>{ UI.verifyEmail=null; render(); },
  enterGuest:()=>{ UI.entry='lobby'; UI.pickMode=false; UI.pickTeam=false; UI.verifyEmail=null; render(); },
  enterLobby:()=>{ UI.entry='lobby'; UI.pickMode=false; UI.pickTeam=false; render(); },
  backToGate:()=>{ UI.entry='gate'; UI.pickMode=false; UI.pickTeam=false; render(); },
  showNewTeam:()=>{ UI.pickMode=true; UI.pickTeam=false; render(); },
  lobbyTab:d=>{ UI.lobbyTab = d.t==='settings' ? 'settings' : 'saves'; render(); },
  lobbySetTab:d=>{ UI.lobbySetTab = d.t; render(); },
  slotContinue:async d=>{
    const n = SaveSlots.valid(d.n); if(!n) return;
    if(await load(n)){ UI.view='home'; UI.pickMode=false; UI.pickTeam=false; UI.matchSuspended=false; render(); if(CloudSync.isLoggedIn()) CloudSync.syncOnLaunch(false); }
    else { setSlotSummary(n,null); toast(`存档 ${n} 是空的`); }
  },
  slotNew:d=>{
    const n = SaveSlots.valid(d.n); if(!n) return;
    const go = () => { SaveSlots.active = n; UI.modal = null; UI.pickMode = true; UI.pickTeam = false; render(); };
    if(!UI.slots[n]) return go();
    UI.modal=()=>`<h3>覆盖存档 ${n}？</h3><p>选好新模式和战队后，存档 ${n}（${esc(UI.slots[n].team||'')} · ${UI.slots[n].year||''} 赛季）原来的进度会被新档替换${CloudSync.isLoggedIn()?'，云端那一份也会同步成新档':''}。想保留的话可以先导出。</p><div class="btns"><button class="btn" data-a="doSlotNew" data-n="${n}">继续，去选模式</button><button class="btn ghost" data-a="closeModal">取消</button></div>`;
    render();
  },
  doSlotNew:d=>{ const n = SaveSlots.valid(d.n); if(!n) return; SaveSlots.active = n; UI.modal = null; UI.pickMode = true; UI.pickTeam = false; render(); },
  chooseGameMode:d=>{ UI.newMode = d.m==='classic'?'classic':'modern'; UI.pickMode = false; UI.pickTeam = true; render(); },
  backToMode:()=>{ UI.pickTeam = false; UI.pickMode = true; render(); },
  cancelNewMode:()=>{ UI.pickMode = false; UI.pickTeam = false; UI.modal = null; render(); },
  slotDelete:d=>{
    if(guardMatchActive()) return;
    const n = SaveSlots.valid(d.n); if(!n) return;
    UI.modal=()=>`<h3>删除存档 ${n}？</h3><p>删除后无法恢复${CloudSync.isLoggedIn()?'，账号云端的这一份也会一起删除':''}。想保留的话可以先导出。</p><div class="btns"><button class="btn" data-a="doSlotDelete" data-n="${n}">确定删除</button><button class="btn ghost" data-a="closeModal">取消</button></div>`;
    render();
  },
  doSlotDelete:async d=>{
    if(guardMatchActive()) return;
    const n = SaveSlots.valid(d.n); if(!n) return;
    UI.modal = null;
    if(S && n===SaveSlots.active){ S = null; backToLobby(); }
    await StorageBridge.deleteSave(n);
    setSlotSummary(n, null);
    const res = await CloudSync.deleteCloudSave(n);
    render(); toast(res.ok ? `存档 ${n} 已删除` : res.msg);
  },
  slotExport:async d=>{
    const n = SaveSlots.valid(d.n); if(!n) return;
    const txt = await StorageBridge.readSaveText(n);
    if(!txt){ toast(`存档 ${n} 是空的`); return; }
    openExportModal(txt, n);
  },
  toLobby:async()=>{ if(guardMatchActive()) return; backToLobby(); render(); await refreshSlots(); render(); if(CloudSync.isLoggedIn()) CloudSync.syncOnLaunch(false); },
  cancelNewTeam:()=>{ UI.pickMode=false; UI.pickTeam=false; UI.modal=null; render(); },
  newgame:d=>{ if(UI.newMode==='classic') newClassicGame(d.k); else newGame(d.k); save(); UI.view='home'; UI.pickMode=false; UI.pickTeam=false; render(); },
  newMode:d=>{ UI.newMode=d.m; render(); },
  pickLeague:d=>{ UI.newLeague=d.r; render(); },
  comeback:d=>{ if(guardMatchActive()) return; const r=classicComeback(d.p, S.user); toast(r.msg); if(r.ok){ save(); } render(); },
  switchTeam:d=>{ if(guardMatchActive()) return; const r=classicSwitchTeam(d.k); toast(r.msg); if(r.ok){ save(); UI.view='home'; } render(); },
  customTeamOpen:()=>{ UI.modal=customTeamModal; render(); },
  customTeamCreate:()=>{
    const name=(document.getElementById('ct-name')?.value||'').trim();
    const short=(document.getElementById('ct-short')?.value||'').trim();
    const seat=document.getElementById('ct-seat')?.value;
    if(!name){ toast('请填写战队名称'); return; }
    if(!short){ toast('请填写战队简称'); return; }
    const t=startLeagueTeams().find(x=>x.short===seat); if(!t){ toast('请选择接替的席位'); return; }
    if(UI.newMode==='classic') newClassicGame(seat, {custom:{name, short, seatShort:t.short}}); else newGame(seat, {custom:{name, short, seatShort:t.short}});
    save();
    UI.modal=null; UI.view='roster'; UI.pickMode=false; UI.pickTeam=false; render(); toast(`${short} 成立！先去转会市场签下 5 名首发吧`);
  },
  homeEvResult:d=>{ UI.modal = homeEventModal(d.idx, d.y); render(); },
  homeEvYear:d=>{ UI.modal = homeEventModal(0, d.y); render(); },
  homeArchive:()=>{ const a=S.seasonArchive||[]; const y=a.length?a[a.length-1].year:S.year; UI.modal = homeEventModal(0, y); render(); },
  goEventTab:d=>{ UI.evSel = +d.i; UI.view = 'events'; UI.modal = null; render(); },
  continue:d=>ACT.slotContinue({n:(d&&d.n)||SaveSlots.active}),
  openAccount:()=>{ if(S){ UI.view='settings'; UI.setTab='sys'; UI.modal=null; } else { UI.entry='lobby'; UI.pickTeam=false; UI.lobbyTab='settings'; UI.lobbySetTab='acct'; UI.modal=null; } render(); },
  cloudSignIn:async()=>{
    const email = (document.getElementById('auth-email')||{}).value || '';
    const pass = (document.getElementById('auth-pass')||{}).value || '';
    const prevS = S;
    UI.authBusy = true; render();
    const res = await CloudSync.signIn(email, pass);
    UI.authBusy = false;
    if(!res.ok){
      S = prevS;
      if(res.unconfirmed && res.email){
        UI.verifyEmail = res.email;
      }
    } else {
      UI.verifyEmail = null;
      if(!S && !CloudSync.conflict){ UI.entry = 'lobby'; UI.pickTeam = false; }
      else if(S){ UI.savePreview = makeSaveSummary(S); }
    }
    toast(res.msg); render();
  },
  cloudSignUp:async()=>{
    const email = (document.getElementById('auth-email')||{}).value || '';
    const pass = (document.getElementById('auth-pass')||{}).value || '';
    const pass2 = (document.getElementById('auth-pass2')||{}).value || '';
    if(!pass || pass.length < 6){ toast('密码长度至少需要 6 位'); return; }
    if(pass !== pass2){ toast('两次输入的密码不一致，请重新核对'); return; }
    const prevS = S;
    UI.authBusy = true; render();
    const res = await CloudSync.signUp(email, pass);
    UI.authBusy = false;
    if(!res.ok){
      S = prevS;
    } else if(res.needConfirm){
      S = prevS;
      UI.verifyEmail = res.email || email.trim();
      startResendCd(60);
    } else {
      UI.verifyEmail = null;
      if(!S && !CloudSync.conflict){ UI.entry = 'lobby'; UI.pickTeam = false; }
      else if(S){ UI.savePreview = makeSaveSummary(S); }
    }
    toast(res.msg); render();
  },
  cloudVerifyOtp:async()=>{
    const token = (document.getElementById('auth-otp')||{}).value || '';
    const email = UI.verifyEmail;
    const prevS = S;
    UI.authBusy = true; render();
    const res = await CloudSync.verifySignupOtp(email, token);
    UI.authBusy = false;
    if(!res.ok){
      S = prevS;
    } else {
      UI.verifyEmail = null;
      if(!S && !CloudSync.conflict){ UI.entry = 'lobby'; UI.pickTeam = false; }
      else if(S){ UI.savePreview = makeSaveSummary(S); }
    }
    toast(res.msg); render();
  },
  cloudResendOtp:async()=>{
    if(!UI.verifyEmail || UI.resendCd > 0) return;
    UI.authBusy = true; render();
    const res = await CloudSync.resendSignupOtp(UI.verifyEmail);
    UI.authBusy = false;
    if(res.ok) startResendCd(60);
    toast(res.msg); render();
  },
  cloudSignOut:async()=>{
    UI.authBusy = true; render();
    await CloudSync.signOut();
    UI.authBusy = false;
    if(!S){ UI.entry = 'gate'; }
    toast('已退出登录，当前为游客模式'); render();
  },
  cloudSyncNow:async()=>{
    UI.authBusy = true; render();
    const res = await CloudSync.syncOnLaunch(true);
    UI.authBusy = false;
    toast(res.msg || '同步完成'); render();
  },
  resolveConflict:async d=>{
    const res = await CloudSync.resolveConflict(d.c);
    if(S) UI.savePreview = makeSaveSummary(S);
    toast(res.msg || '同步完成');
  },
  cloudPushNow:async()=>{
    if(!S) return;
    UI.authBusy = true; render();
    const res = await CloudSync.syncOnLaunch(true,{preferLocal:true});
    UI.authBusy = false;
    toast(res.msg || '同步完成'); render();
  },
  offTab:d=>{ UI.offTab=d.t; render(); },
  selTrainPid:d=>{ UI.trainPid=d.p; render(); },
  toggleTrain:d=>{ toggleTrainChamp(d.p, d.c); save(); render(); },
  closeModal:()=>{ UI.modal=null; UI.offerCash=null; UI.offerCashRaw=null; UI.offerGive=null; render(); },
  endWindow:()=>{ if(guardMatchActive()) return; if(isRosterSetup(curEvent())) return ACT.finishSetup(); curEvent().done=true; aiTransfers(4); advanceEvent(); save(); render(); },
  finishSetup:()=>{ if(guardMatchActive()) return; const r=finishRosterSetup(); if(r.ok) save(); toast(r.msg); },
  nextEvent:()=>{ if(guardMatchActive()) return; advanceEvent(); maybeOpenYouthModal(); save(); render(); },
  renew:d=>{ const r=renewPlayer(d.p); if(r && r.ok===false){ toast(r.msg); return; } save(); render(); },
  newSeason:()=>{
    if(guardMatchActive()) return;
    if(typeof hasUndecidedYouth==='function' && hasUndecidedYouth()){
      UI.modal = youthConfirmModal; render(); toast('请先确认俱乐部青训新人的去留'); return;
    }
    if(inFinancialCrisis()){ UI.modal = finCrisisModal; render(); return; }
    finishOffseason(); save(); render(); toast(`${S.year} 赛季开始！`);
  },
  fireSale:()=>{
    const sold = forcedFireSale(S.user);
    save(); render();
    toast(sold.length ? `强制甩卖 ${sold.length} 名选手，当前预算 ${fmtMoney(T(S.user).budget)}（全队心态 -1.5）` : `董事会已注资兜底至 ${fmtMoney(finCrisisLine())}（全队心态 -1.5）`);
  },
  crisisGoSell:()=>{ UI.modal=null; UI.offTab='contract'; render(); },
  forceCrisisNewSeason:()=>{
    UI.modal=null;
    forcedFireSale(S.user);
    finishOffseason();
    save(); render();
    toast(`已完成董事会强制重组，${S.year} 赛季开始！`);
  },
  openYouthModal:()=>{ UI.modal = youthConfirmModal; render(); },
  youthAccept:d=>{ const r=decideYouthPlayer(d.p,'accept'); if(r.ok) save(); toast(r.msg); render(); },
  youthReserve:d=>{ const r=decideYouthPlayer(d.p,'reserve'); if(r.ok) save(); toast(r.msg); render(); },
  youthReplace:d=>{
    const sel = document.getElementById('youth-rep-'+d.p);
    const repPid = sel ? sel.value : '';
    const r = decideYouthPlayer(d.p,'accept',repPid);
    if(r.ok) save(); toast(r.msg); render();
  },
  youthDecline:d=>{ const r=decideYouthPlayer(d.p,'decline'); if(r.ok) save(); toast(r.msg); render(); },
  enterMatch:()=>{
    if(UI.match) return ACT.resumeMatch();
    const it = nextReadyMatch();
    if(!it || !userInvolved(it.m)){ render(); return; }
    const ps = lineupProblems(S.user);
    if(ps.length){ toast('无法开赛：'+ps.join('；')); return; }
    UI.matchSuspended = false;
    beginUserMatch(it);
  },
  suspendMatch:()=>{
    if(!UI.match || !canSuspendMatch(UI.match)){ toast('进入 BP 或比赛进行中不可返回主页'); return; }
    Watch.stop(); stopBpClock();
    UI.matchSuspended = true;
    UI.view = 'home';
    render();
    toast('已暂离比赛，可查看主页或轮换替补；点顶部横幅随时返回');
  },
  resumeMatch:()=>{
    if(!UI.match) return;
    if(!checkLineupBeforeMatch()){ UI.view='roster'; render(); return; }
    UI.matchSuspended = false;
    UI.moreNav = false;
    UI.modal = null;
    render();
  },
  nextAiMatch:()=>{
    if(guardMatchActive()) return;
    if(typeof playNextAiMatch!=='function') return;
    const it = nextReadyMatch();
    if(!it || userInvolved(it.m)){ render(); return; }
    const m = playNextAiMatch();
    save(); render();
    if(m && m.w) toast(`${teamName(m.a)} ${m.s[0]}:${m.s[1]} ${teamName(m.b)}（${m.label}）`);
  },
  simMyMatch:()=>{
    if(guardMatchActive()) return;
    const it = nextReadyMatch();
    if(!it || !userInvolved(it.m) || !it.m.a || !it.m.b){ render(); return; }
    const ps = lineupProblems(S.user);
    if(ps.length){ toast('无法开赛：'+ps.join('；')); return; }
    const m = it.m;
    playAI(it);
    const won = m.w===S.user;
    addNews(`${won?'✅':'❌'} ${teamName(m.a)} ${m.s[0]}:${m.s[1]} ${teamName(m.b)}（${m.label}）`);
    save(); render();
    toast(`本场模拟完毕：${won?'胜':'负'} ${teamName(m.a)} ${m.s[0]}:${m.s[1]} ${teamName(m.b)}`);
  },
  // 快进：分批模拟，每批之间让出主线程，界面不会冻结，遮罩上实时显示进度
  skipToMine:async()=>{
    if(guardMatchActive()) return;
    const ev = curEvent();
    if(!ev || !ev.started || ev.done) return;
    let n = 0, guard = 0;
    const label = document.querySelector('.busy-mask .busy-box b');
    while(curEvent()===ev && !ev.done && guard++ < 3000){
      const it = nextReadyMatch();
      if(!it || userInvolved(it.m)) break;
      playAI(it); n++;
      if(n % 2 === 0){
        if(label) label.textContent = `正在快进… 已模拟 ${n} 场`;
        await new Promise(r=>setTimeout(r, 0));
      }
    }
    save(); render();
    const it = !ev.done && curEvent()===ev ? nextReadyMatch() : null;
    if(it && userInvolved(it.m)) toast(`已模拟 ${n} 场 AI 对阵，下一场：${teamName(it.m.a)} vs ${teamName(it.m.b)}（${it.m.label}）`);
    else toast(`已模拟 ${n} 场比赛${ev.done?'，赛事已结束':''}`);
  },
  // 刷新：先把存档写盘，再重新载入页面并自动回到同一个存档位
  refreshApp:()=>{
    if(UI.match && !UI.matchSuspended){ UI.refreshAsk = true; render(); return; }
    doRefresh();
  },
  refreshCancel:()=>{ UI.refreshAsk = false; render(); },
  refreshConfirm:()=>{ UI.refreshAsk = false; doRefresh(); },
  dismissUpdate:()=>{ UI.hideUpdateBanner=true; render(); },
  runAppUpdate:async()=>{
    if(typeof AppUpdater === 'undefined') return;
    const msg = await AppUpdater.run();
    if(msg) toast(msg);
    render();
  },
  checkAppUpdate:async()=>{
    if(typeof AppUpdater === 'undefined') return;
    toast('正在检查云端版本…');
    const r = await AppUpdater.check(true);
    UI.hideUpdateBanner = false;
    toast(r.hasUpdate ? `发现新版本 v${r.version}！` : r.msg || '当前已是最新版本');
    render();
  },
  simStage:()=>{
    if(guardMatchActive()) return;
    const ev = curEvent();
    if(!ev || !ev.started || !curSkipPhase()) return;
    const ps = lineupProblems(S.user);
    if(ps.length){ toast('请先修复阵容问题：'+ps.join('；')); return; }
    const res = simCurrentRound();
    save(); render();
    if(res.userMatches && res.userMatches.length){
      const u = res.userMatches[res.userMatches.length - 1];
      toast(`本轮模拟完毕：${u.won?'胜':'负'} ${teamName(u.a)} ${u.s[0]}:${u.s[1]} ${teamName(u.b)}（共 ${res.played} 场）`);
    } else if(res.played > 0){
      toast(`本轮 ${res.played} 场比赛模拟完毕`);
    }
  },
  skipPhase:()=>{
    if(guardMatchActive()) return;
    const ph = curSkipPhase();
    if(!ph) return;
    const ps = lineupProblems(S.user);
    if(ps.length){ toast('请先修复阵容问题：'+ps.join('；')); return; }
    const res = skipEventPhase() || {};
    save(); render();
    const n = Number.isFinite(res.played) ? `（共 ${res.played} 场）` : '';
    const u = Array.isArray(res.userMatches) && res.userMatches.length ? res.userMatches[res.userMatches.length-1] : null;
    toast(`${ph.label}完成${n}${u?`，我方最后一场${u.won?'胜':'负'}：${teamName(u.a)} ${u.s[0]}:${u.s[1]} ${teamName(u.b)}`:''}${ph.stopsAt?`，停在「${ph.stopsAt}」开始前`:''}`);
  },
  evSel:d=>{ UI.evSel=+d.i; render(); },
  evHist:()=>{ UI.evSel='hist'; render(); },
  teamCard:d=>{ if((UI.match && !UI.matchSuspended) || !T(d.k)) return; UI.modal=teamCardModal(d.k); render(); },
  showMatch:d=>{ UI.modal=matchDetail(d.m); render(); },
  autoLineup:()=>{
    if(UI.match && !canSuspendMatch(UI.match)) return;
    autoLineup(S.user);
    if(UI.match && UI.match.phase==='solo_pick'){ const def=defaultSoloPick(S.user); UI.match.soloMyRole=def.role; UI.match.soloMyChamp=def.champ; }
    save(); render();
  },
  setStarter:d=>{
    if(UI.match && !canSuspendMatch(UI.match)) return;
    T(S.user).lineup[d.r]=d.p;
    if(UI.match && UI.match.phase==='solo_pick' && UI.match.soloMyRole===d.r){
      const p=P(d.p);
      UI.match.soloMyChamp=(p&&p.champs&&p.champs.length)?p.champs.slice().sort((a,b)=>b.p-a.p)[0].c:(CHAMP_KEYS.find(k=>CH[k].roles.includes(d.r))||CHAMP_KEYS[0]);
    }
    save(); render();
  },
  sell:d=>{ if(guardMatchActive()) return; UI.modal=sellModal(d.p,bidsFor(d.p)); render(); },
  acceptBid:d=>{ if(guardMatchActive()) return; sellPlayer(d.p,d.t,+d.price); UI.modal=null; save(); render(); toast('出售成功'); },
  release:d=>{ if(guardMatchActive()) return; UI.modal=()=>`<h3>确定与 ${esc(playerTag(P(d.p)))} 解约？</h3><p>需支付半年薪违约金（${fmtMoney(P(d.p).salary*0.5)}），选手将成为自由球员。</p><div class="btns"><button class="btn" data-a="doRelease" data-p="${esc(d.p)}">确定解约</button><button class="btn ghost" data-a="closeModal">取消</button></div>`; render(); },
  doRelease:d=>{ if(guardMatchActive()) return; releasePlayer(d.p); UI.modal=null; save(); render(); },
  startEv:()=>{ if(guardMatchActive()) return; startEvent(); save(); render(); },
  offer:d=>{ if(guardMatchActive()) return; clearTimeout(UI._t); UI.offerCash=null; UI.offerCashRaw=null; UI.offerGive=null; UI.modal=offerModal(d.p); render(); },
  doOffer:d=>{ if(guardMatchActive()) return; const p=P(d.p); const cash=p.team?offerCashNow(p):0; const r=makeOffer(d.p,cash,UI.offerGive||null); if(r.ok){ UI.modal=null; UI.offerCash=null; UI.offerCashRaw=null; UI.offerGive=null; save(); } toast(r.msg); render(); },
  export:()=>{ if(S) openExportModal(JSON.stringify(S), SaveSlots.active); },
  copyExp:()=>{ const t=document.getElementById('expt'); navigator.clipboard.writeText(t.value).then(()=>toast('已复制'),()=>{ t.select(); toast('请手动复制选中的文本'); }); },
  dlExp:()=>{ const ex=UI.exp||{}; try{ const b=new Blob([ex.text||''],{type:'application/json'}); const a=document.createElement('a'); a.href=URL.createObjectURL(b); a.download=ex.file||'lol-manager.json'; a.click(); }catch(e){ toast('当前环境不支持下载，请用复制'); } },
  reset:()=>ACT.slotDelete({n:SaveSlots.active}),
  // ---- 比赛 / 1v1 / BP 交互 ----
  toggleLocked:()=>{ if(UI.match){ UI.match.showLocked=!UI.match.showLocked; render(); } },
  soloRole:d=>{
    const M=UI.match; if(!M || !SOLO_ROLES.includes(d.r)) return;
    M.soloMyRole = d.r;
    const myLu = lineupMap(M.item.m[M.me==='A'?'a':'b']);
    const p = myLu[d.r];
    M.soloMyChamp = (p && p.champs && p.champs.length) ? p.champs.slice().sort((a,b)=>b.p-a.p)[0].c : (CHAMP_KEYS.find(k=>CH[k].roles.includes(d.r)) || CHAMP_KEYS[0]);
    render();
  },
  soloChamp:d=>{ if(UI.match){ UI.match.soloMyChamp = d.c; render(); } },
  startSolo:()=>{
    const M=UI.match;
    if(!M || M.phase!=='solo_pick') return;   // 防止重复开赛/重复结算
    if(!checkLineupBeforeMatch()) return;
    const m=M.item.m, me=M.me, op=me==='A'?'B':'A';
    const myTeamKey = m[me==='A'?'a':'b'], oppTeamKey = m[op==='A'?'a':'b'];
    const myLu = lineupMap(myTeamKey);
    const myPl = myLu[M.soloMyRole];
    const myPick = { role: M.soloMyRole, pid: myPl?myPl.pid:null, champ: M.soloMyChamp };
    const oppPick = defaultSoloPick(oppTeamKey);
    const soloOpts = soloSimOpts(M);
    const g = me==='A' ? createSolo(m.a, m.b, myPick, oppPick, soloOpts) : createSolo(m.a, m.b, oppPick, myPick, soloOpts);
    M.solo = null;
    M.phase = 'solo_watch';
    Watch.start({ kind:'solo', g, teamA:m.a, teamB:m.b, me, onEnd: w=>{
      if(UI.match!==M || M.solo || M.phase!=='solo_watch') return;
      const res = soloResult(w.g);
      M.solo = res;
      M.chooser = res.winner;
      M.pendingSolo = soloReplayData(res);
      if(M.chooser !== me){
        const opSide = aiChooseSide(oppTeamKey, myTeamKey, M.locked, matchCtx(M).gameSeed);
        M.soloAiBlue = opSide === 'blue' ? op : me;
      }
      render();
    }});
    render();
  },
  // 跳过 1v1：只用玩家选定的选手和英雄，复用 startSolo 后立即跑完结算
  skipSolo:()=>{
    const M=UI.match;
    if(!M || M.phase!=='solo_pick') return;
    ACT.startSolo();
    if(UI.match===M && M.phase==='solo_watch' && !M.solo) Watch.control('skip');
  },
  wSpeed:d=>{ Watch.control('speed', d.v); render(); },
  wPause:()=>{ Watch.control('pause'); render(); },
  wTab:()=>{ Watch.control('tab'); render(); },
  wSlow:()=>{ Watch.control('slow'); render(); },
  wPane:d=>{ Watch.control('pane', d.v); render(); },
  wSkip:()=>{ Watch.control('skip'); },
  wExit:()=>{ Watch.stop(); UI.replay=null; render(); },
  openReplay:d=>{
    const r = findReplay(d.id);
    if(!r || !(r.rec || r.solo)){ toast('这局只保留了比分数据，没有回放'); return; }
    UI.modal = null;
    UI.replay = { id:r.id, kind: d.k==='solo' || !r.rec ? 'solo' : 'g5' };
    startReplayWatch(r, UI.replay.kind);
    render();
  },
  replayKind:d=>{ const r = UI.replay && findReplay(UI.replay.id); if(!r) return; UI.replay.kind = d.k; startReplayWatch(r, d.k); render(); },
  keepReplay:d=>{ const res = toggleKeepReplay(d.id); toast(res.msg); if(res.ok) save(); render(); },
  soloEnterDraft:()=>{
    const M=UI.match; if(!M) return;
    if(!checkLineupBeforeMatch()) return;
    const blue = M.soloAiBlue || (M.me==='A'?'B':'A');
    setupDraft(blue);
    render();
  },
  aiSideEnterDraft:()=>{
    const M=UI.match; if(!M || M.phase!=='choose') return;
    if(!checkLineupBeforeMatch()) return;
    const blue = M.aiChosenBlue || (M.me==='A'?'B':'A');
    setupDraft(blue);
    render();
  },
  chooseSideOnly:d=>{
    const M=UI.match, me=M.me, op=me==='A'?'B':'A';
    if(!checkLineupBeforeMatch()) return;
    const blue = d.c==='blue' ? me : op;
    setupDraft(blue);
    render();
  },
  dFilter:d=>{ UI.match.filter=d.r; render(); },
  dSel:d=>{ UI.match.sel=d.c; UI.match.roleSel=d.r||null; render(); },
  dRole:d=>{ UI.match.roleSel=d.r; render(); },
  dSwap:d=>{
    const M=UI.match; if(!M||!M.draft) return;
    if(!M.swapFrom){
      if(!M.draft.picks[M.me][d.r]) return;
      M.swapFrom = d.r; render(); return;
    }
    if(M.swapFrom === d.r){ M.swapFrom = null; render(); return; }
    if(swapDraftRoles(M.draft, M.me, M.swapFrom, d.r)){
      toast(`已交换 ${ROLE_CN[M.swapFrom]} 与 ${ROLE_CN[d.r]} 英雄`);
    }
    M.swapFrom = null; render();
  },
  dLock:()=>{
    const M=UI.match; if(!M||!M.sel) return;
    const cur=draftSide(M.draft); if(!cur || cur.side!==M.me) return;
    let role=null, allowOff=false;
    if(cur.kind==='pick'){
      const chk = canPickChamp(M.draft, M.me, M.sel);
      allowOff = chk.offrole;
      role = M.roleSel && chk.openRoles.includes(M.roleSel) ? M.roleSel : null;
    }
    if(draftAct(M.draft, M.sel, role, allowOff)){
      const lockedC = M.sel;
      M.sel=null; M.roleSel=null; M.swapFrom=null;
      triggerLockFlash(cur.kind, lockedC);
      queueAI(); render();
    } else toast('该英雄无法选择（没有空余对应位置）');
  },
  dAuto:()=>{ const M=UI.match; stopBpClock(); autoDraftRest(M.draft); M.phase='ready'; M.sel=null; M.swapFrom=null; render(); },
  playGame:()=>{
    const M=UI.match; if(!M||!M.draft) return;
    stopBpClock();
    const G = createGame5(M.draft, {record:true});
    M.phase = 'live';
    Watch.start({ kind:'g5', g:G, me:M.me, onEnd: w=>{
      if(UI.match!==M) return;
      const g = game5Result(w.g);
      storeUserReplay(M, g);
      endUserGame(g);
      render();
    }});
    render();
  },
  nextGame:()=>{ const M=UI.match; enterNextGamePhase(M); render(); },
  autoSeries:()=>{
    const M=UI.match;
    if(!M || M._autoSettling || !canAutoSeriesNow()) return;   // 防止连点重复结算；仅可跳阶段的系列赛可自动模拟
    M._autoSettling = true;
    const m=M.item.m; const need=Math.ceil(m.bo/2);
    stopBpClock(); Watch.stop();
    const play = d => { const g = playGame(d, {record:true}); storeUserReplay(M, g); endUserGame(g); };
    if(M.phase==='draft'||M.phase==='ready'){ autoDraftRest(M.draft); play(M.draft); }
    while(M.wa<need&&M.wb<need){
      if(!M.chooser){ const r = simSolo1v1(m.a, m.b, null, null, soloSimOpts(M)); M.chooser = r.winner; M.pendingSolo = soloReplayData(r); }
      const other = M.chooser==='A'?'B':'A';
      const sidePick = aiChooseSide(m[M.chooser==='A'?'a':'b'], m[other==='A'?'a':'b'], M.locked, matchCtx(M).gameSeed);
      const blue = sidePick==='blue' ? M.chooser : other;
      const d=newDraft(m.a,m.b,blue,M.locked); setDraftCtx(M, d); autoDraftRest(d); play(d);
    }
    ACT.finishSeries();
    // 自动模拟结算：直接打开本系列赛详情，展示每局实际熟练度增加量
    if(m.id && Array.isArray(m.gm) && m.gm.some(g=>g && Array.isArray(g.masteryChanges) && g.masteryChanges.length)){ UI.modal = matchDetail(m.id); render(); }
  },
  finishSeries:()=>{
    const M=UI.match; const m=M.item.m;
    stopBpClock(); Watch.stop();
    finishSeries(m,M.wa,M.wb,M.games,true); afterMatch(M.item.st,m);
    const won=m.w===S.user; addNews(`${won?'✅':'❌'} ${teamName(m.a)} ${M.wa}:${M.wb} ${teamName(m.b)}（${m.label}）`);
    UI.match=null; UI.matchSuspended=false; save(); render(); toast(won?'系列赛获胜！':'系列赛失利');
  },
};
// 耗时的整段模拟（同步计算可能要好几秒）：点下后立即加锁并显示「模拟中…」遮罩，
// 计算期间排队的多余点击在解锁前全部丢弃，避免连点落到重绘后新出现的按钮上
const HEAVY_ACTS = new Set(['skipPhase','simStage','skipToMine','simMyMatch','nextAiMatch','autoSeries']);
function runBusy(label, fn){
  UI.busy = true;
  const ov = document.createElement('div');
  ov.className = 'busy-mask'; ov.setAttribute('role','status'); ov.setAttribute('aria-live','polite');
  ov.innerHTML = `<div class="busy-box"><i class="busy-spin"></i><b>${esc(label)}</b><small>请稍候，计算完成前点击无效</small></div>`;
  document.body.appendChild(ov);
  requestAnimationFrame(()=>setTimeout(()=>{
    const fail = err => { console.error(err); toast('模拟出错，可点「刷新」重新载入（进度已自动保存）'); };
    const done = () => setTimeout(()=>{ ov.remove(); UI.busy = false; }, 300);
    let r;
    try{ r = fn(); }catch(err){ fail(err); done(); return; }
    if(r && typeof r.then === 'function') r.then(done, err=>{ fail(err); done(); });
    else done();
  }, 0));
}
document.addEventListener('click', e=>{
  if(UI.busy){
    if(e.target.closest('[data-a]') || e.target.closest('.busy-mask')){ e.preventDefault(); e.stopPropagation(); }
    return;
  }
  if(typeof BGM!=='undefined') BGM.unlock();
  // 手机触屏点击词条徽章时优先展示海克斯解释框，不误触外层选手卡详情
  if(window.matchMedia && matchMedia('(hover: none)').matches){
    const tipEl = e.target.closest('.trchip[data-tip], .tchip[data-tip], .bt-tag[data-tip], .rg-tag[data-tip], .sp-chip[data-tip], .rs-pool [data-tip]');
    if(tipEl && typeof HexTip!=='undefined'){
      e.preventDefault(); e.stopPropagation();
      HexTip.showFor(tipEl, true);
      return;
    }
  }
  const el=e.target.closest('[data-a]'); if(!el) return;
  const a=el.dataset.a, f=ACT[a]; if(!f) return;
  e.preventDefault();
  if(HEAVY_ACTS.has(a)){ const ds = Object.assign({}, el.dataset); runBusy(a==='nextAiMatch'?'正在模拟…':'正在模拟比赛…', ()=>f(ds)); }
  else f(el.dataset);
});
document.addEventListener('input', e=>{
  const el=e.target;
  if(el.classList && el.classList.contains('bgm-vol-slider') && typeof BGM!=='undefined'){
    BGM.setVolume(Number(el.value)/100);
    const b = el.closest('.bgm-vol-wrap')?.querySelector('b');
    if(b) b.textContent = el.value + '%';
  }
});
document.addEventListener('change', e=>{
  const el=e.target;
  if(el.classList && el.classList.contains('bgm-imp') && el.files[0] && typeof BGM!=='undefined'){
    const key = el.dataset.track;
    BGM.importFile(key, el.files[0]).then(()=>{ render(); toast('音频已导入并保存'); }).catch(()=>toast('音频导入失败，请确认文件格式'));
    return;
  }
  if(el.dataset.f){ UI.mk[el.dataset.f] = el.type==='checkbox'? el.checked : el.value; render(); }
  if(el.dataset.d==='avail' && UI.match){ UI.match.onlyAvail = el.checked; render(); }
  if(el.name==='bp-turn-sec'){ UI.bpTurnSaved = setBpTurnSeconds(el.value); render(); }
  if(el.name==='ai-bp-level'){ UI.aiBpSaved = setAiBpLevel(el.value); render(); }
  if(el.dataset.o==='give'){ UI.offerGive=el.value; refreshOfferEval(el.dataset.p); }
  if(el.classList && el.classList.contains('imp-slot') && el.files[0]){
    const n = SaveSlots.valid(el.dataset.n);
    el.files[0].text().then(async t=>{
      try{
        const data = migrateSave(JSON.parse(t));
        if(!data || !data.teams || !data.user) throw new Error('bad save');
        data._sync = makeSyncStamp();
        await StorageBridge.writeSaveText(JSON.stringify(data), n);
        setSlotSummary(n, makeSaveSummary(data));
        render(); toast(`已导入到存档 ${n}`);
        if(CloudSync.isLoggedIn()) CloudSync.syncOnLaunch(false,{slot:n});
      }catch(x){ toast('存档格式错误'); }
    });
  }
  if(el.id==='photo-pack' && el.files[0]){ PhotoPack.importFile(el.files[0]).then(()=>toast(`已导入 ${PhotoPack.count()} 张选手照片`), x=>toast('导入失败：'+(x && x.message || '无法保存'))).then(()=>render()); }
  if(el.id==='imp' && el.files[0]){ el.files[0].text().then(t=>{ try{ S=migrateSave(JSON.parse(t)); save(); render(); toast('导入成功'); }catch(x){ toast('存档格式错误'); } }); }
});
document.addEventListener('input', e=>{
  const el=e.target;
  if(el.dataset.f==='q'){
    UI.mk.q=el.value;
    clearTimeout(UI._t);
    UI._t=setTimeout(()=>{
      if(UI.modal) return;
      render();
      const input = document.querySelector('[data-f=q]');
      if(input){ input.focus(); input.setSelectionRange(input.value.length,input.value.length); }
    },300);
  }
  if(el.dataset.d==='q' && UI.match){ UI.match.q=el.value; clearTimeout(UI._t); UI._t=setTimeout(()=>{ render(); const i=document.querySelector('[data-d=q]'); if(i){ i.focus(); i.setSelectionRange(i.value.length,i.value.length);} },220); }
  if(el.dataset.o==='cash'){
    // 只保留数字；不重绘整个弹窗，只刷新评估文字，输入框内容与光标保持原样
    const digits=el.value.replace(/[^0-9]/g,'');
    if(digits!==el.value){ const pos=Math.max(0,(el.selectionStart||digits.length)-(el.value.length-digits.length)); el.value=digits; try{ el.setSelectionRange(pos,pos); }catch(x){} }
    UI.offerCashRaw=digits; UI.offerCash=digits===''?0:Math.max(0,parseInt(digits,10)||0);
    refreshOfferEval(el.dataset.p);
  }
});
// ================= 夺冠庆祝（全屏庆祝层：光芒 / 奖杯 / 烟花彩带 / 合成音效 / 振动） =================
// 挂在 body 上独立于 #app，不受 render() 整页重绘影响；每个冠军只庆祝一次（记录在 S.titlesSeen）
const Celebrate = (()=>{
  const INFO = {
    lpl_s1:{name:'LPL 第一赛段', cat:'lpl', short:' LPL ', tier:1},
    lpl_s2:{name:'LPL 第二赛段', cat:'lpl', short:' LPL ', tier:1},
    lpl_s3:{name:'LPL 第三赛段', cat:'lpl', short:' LPL ', tier:1},
    lec_s1:{name:'LEC Versus', cat:'lec', short:' LEC ', tier:1},
    lec_s2:{name:'LEC 春季赛', cat:'lec', short:' LEC ', tier:1},
    lec_s3:{name:'LEC 夏季赛', cat:'lec', short:' LEC ', tier:1},
    fst:{name:'全球先锋赛', cat:'fst', short:'先锋赛', tier:2},
    msi:{name:'MSI 季中冠军赛', cat:'msi', short:' MSI ', tier:2},
    ewc:{name:'电竞世界杯 EWC', cat:'ewc', short:' EWC ', tier:2},
    worlds:{name:'英雄联盟全球总决赛', cat:'worlds', short:' S 赛', tier:3},
  };
  // 经典模式的赛事名随年份变化（春季赛/夏季赛、MSI/MSC），以事件自带名称为准
  const infoOf = ev => { const b=INFO[ev.type]; return b && ev.info && ev.info.name ? {...b, name:ev.info.name} : b; };
  const MUTE_KEY = 'em_celebrate_mute';
  const reduced = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  let open = false, chain = false, raf = 0, actx = null, timers = [];
  const keyOf = (ev, i) => `${S.year}-${i}-${ev.type}`;
  const isMuted = () => { try{ return localStorage.getItem(MUTE_KEY)==='1'; }catch(e){ return false; } };

  function wonKeys(){
    const out = [];
    (S.events||[]).forEach((ev,i)=>{ if(ev && ev.done && INFO[ev.type] && ev.res && ev.res.champ===S.user) out.push([keyOf(ev,i), ev]); });
    return out;
  }
  // 按赛事分别统计队史冠军数（历年存档 + 本赛季已完成赛事）
  function titleCount(cat){
    let n = 0;
    for(const h of (S.history||[])){
      if(h.year === S.year) continue;
      if(cat==='lpl'||cat==='lec') n += (h[cat]||[]).filter(k=>k===S.user).length;
      else if(h[cat]===S.user) n++;
    }
    for(const ev of (S.events||[])) if(ev.done && INFO[ev.type] && INFO[ev.type].cat===cat && ev.res && ev.res.champ===S.user) n++;
    return Math.max(1, n);
  }
  function finalMatch(ev){
    let last = null;
    for(const st of (ev.stages||[])) for(const m of (st.matches||[])) if(m && m.w && (m.a===S.user || m.b===S.user)) last = m;
    return last && last.w===S.user ? last : null;
  }

  function check(){
    if(!S || open || chain || UI.match || UI.replay) return;
    const won = wonKeys();
    if(!Array.isArray(S.titlesSeen)){ S.titlesSeen = won.map(x=>x[0]); return; }   // 老存档：已拿过的冠军不补放
    const nxt = won.find(([k])=>!S.titlesSeen.includes(k));
    if(!nxt) return;
    S.titlesSeen.push(nxt[0]);
    const inf = infoOf(nxt[1]), n = titleCount(inf.cat);
    try{ addNews(`🏆 ${teamName(S.user)} 夺得 ${S.year} ${inf.name}冠军！队史第 ${n} 个${inf.short}冠军`); }catch(e){}
    save();
    setTimeout(()=>show(nxt[1], n), 60);
  }

  const TROPHY = `<svg viewBox="0 0 120 140" class="cb-cup" aria-hidden="true"><defs>
    <linearGradient id="cbg" x1="0" x2="1"><stop offset="0" stop-color="#8a6420"/><stop offset=".35" stop-color="#ffe7a3"/><stop offset=".6" stop-color="#e2b24c"/><stop offset="1" stop-color="#7a561a"/></linearGradient>
    <linearGradient id="cbg2" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#f7d57e"/><stop offset="1" stop-color="#8a6420"/></linearGradient></defs>
    <path d="M30 14h60v26c0 22-12 38-30 42-18-4-30-20-30-42z" fill="url(#cbg)" stroke="#5c4012" stroke-width="2"/>
    <path d="M30 22H14c0 20 8 30 20 32M90 22h16c0 20-8 30-20 32" fill="none" stroke="url(#cbg)" stroke-width="7" stroke-linecap="round"/>
    <rect x="53" y="82" width="14" height="20" fill="url(#cbg2)"/><path d="M36 102h48l6 14H30z" fill="url(#cbg)" stroke="#5c4012" stroke-width="2"/>
    <rect x="26" y="116" width="68" height="14" rx="2" fill="#3b2a10" stroke="#c89b3c" stroke-width="2"/>
    <path d="M60 30l5 10 11 1-8 8 2 11-10-5-10 5 2-11-8-8 11-1z" fill="#fff6d6" opacity=".9"/>
    <path d="M38 20c2 18 6 30 14 38" stroke="#fff" stroke-opacity=".55" stroke-width="4" fill="none" stroke-linecap="round"/></svg>`;

  function show(ev, n){
    const inf = infoOf(ev); const tier = inf.tier; const me = T(S.user) || {};
    const fm = finalMatch(ev);
    const opp = fm ? (fm.a===S.user ? fm.b : fm.a) : (ev.res.runner||null);
    const sc = fm && fm.s ? (fm.a===S.user ? `${fm.s[0]} : ${fm.s[1]}` : `${fm.s[1]} : ${fm.s[0]}`) : '';
    const roster = starters(S.user);
    const head = tier===3 ? '世界冠军！' : tier===2 ? '国际赛冠军！' : '冠军！';
    const sub = tier===3 ? `${esc(me.name||me.short||'')} 站上世界之巅` : `${esc(me.name||me.short||'')} 捧起 ${esc(inf.name)}冠军奖杯`;
    open = true;
    const el = document.createElement('div');
    el.id = 'celebrate'; el.className = `cb-wrap tier${tier}`;
    el.setAttribute('role','dialog'); el.setAttribute('aria-modal','true'); el.setAttribute('aria-label', `${inf.name}冠军`);
    el.innerHTML = `<div class="cb-flash"></div><div class="cb-rays"></div><div class="cb-glow"></div><canvas class="cb-fx"></canvas>
      <button class="cb-mute" type="button" title="音效开关">${isMuted()?'🔇':'🔊'}</button>
      <div class="cb-card">
        <div class="cb-eyebrow">${S.year} · ${esc(inf.name)}</div>
        <div class="cb-cupwrap">${TROPHY}<i class="cb-shine"></i></div>
        <h1 class="cb-title">${head}</h1>
        <div class="cb-team">${esc(me.short||'')}</div>
        <p class="cb-sub">${sub}</p>
        <div class="cb-count">队史第 <b>${n}</b> 个${esc(inf.short)}冠军</div>
        ${opp ? `<div class="cb-final">决赛 ${sc?`<b>${esc(sc)}</b> `:''}击败 ${esc((T(opp)||{}).short||opp)}</div>` : ''}
        ${roster.length ? `<div class="cb-roster">${roster.map((p,i)=>`<span style="--d:${(0.9+i*0.12).toFixed(2)}s"><small>${ROLE_CN[p.role]||''}</small><b>${esc(playerTag(p))}</b></span>`).join('')}</div>` : ''}
        <button class="cb-go" type="button">${fmvpOf(fm)?'颁发 FMVP ▶':'继续 ▶'}</button>
      </div>`;
    document.body.appendChild(el);
    document.body.classList.add('cb-lock');
    const close = () => {
      if(!open) return; open = false; cancelAnimationFrame(raf); timers.forEach(clearTimeout); timers = [];
      document.removeEventListener('keydown', onKey);
      el.classList.add('out'); document.body.classList.remove('cb-lock');
      const fv = fmvpOf(fm); if(fv) chain = true;
      setTimeout(()=>{ el.remove(); if(fv) showFmvp(ev, fm, fv); else { check(); if(maybeOpenYouthModal()) render(); if(typeof BGM!=='undefined') BGM.sync(); } }, 380);
    };
    const onKey = e => { if(e.key==='Escape' || e.key==='Enter'){ e.preventDefault(); close(); } };
    document.addEventListener('keydown', onKey);
    el.querySelector('.cb-go').addEventListener('click', close);
    el.querySelector('.cb-mute').addEventListener('click', e=>{
      const m = !isMuted(); try{ localStorage.setItem(MUTE_KEY, m?'1':'0'); }catch(x){}
      e.currentTarget.textContent = m?'🔇':'🔊'; if(m && actx){ try{ actx.suspend(); }catch(x){} } else if(!m){ if(actx) actx.resume(); else fanfare(tier); }
    });
    setTimeout(()=>{ const b = el.querySelector('.cb-go'); if(b) b.focus({preventScroll:true}); }, 50);
    try{ if(navigator.vibrate) navigator.vibrate(tier===3?[180,80,180,80,500]:[120,60,120,60,300]); }catch(e){}
    if(!isMuted()) fanfare(tier);
    if(typeof BGM!=='undefined') BGM.sync();
    if(!reduced()) fireworks(el.querySelector('.cb-fx'), tier);
  }

  // ---------- FMVP 庆祝页（冠军页之后弹出；决赛 m.fmvp 由引擎 computeSeriesFmvp 给出） ----------
  function fmvpOf(fm){
    if(!fm) return null;
    let f = fm.fmvp || null;
    if(!f && Array.isArray(fm.gm) && fm.gm.length && typeof computeSeriesFmvp==='function'){ try{ f = computeSeriesFmvp(fm, fm.gm); }catch(e){ f = null; } }
    return f && f.pid ? f : null;
  }
  function fmvpStats(fm, pid){
    const side = fm.w===fm.a ? 'sa' : 'sb';
    const st = {k:0,d:0,a:0,games:0,mvps:0,champs:[],dmgPct:[],role:null};
    for(const g of (fm.gm||[])){
      const rows = g && g[side] || []; const row = rows.find(x=>x && x.pid===pid); if(!row) continue;
      st.games++; st.k += row.k||0; st.d += row.d||0; st.a += row.a||0; st.role = st.role || row.r;
      if(g.mvp===pid) st.mvps++;
      if(row.c && !st.champs.includes(row.c)) st.champs.push(row.c);
      const tot = rows.reduce((t,x)=>t+(Number(x.dmg)||0),0);
      if(tot>0 && Number.isFinite(row.dmg)) st.dmgPct.push(row.dmg/tot*100);
    }
    return st;
  }
  const MEDAL = `<svg viewBox="0 0 120 150" class="cb-cup fm-medal" aria-hidden="true"><defs>
    <linearGradient id="fmg" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#fff3c4"/><stop offset=".45" stop-color="#f0c35a"/><stop offset="1" stop-color="#8a5a12"/></linearGradient></defs>
    <path d="M34 4h20l12 44H46z" fill="#c8283f"/><path d="M86 4H66L54 48h20z" fill="#2f6fd6"/>
    <circle cx="60" cy="92" r="46" fill="url(#fmg)" stroke="#5c4012" stroke-width="3"/><circle cx="60" cy="92" r="35" fill="none" stroke="#fff6d6" stroke-opacity=".6" stroke-width="2"/>
    <path d="M60 66l7.6 15.4 17 2.5-12.3 12 2.9 16.9L60 104.8 44.8 112.8l2.9-16.9-12.3-12 17-2.5z" fill="#fff6d6"/></svg>`;
  function showFmvp(ev, fm, fv){
    const inf = INFO[ev.type]; const tier = inf.tier; const me = T(S.user) || {};
    const pl = P(fv.pid); const st = fmvpStats(fm, fv.pid);
    const role = (pl && pl.role) || st.role;
    const kda = st.games ? ((st.k+st.a)/Math.max(1,st.d)).toFixed(1) : '-';
    const dmg = st.dmgPct.length ? (st.dmgPct.reduce((a,b)=>a+b,0)/st.dmgPct.length).toFixed(1)+'%' : '-';
    let career = 0;
    try{ if(pl && typeof playerHonors==='function') career = (playerHonors(pl).fmvp||[]).length; }catch(e){ career = 0; }
    const tag = fv.tag || (pl ? playerTag(pl) : fv.pid);
    chain = false; open = true;
    const el = document.createElement('div');
    el.id = 'celebrate'; el.className = `cb-wrap tier${tier} fm-wrap`;
    el.setAttribute('role','dialog'); el.setAttribute('aria-modal','true'); el.setAttribute('aria-label', `${inf.name} FMVP`);
    el.innerHTML = `<div class="cb-flash"></div><div class="cb-rays"></div><div class="cb-glow"></div><canvas class="cb-fx"></canvas>
      <div class="cb-card">
        <div class="cb-eyebrow">${S.year} · ${esc(inf.name)} · Finals MVP</div>
        <div class="cb-cupwrap${pl&&playerPhoto(pl)?' has-ava':''}">${pl&&playerPhoto(pl)?playerAvatar(pl,'xl'):MEDAL}<i class="cb-shine"></i></div>
        <h1 class="cb-title">FMVP</h1>
        <div class="cb-team fm-name">${esc(tag)}</div>
        <p class="cb-sub">${esc(me.short||me.name||'')} · ${esc(ROLE_CN[role]||'')}${pl&&pl.name&&pl.name!==tag?` · ${esc(pl.name)}`:''}</p>
        ${career ? `<div class="cb-count">生涯第 <b>${career}</b> 个 FMVP</div>` : ''}
        ${st.games ? `<div class="fm-stats">
          <span style="--d:1.0s"><small>决赛 K/D/A</small><b>${st.k}/${st.d}/${st.a}</b></span>
          <span style="--d:1.1s"><small>KDA</small><b>${kda}</b></span>
          <span style="--d:1.2s"><small>单局 MVP</small><b>${st.mvps}/${st.games}</b></span>
          <span style="--d:1.3s"><small>场均伤害占比</small><b>${dmg}</b></span>
        </div>` : ''}
        ${st.champs.length ? `<div class="fm-champs">${st.champs.map(c=>`<span title="${esc(champName(c))}">${champAvatar(c,'sm')}<small>${esc(champName(c))}</small></span>`).join('')}</div>` : ''}
        <button class="cb-go" type="button">继续 ▶</button>
      </div>`;
    document.body.appendChild(el);
    document.body.classList.add('cb-lock');
    const close = () => {
      if(!open) return; open = false; cancelAnimationFrame(raf); timers.forEach(clearTimeout); timers = [];
      document.removeEventListener('keydown', onKey);
      el.classList.add('out'); document.body.classList.remove('cb-lock');
      setTimeout(()=>{ el.remove(); check(); if(maybeOpenYouthModal()) render(); if(typeof BGM!=='undefined') BGM.sync(); }, 380);
    };
    const onKey = e => { if(e.key==='Escape' || e.key==='Enter'){ e.preventDefault(); close(); } };
    document.addEventListener('keydown', onKey);
    el.querySelector('.cb-go').addEventListener('click', close);
    setTimeout(()=>{ const b = el.querySelector('.cb-go'); if(b) b.focus({preventScroll:true}); }, 50);
    if(!isMuted()) fanfare(1);
    if(!reduced()) fireworks(el.querySelector('.cb-fx'), 1);
  }

  // ---------- 粒子：彩带 + 烟花 ----------
  function fireworks(cv, tier){
    const ctx = cv.getContext('2d'); const dpr = Math.min(2, window.devicePixelRatio||1);
    let w = 0, h = 0;
    const fit = () => { w = cv.clientWidth; h = cv.clientHeight; cv.width = Math.round(w*dpr); cv.height = Math.round(h*dpr); };
    fit();
    const COLS = ['#ffd76a','#c89b3c','#fff3c4','#0ac8b9','#4aa3ff','#ff5a6e','#ffffff','#f7a8ff'];
    const parts = [], rockets = [];
    const rnd = (a,b)=>a+Math.random()*(b-a);
    const confetti = (count, x0, spread) => { for(let i=0;i<count;i++){ parts.push({k:'c', x:x0!=null?x0:rnd(0,w), y:x0!=null?h*0.62:rnd(-h*0.4,-10), vx:x0!=null?rnd(-spread,spread):rnd(-1,1), vy:x0!=null?rnd(-15,-8):rnd(1,3), r:rnd(0,6.28), vr:rnd(-0.25,0.25), sw:rnd(5,10), sh:rnd(8,15), c:COLS[i%COLS.length], life:1, fade:0 }); } };
    const burst = (x,y,col) => { const N = tier===3?90:tier===2?70:55; const sp = tier===3?7.5:6;
      for(let i=0;i<N;i++){ const a = Math.PI*2*i/N + rnd(-0.05,0.05), v = rnd(sp*0.45, sp); parts.push({k:'s', x, y, vx:Math.cos(a)*v, vy:Math.sin(a)*v, c: Math.random()<0.75?col:'#fff6d6', life:1, fade:rnd(0.010,0.018), tr:[]}); }
      if(!isMuted()) boom(); };
    const launch = () => { const col = COLS[Math.floor(Math.random()*COLS.length)]; rockets.push({x:rnd(w*0.12,w*0.88), y:h+10, vx:rnd(-1,1), vy:-rnd(h*0.017+7, h*0.02+9), ty:rnd(h*0.12,h*0.42), c:col}); };
    // 开场：两侧彩带炮 + 顶部彩带雨
    confetti(tier===3?140:90, w*0.04, 9); confetti(tier===3?140:90, w*0.96, 9); confetti(tier===3?160:100);
    const total = tier===3?14000:tier===2?10000:7500; const t0 = performance.now();
    let nextRocket = 300;
    let last = t0;
    const loop = now => {
      if(!cv.isConnected) return;
      if(cv.clientWidth !== w || cv.clientHeight !== h) fit();
      const dt = Math.min(2.5, (now-last)/16.7); last = now; const el = now - t0;
      if(el > nextRocket && el < total){ launch(); if(tier>=2 && Math.random()<0.45) launch(); nextRocket = el + rnd(tier===3?260:380, tier===3?620:900); }
      if(el < total && Math.random() < (tier===3?0.5:0.3)*dt) confetti(1);
      ctx.setTransform(dpr,0,0,dpr,0,0); ctx.clearRect(0,0,w,h);
      for(let i=rockets.length-1;i>=0;i--){ const r = rockets[i]; r.x += r.vx*dt; r.y += r.vy*dt; r.vy += 0.12*dt;
        ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(r.x, r.y, 2.4, 0, 6.28); ctx.fill();
        ctx.fillStyle = 'rgba(255,215,106,.35)'; ctx.fillRect(r.x-1, r.y, 2, 16);
        if(r.y <= r.ty || r.vy >= 0){ burst(r.x, r.y, r.c); rockets.splice(i,1); } }
      ctx.globalCompositeOperation = 'lighter';
      for(let i=parts.length-1;i>=0;i--){ const p = parts[i];
        if(p.k==='s'){ p.vx *= Math.pow(0.975,dt); p.vy = p.vy*Math.pow(0.975,dt) + 0.06*dt; p.x += p.vx*dt; p.y += p.vy*dt; p.life -= p.fade*dt;
          if(p.life<=0){ parts.splice(i,1); continue; }
          ctx.globalAlpha = Math.max(0,p.life); ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, 2.2, 0, 6.28); ctx.fill(); }
      }
      ctx.globalCompositeOperation = 'source-over';
      for(let i=parts.length-1;i>=0;i--){ const p = parts[i]; if(p.k!=='c') continue;
        p.vx = p.vx*Math.pow(0.985,dt) + Math.sin((now/400)+p.sw)*0.03*dt; p.vy = Math.min(p.vy + 0.22*dt, 3.2); p.x += p.vx*dt; p.y += p.vy*dt; p.r += p.vr*dt;
        if(p.y > h+30){ parts.splice(i,1); continue; }
        ctx.globalAlpha = 1; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.scale(1, Math.cos(now/180+p.sw));
        ctx.fillStyle = p.c; ctx.fillRect(-p.sw/2, -p.sh/2, p.sw, p.sh); ctx.restore(); }
      ctx.globalAlpha = 1;
      if(el < total || parts.length || rockets.length) raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
  }

  // ---------- 合成音效：号角 + 礼炮（Web Audio，无音频文件） ----------
  function audio(){
    const AC = window.AudioContext || window.webkitAudioContext; if(!AC) return null;
    if(!actx) actx = new AC(); if(actx.state==='suspended') actx.resume(); return actx;
  }
  function horn(ac, freq, t, dur, vol){
    const o1 = ac.createOscillator(), o2 = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
    o1.type = 'sawtooth'; o2.type = 'square'; o1.frequency.value = freq; o2.frequency.value = freq*1.003;
    f.type = 'lowpass'; f.frequency.setValueAtTime(900, t); f.frequency.linearRampToValueAtTime(2600, t+0.08); f.frequency.linearRampToValueAtTime(1500, t+dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t+0.04); g.gain.setValueAtTime(vol, t+dur*0.7); g.gain.exponentialRampToValueAtTime(0.0001, t+dur);
    o1.connect(f); o2.connect(f); f.connect(g); g.connect(ac.destination);
    o1.start(t); o2.start(t); o1.stop(t+dur+0.05); o2.stop(t+dur+0.05);
  }
  function fanfare(tier){
    const ac = audio(); if(!ac) return; const t = ac.currentTime + 0.05;
    const N = [523.25, 659.25, 783.99, 1046.5];   // C5 E5 G5 C6
    const seq = [[0,0,0.14],[1,0.16,0.14],[2,0.32,0.14],[3,0.5,0.9]];
    const v = tier===3 ? 0.11 : 0.085;
    seq.forEach(([i,dt,d])=>{ horn(ac, N[i], t+dt, d, v); horn(ac, N[i]/2, t+dt, d, v*0.6); });
    if(tier>=2){ horn(ac, 783.99, t+1.5, 0.14, v); horn(ac, 1046.5, t+1.66, 1.0, v); horn(ac, 1318.5, t+1.66, 1.0, v*0.7); horn(ac, 523.25, t+1.66, 1.0, v*0.6); }
  }
  function boom(){
    const ac = audio(); if(!ac) return; const t = ac.currentTime;
    const len = Math.floor(ac.sampleRate*0.6), buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
    for(let i=0;i<len;i++) d[i] = (Math.random()*2-1) * Math.pow(1-i/len, 3);
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = buf; f.type = 'lowpass'; f.frequency.value = 700 + Math.random()*900; g.gain.value = 0.22;
    s.connect(f); f.connect(g); g.connect(ac.destination); s.start(t);
  }

  return { check, show, showFmvp, isOpen: ()=>open||chain, _info: INFO };
})();

// ================= 背景音乐（BGM 双轨：本地导入 / bgm/*.mp3 优先 + 内置 Web Audio 多轨合成编曲兜底） =================
const BGM = (()=>{
  const MUTE_KEY = 'em_bgm_mute';
  const VOL_KEY = 'em_bgm_vol';
  const DB_NAME = 'em_bgm_db', STORE = 'tracks';
  const TRACKS = [
    { key:'daily',     name:'平时休闲曲',      desc:'主页、大厅与运营界面背景音乐' },
    { key:'champion',  name:'夺冠庆典曲',      desc:'夺冠弹窗与决赛夺冠结算激昂主题曲' },
    { key:'bp_normal', name:'常规局 BP 战歌',  desc:'BO1 及第 1 / 2 / 4 局选人战歌' },
    { key:'bp_g3',     name:'第三把 BP · 开天', desc:'第 3 局选人战歌（推荐导入《开天》）' },
    { key:'bp_g5',     name:'第五把 BP · 战歌', desc:'BO5 决胜局战歌（推荐导入《Silver Scrapes》）' }
  ];
  const LABEL = Object.fromEntries(TRACKS.map(t=>[t.key, t.name]));
  let ac = null, master = null, synthTimer = null, step = 0;
  let audioEl = null, curTrack = null, curDuck = 1, unlocked = false;
  const customUrls = {};
  const assetState = {}; // undefined | 'ok' | 'no'
  let dbPromise = null;

  const isMuted = () => { try{ return localStorage.getItem(MUTE_KEY)==='1'; }catch(e){ return false; } };
  const getVolume = () => { try{ const v=parseFloat(localStorage.getItem(VOL_KEY)); return Number.isFinite(v)?clamp(v,0,1):0.55; }catch(e){ return 0.55; } };
  const hasCustom = k => !!customUrls[k];
  const currentLabel = () => curTrack ? (LABEL[curTrack]||'') : '';

  function openDb(){
    if(dbPromise) return dbPromise;
    dbPromise = new Promise(resolve=>{
      try{
        if(!window.indexedDB) return resolve(null);
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = () => { if(!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE); };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      }catch(e){ resolve(null); }
    });
    return dbPromise;
  }
  async function loadCustomTracks(){
    const db = await openDb(); if(!db) return;
    await Promise.all(TRACKS.map(t=>new Promise(res=>{
      try{
        const tx = db.transaction(STORE, 'readonly').objectStore(STORE).get(t.key);
        tx.onsuccess = () => { if(tx.result instanceof Blob) customUrls[t.key] = URL.createObjectURL(tx.result); res(); };
        tx.onerror = () => res();
      }catch(e){ res(); }
    })));
  }
  async function importFile(key, file){
    const db = await openDb();
    if(customUrls[key]){ try{ URL.revokeObjectURL(customUrls[key]); }catch(e){} }
    customUrls[key] = URL.createObjectURL(file);
    if(db){
      await new Promise((res, rej)=>{
        const tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).put(file, key);
        tx.oncomplete = () => res();
        tx.onerror = () => rej(tx.error);
      });
    }
    if(curTrack === key){ const k = curTrack; curTrack = null; playTrack(k, curDuck); }
  }
  async function clearCustom(key){
    const db = await openDb();
    if(customUrls[key]){ try{ URL.revokeObjectURL(customUrls[key]); }catch(e){} delete customUrls[key]; }
    if(db){
      await new Promise(res=>{
        const tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).delete(key);
        tx.oncomplete = () => res();
        tx.onerror = () => res();
      });
    }
    if(curTrack === key){ const k = curTrack; curTrack = null; playTrack(k, curDuck); }
  }

  function ensureAc(){
    const AC = window.AudioContext || window.webkitAudioContext;
    if(!AC) return null;
    if(!ac){ ac = new AC(); master = ac.createGain(); master.gain.value = 0.0001; master.connect(ac.destination); }
    if(ac.state === 'suspended') ac.resume().catch(()=>{});
    return ac;
  }
  function stopSynth(){ if(synthTimer){ clearInterval(synthTimer); synthTimer = null; } }
  function stopAudioEl(){ if(audioEl){ try{ audioEl.pause(); audioEl.currentTime = 0; }catch(e){} } }
  function applyGain(){
    const vol = isMuted() ? 0 : getVolume() * curDuck;
    if(audioEl) audioEl.volume = clamp(vol, 0, 1);
    if(master && ac){
      try{ master.gain.cancelScheduledValues(ac.currentTime); master.gain.setTargetAtTime(Math.max(0.0001, vol * 0.42), ac.currentTime, 0.12); }catch(e){}
    }
  }

  // 合成器音色工具
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
  function tone(freq, t, dur, type, vol, cutoff){
    if(!ac || !master || !freq) return;
    const o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
    o.type = type || 'triangle'; o.frequency.setValueAtTime(freq, t);
    f.type = 'lowpass'; f.frequency.setValueAtTime(cutoff || 1800, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f); f.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.03);
  }
  function kick(t, vol){
    if(!ac || !master) return;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(135, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.2);
  }
  function hat(t, vol){
    if(!ac || !master) return;
    const len = Math.floor(ac.sampleRate * 0.05), buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
    for(let i=0;i<len;i++) d[i] = (Math.random()*2-1) * Math.pow(1 - i/len, 2);
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = buf; f.type = 'highpass'; f.frequency.value = 5200; g.gain.value = vol;
    s.connect(f); f.connect(g); g.connect(master); s.start(t);
  }

  // 5 首内置风格编曲（按 16 分音符/8 分音符步进循环）
  const PATTERNS = {
    // 平时休闲轻松曲：温暖电钢琴和弦分解（84 BPM）
    daily: {
      ms: 357,
      tick(s, t){
        const chords = [[53,60,64,69],[52,59,62,67],[50,57,60,64],[48,55,59,64]];
        const c = chords[Math.floor(s/8) % 4];
        const i = s % 8;
        if(i===0) tone(mtof(c[0]-12), t, 2.4, 'sine', 0.14, 700);
        if(i===0||i===4) c.forEach(n=>tone(mtof(n), t, 0.9, 'triangle', 0.045, 1300));
        const mel = [76,0,72,74,76,0,79,0, 74,0,71,72,74,0,76,0];
        const m = mel[s % mel.length];
        if(m) tone(mtof(m), t, 0.55, 'sine', 0.075, 1600);
        if(i%4===2) hat(t, 0.018);
      }
    },
    // 夺冠慷慨激昂主题曲：辉煌铜管进行曲（124 BPM）
    champion: {
      ms: 242,
      tick(s, t){
        const bass = [48,48,55,55,57,57,53,55];
        const lead = [72,0,72,74,76,0,79,76, 81,0,79,76,74,0,72,0, 76,0,79,81,84,0,83,81, 79,0,76,74,72,0,0,0];
        const b = bass[Math.floor(s/4) % bass.length];
        if(s%4===0){ kick(t, 0.22); tone(mtof(b), t, 0.85, 'sawtooth', 0.09, 950); }
        if(s%2===1) hat(t, 0.03);
        const n = lead[s % lead.length];
        if(n){ tone(mtof(n), t, 0.42, 'sawtooth', 0.085, 2400); tone(mtof(n-12), t, 0.42, 'square', 0.045, 1400); }
      }
    },
    // 常规局 BP（第 1/2/4 局及 BO1）：紧凑战术低音脉冲（118 BPM）
    bp_normal: {
      ms: 254,
      tick(s, t){
        const bass = [38,38,38,41, 38,38,45,43, 36,36,36,40, 34,34,36,40];
        const arp  = [62,65,69,74, 62,65,69,72, 60,64,67,72, 58,62,65,69];
        tone(mtof(bass[s%16]), t, 0.22, 'sawtooth', 0.11, 700);
        tone(mtof(arp[s%16]), t, 0.18, 'triangle', 0.055, 1900);
        if(s%4===0) kick(t, 0.18);
        if(s%2===1) hat(t, 0.025);
      }
    },
    // BP 第三把 · 致敬《开天》国风高燃重鼓点五声羽调战歌（136 BPM）
    bp_g3: {
      ms: 220,
      tick(s, t){
        const bass = [45,45,45,45, 43,43,43,43, 41,41,43,43, 45,45,48,43];
        const penta = [69,0,72,74,76,0,79,76, 74,0,72,69,72,0,74,0, 81,0,79,76,74,76,79,0, 76,74,72,69,69,0,0,0];
        if(s%2===0) tone(mtof(bass[Math.floor(s/2)%16]), t, 0.36, 'sawtooth', 0.12, 850);
        if(s%4===0 || s%16===6 || s%16===14) kick(t, 0.28);
        if(s%2===1) hat(t, 0.035);
        const n = penta[s % penta.length];
        if(n){ tone(mtof(n), t, 0.34, 'sawtooth', 0.095, 2800); tone(mtof(n-12), t, 0.34, 'triangle', 0.06, 1500); }
      }
    },
    // BP 第五把 · 致敬《Silver Scrapes》经典 BO5 决胜局电音切分 Riff（140 BPM）
    bp_g5: {
      ms: 214,
      tick(s, t){
        // 标志性 F# 小调切分电音合成器律动（呜哇-哇-哇切分感）
        const riff = [66,0,66,69, 0,66,73,0, 71,0,69,66, 0,64,66,0, 66,0,66,69, 0,73,76,0, 73,0,71,69, 66,0,64,0];
        const bass = [42,42,42,42, 42,42,45,45, 40,40,40,40, 38,38,40,40];
        if(s%2===0) kick(t, 0.26);
        if(s%2===1) hat(t, 0.04);
        tone(mtof(bass[Math.floor(s/2)%16]), t, 0.2, 'sawtooth', 0.12, 900);
        const n = riff[s % riff.length];
        if(n){ tone(mtof(n), t, 0.22, 'sawtooth', 0.11, 3200); tone(mtof(n+12), t, 0.16, 'square', 0.04, 2400); }
      }
    }
  };

  function startSynth(key){
    stopAudioEl(); stopSynth();
    const ctx = ensureAc(); if(!ctx) return;
    const pat = PATTERNS[key] || PATTERNS.daily;
    step = 0;
    applyGain();
    const runStep = () => {
      if(isMuted() || !ac || ac.state!=='running') return;
      pat.tick(step++, ac.currentTime + 0.03);
    };
    runStep();
    synthTimer = setInterval(runStep, pat.ms);
  }

  function playExternal(url, fallbackKey){
    stopSynth();
    if(!audioEl){ audioEl = new Audio(); audioEl.loop = true; audioEl.preload = 'auto'; }
    audioEl.oncanplay = null; audioEl.onerror = null;
    audioEl.src = url;
    applyGain();
    const p = audioEl.play();
    if(p && p.catch) p.catch(()=>{ if(curTrack===fallbackKey) startSynth(fallbackKey); });
    audioEl.onerror = () => {
      if(!customUrls[fallbackKey]) assetState[fallbackKey] = 'no';
      if(curTrack === fallbackKey) startSynth(fallbackKey);
    };
  }

  function playTrack(key, duck){
    curDuck = duck;
    if(isMuted() || !unlocked){ curTrack = key; stopSynth(); stopAudioEl(); return; }
    if(curTrack === key){ applyGain(); return; }
    curTrack = key;
    if(customUrls[key]){ playExternal(customUrls[key], key); return; }
    if(assetState[key] !== 'no' && location.protocol !== 'file:'){
      playExternal(`./bgm/${key}.mp3`, key);
      return;
    }
    startSynth(key);
  }

  function desiredTrack(){
    // 1. 夺冠弹窗或刚夺冠的决赛结算页 -> 慷慨激昂主题曲
    if(document.getElementById('celebrate')) return { key:'champion', duck:1.0 };
    const M = UI.match;
    if(M && !UI.matchSuspended){
      const m = M.item?.m;
      if(M.phase === 'result'){
        const need = Math.ceil((m?.bo||1)/2);
        const fin = Math.max(M.wa, M.wb) >= need;
        const myWon = (M.me==='A' ? M.wa : M.wb) >= need;
        if(fin && myWon && /决赛/.test(m?.label||'')) return { key:'champion', duck:1.0 };
        return { key:'daily', duck:0.85 };
      }
      if(M.phase === 'draft' || M.phase === 'ready' || M.phase === 'live'){
        const gNo = M.games.length + 1;
        const key = (gNo === 5 && (m?.bo||0) >= 5) ? 'bp_g5' : (gNo === 3 ? 'bp_g3' : 'bp_normal');
        return { key, duck: M.phase === 'live' ? 0.45 : 1.0 };
      }
      if(M.phase === 'solo_watch' && !M.solo) return { key:'bp_normal', duck:0.45 };
    }
    return { key:'daily', duck:0.85 };
  }

  function sync(){
    const { key, duck } = desiredTrack();
    playTrack(key, duck);
  }
  function unlock(){
    if(unlocked) return;
    unlocked = true;
    sync();
  }
  function toggleMute(){
    const next = !isMuted();
    try{ localStorage.setItem(MUTE_KEY, next ? '1' : '0'); }catch(e){}
    unlocked = true;
    if(next){ stopSynth(); stopAudioEl(); }
    else { const k = curTrack; curTrack = null; sync(); if(!curTrack && k) playTrack(k, curDuck); }
  }
  function setVolume(v){
    const nv = clamp(Number(v)||0, 0, 1);
    try{ localStorage.setItem(VOL_KEY, String(nv)); }catch(e){}
    applyGain();
  }

  loadCustomTracks();
  return { TRACKS, sync, unlock, toggleMute, isMuted, getVolume, setVolume, hasCustom, importFile, clearCustom, currentLabel };
})();

// ================= 零延迟海克斯游戏风词条解释框（替代原生慢速 title） =================
const HexTip = (()=>{
  let box = null, curEl = null, hideTimer = null;
  function ensure(){
    if(box && box.isConnected) return box;
    box = document.createElement('div');
    box.id = 'hex-tip';
    box.className = 'hex-tip';
    box.style.display = 'none';
    document.body.appendChild(box);
    return box;
  }
  function position(el){
    const b = ensure();
    const r = el.getBoundingClientRect();
    const bw = b.offsetWidth || 220, bh = b.offsetHeight || 56;
    let left = r.left + r.width/2 - bw/2;
    left = Math.max(8, Math.min(window.innerWidth - bw - 8, left));
    let top = r.top - bh - 10;
    if(top < 8) top = r.bottom + 10;
    if(top + bh > window.innerHeight - 8) top = Math.max(8, window.innerHeight - bh - 8);
    b.style.left = left + 'px';
    b.style.top = top + 'px';
  }
  function showFor(el, autoClose){
    const txt = el && el.getAttribute('data-tip');
    if(!txt) return hide();
    clearTimeout(hideTimer);
    curEl = el;
    const title = el.getAttribute('data-tip-title') || '';
    const b = ensure();
    b.innerHTML = `${title?`<div class="ht-title">${esc(title)}</div>`:''}<div class="ht-body">${esc(txt)}</div>`;
    b.style.display = 'block';
    position(el);
    if(autoClose) hideTimer = setTimeout(hide, 2800);
  }
  function hide(){
    clearTimeout(hideTimer);
    curEl = null;
    if(box) box.style.display = 'none';
  }
  document.addEventListener('pointerover', e=>{
    if(e.pointerType === 'touch') return;
    const el = e.target.closest && e.target.closest('[data-tip]');
    if(el) showFor(el, false);
  });
  document.addEventListener('pointerout', e=>{
    if(e.pointerType === 'touch' || !curEl) return;
    const rel = e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('[data-tip]');
    if(rel !== curEl) hide();
  });
  document.addEventListener('scroll', ()=>{ if(curEl) hide(); }, true);
  return { showFor, hide };
})();

let _refreshing = false;
async function doRefresh(){
  if(_refreshing) return; _refreshing = true;
  try{ stopBpClock(); Watch.stop(); }catch(e){}
  try{
    if(S){
      S._sync = makeSyncStamp();
      setSlotSummary(SaveSlots.active, makeSaveSummary(S));
      await StorageBridge.writeSaveText(JSON.stringify(S), SaveSlots.active);
      try{ CloudSync.schedulePush(S); }catch(e){}
      try{ sessionStorage.setItem(RESUME_KEY, String(SaveSlots.active)); }catch(e){}
    }
  }catch(e){ console.warn(e); }
  location.reload();
}
const RESUME_KEY = 'em_resume_slot';
async function bootApp(){
  await StorageBridge.init();
  await PhotoPack.load();
  // 先标记为存档页，开机同步只更新各存档位的文件，不会直接跳进某个存档
  UI.entry = 'lobby';
  await refreshSlots();
  await CloudSync.init();
  if(typeof CloudSync.startAutoSync === 'function') CloudSync.startAutoSync();
  if(CloudSync.isLoggedIn()){
    // 已记住上次登录：若有云端恢复的档或本地档，直接进入第2屏（或已在主页）
    if(S) UI.savePreview = makeSaveSummary(S);
    UI.entry = 'lobby';
  } else {
    // 未登录：始终先展示第 1 屏（登录 / 游客独立门户），绝不与战队混在一起
    UI.entry = 'gate';
  }
  // 「刷新」按钮重新载入后：直接回到刷新前的存档位主页
  let resume = null; try{ resume = sessionStorage.getItem(RESUME_KEY); sessionStorage.removeItem(RESUME_KEY); }catch(e){}
  if(resume && !CloudSync.conflict && await load(resume)){ UI.entry = 'lobby'; UI.view = 'home'; }
  render();
  if(typeof AppUpdater !== 'undefined') AppUpdater.check(false).then(r=>{ if(r && r.hasUpdate) render(); });
}
document.addEventListener('keydown', e=>{
  if(e.key==='Enter'){
    if(e.target.id==='auth-otp'){ e.preventDefault(); ACT.cloudVerifyOtp(); }
    else if(e.target.id==='auth-email' || e.target.id==='auth-pass' || e.target.id==='auth-pass2'){
      e.preventDefault();
      (UI.authTab==='register' ? ACT.cloudSignUp : ACT.cloudSignIn)();
    }
  }
});
// 桌面端鼠标悬停英雄卡片弹出海克斯情报浮层（解释 🔥 / ↑ / 👑 / ⚠，无括号数字）
document.addEventListener('mouseover', e=>{
  const card = e.target.closest('.ch-card[data-ch]');
  const tip = document.getElementById('ch-tip');
  if(!tip) return;
  if(!card || !UI.match || !UI.match.draft){ tip.style.display='none'; return; }
  const k = card.dataset.ch;
  const ch = CH[k]; if(!ch){ tip.style.display='none'; return; }
  const info = champBadgeInfo(UI.match.draft, UI.match, k);
  tip.innerHTML = `<div class="ct-hd"><b>${esc(ch.cn)}</b><small>${esc(ch.k)}</small></div>
    <div class="ct-meta">${esc(info.metaText)}</div>
    ${info.badges.length ? `<ul class="ct-list">${info.badges.map(b=>`<li class="${b.cls}"><span>${b.icon}</span>${esc(b.text)}</li>`).join('')}</ul>`
      : `<div class="ct-none">常规可用英雄，无特殊版本或招牌标记</div>`}`;
  tip.style.display = 'block';
  const r = card.getBoundingClientRect();
  const tw = tip.offsetWidth || 240, th = tip.offsetHeight || 90;
  let left = r.left + r.width/2 - tw/2;
  left = Math.max(10, Math.min(window.innerWidth - tw - 10, left));
  let top = r.top - th - 10;
  if(top < 10) top = r.bottom + 10;
  tip.style.left = left + 'px';
  tip.style.top = top + 'px';
});
document.addEventListener('mouseout', e=>{
  if(e.target.closest('.ch-card[data-ch]') && !(e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('.ch-card[data-ch]'))){
    const tip = document.getElementById('ch-tip');
    if(tip) tip.style.display='none';
  }
});
window.addEventListener('load', bootApp);

// 经典模式：降级后首页顶部显示换队入口
{ const _home=VIEWS.home; VIEWS.home=()=>relegationBanner()+_home(); }
