const assert = require('node:assert/strict');
const { load } = require('./harness.js');
const run = load();

const res = run(`(()=>{
  Math.random = srand(20261128);
  newGame('TES');

  // 1. Opening regional killer tags: 11 historical players start active
  const openingTagged = Object.values(S.players).filter(p => (p.regionTags||[]).length > 0);
  const openingTagsOk = openingTagged.length === 11 &&
    openingTagged.every(p => playerRegionalTags(p).some(t => t.active === true)) &&
    ['Bin','BrokenBlade','Gumayusi','Hans Sama','Kael','Keria','Labrov','Shanks','SkewMond','Tarzan','Viper']
      .every(tag => openingTagged.some(p => playerTag(p) === tag));

  // 2. Hysteresis (acquire >=8 with n>=10, keep at 5..8, lose <5) and +1 matchRating effect
  const p = P(T('TES').lineup.MID);
  p.regionRec = {}; p.regionTags = [];
  const baseLck = matchRating(p, p.role, { intl:true, ko:false, oppRegion:'LCK' });
  const baseLec = matchRating(p, p.role, { intl:true, ko:false, oppRegion:'LEC' });
  // 9 wins at 0.5 expected => n=9, s=4.5, edge=450/21=21.4% but n<10 => NOT acquired yet
  for(let i=0;i<9;i++) updatePlayerRegionalRec(p, 'LCK', true, 0.5, true);
  const notYetAt9 = !p.regionTags.includes('LCK');
  // 10th win => n=10, s=5.0, edge=500/22=22.7% >= 8 => acquired!
  const newsBeforeAcq = S.news.length;
  updatePlayerRegionalRec(p, 'LCK', true, 0.5, true);
  const acqAt10 = p.regionTags.includes('LCK') && S.news.length > newsBeforeAcq;
  const boostedLck = matchRating(p, p.role, { intl:true, ko:false, oppRegion:'LCK' });
  const unboostedLec = matchRating(p, p.role, { intl:true, ko:false, oppRegion:'LEC' });
  const ratingBonusOk = Math.abs((boostedLck - baseLck) - 1) < 1e-9 && Math.abs(unboostedLec - baseLec) < 1e-9;

  // Bring edge down to ~6.5% (between 5 and 8) => MUST stay active (hysteresis!)
  // Start fresh rec: n=10, s=1.5 => edge = 150/22 = 6.82%
  p.regionRec.LCK = { n:10, s:1.8 };
  updatePlayerRegionalRec(p, 'LCK', false, 0.3, true); // n=11, s=1.5 => edge = 150/23 = 6.52%
  const keptBetween5and8 = p.regionTags.includes('LCK') && playerRegionalTags(p).find(x=>x.region==='LCK')?.active === true;
  // Drop below 5%: lose 1 game at 0.6 => n=12, s=0.9 => edge = 90/24 = 3.75% < 5 => lost!
  const newsBeforeLose = S.news.length;
  updatePlayerRegionalRec(p, 'LCK', false, 0.6, true);
  const lostBelow5 = !p.regionTags.includes('LCK') && S.news.length > newsBeforeLose &&
    playerRegionalTags(p).find(x=>x.region==='LCK')?.active === false;
  const ratingAfterLose = matchRating(p, p.role, { intl:true, ko:false, oppRegion:'LCK' });
  const ratingRevertedOk = Math.abs(ratingAfterLose - baseLck) < 1e-9;

  // 3. FMVP tie-breakers (perf -> mvps -> KDA) + works with keep=false
  const blgPids = ROLES.map(r => T('BLG').lineup[r]);
  const dummyM = { a:'BLG', b:'TES', bo:3, nid:'GF', label:'总决赛', ctx:{intl:false, ko:true} };
  const mkRow = (pid, k, d, a) => ({ pid, tag:playerTag(P(pid)), k, d, a });
  // Give pid[0] and pid[1] identical perf in game1+game2, pid[0] has 1 MVP while pid[1] has 0 MVP but higher KDA
  // Actually gamePerf includes +0.6 for MVP, so craft exact equal perf:
  // pid[0]: game1 (kda=3 => 0 + 0.6 mvp = 0.6), game2 (kda=3 => 0) => perf=0.6, mvps=1
  // pid[1]: game1 (kda=4.8 => +0.6), game2 (kda=3 => 0) => perf=0.6, mvps=0
  const g1 = { w:'A', pA:0.5, mvp:blgPids[0], sa:[mkRow(blgPids[0],3,1,0), mkRow(blgPids[1],24,5,0)], sb:[], picks:{A:{},B:{}}, bans:{A:[],B:[]} };
  const g2 = { w:'A', pA:0.5, mvp:blgPids[2], sa:[mkRow(blgPids[0],3,1,0), mkRow(blgPids[1],3,1,0)], sb:[], picks:{A:{},B:{}}, bans:{A:[],B:[]} };
  const fmvpTie = computeSeriesFmvp({ a:'BLG', b:'TES', w:'BLG' }, [g1, g2]);
  const fmvpTieOk = fmvpTie && fmvpTie.pid === blgPids[0];

  // 4. Legacy save migration idempotence
  const legacy = structuredClone(S);
  legacy.honors = [{ year:2025, worlds:'T1', runner:'BLG' }];
  for(const pl of Object.values(legacy.players)){ delete pl.regionRec; delete pl.regionTags; delete pl.mvpN; }
  const newsBeforeMig = legacy.news.length;
  const m1 = migrateSave(legacy);
  const snap1 = JSON.stringify(m1.honors);
  const m2 = migrateSave(structuredClone(m1));
  const migIdempotent = snap1 === JSON.stringify(m2.honors) && m1.news.length === newsBeforeMig;
  const savedS = S;
  S = m1;
  const t1H = teamHonors('T1'), blgH = teamHonors('BLG');
  const fakerH = playerHonors(P(T('T1').lineup.MID));
  const legacyReadOk = t1H.length === 1 && t1H[0].place === 1 && t1H[0].ev === 'worlds' && t1H[0].year === 2025 &&
    blgH.length === 1 && blgH[0].place === 2 && fakerH.titles.length === 0 &&
    Object.values(S.players).filter(x => (x.regionTags||[]).length > 0).length === 11;
  S = savedS;

  // 5. Full season verification
  Math.random = srand(20261128);
  newGame('TES');
  for(let step=0; step<40; step++){
    const ev = curEvent();
    if(isRosterSetup(ev)){ finishRosterSetup(); continue; }
    if(ev.type === 'off') break;
    if(ev.type === 'window'){ ev.done = true; advanceEvent(); continue; }
    startEvent();
    while(nextReadyMatch()){
      const item = nextReadyMatch();
      simSeries(item.m, false);
      afterMatch(item.st, item.m);
    }
    advanceEvent();
  }
  const requiredEvs = ['lpl_s1','lpl_s2','lpl_s3','fst','msi','ewc','worlds'];
  const evHonors = requiredEvs.map(ev => S.honors.filter(h => h.ev === ev));
  const all7Present = evHonors.every(arr => arr.length === 1 && arr[0].champ && arr[0].runner &&
    arr[0].champRoster.length === 5 && arr[0].fmvp && arr[0].fmvpTag);
  const noRf = S.honors.every(h => h.ev !== 'lpl_rf');
  const leagues = S.honors.filter(h => h.ev === 'league');
  const all15Leagues = leagues.length === 15 &&
    ['LCK','LEC','LCS','CBLOL','LCP'].every(reg => ['s1','s2','s3'].every(sp =>
      leagues.some(h => h.region === reg && h.split === sp && h.champ && h.fmvp === null)));

  // Consistency between teamHonors and playerHonors (including after transferring a champion!)
  const worldsH = S.honors.find(h => h.ev === 'worlds');
  const champTeamH = teamHonors(worldsH.champ);
  const fmvpPlayer = P(worldsH.fmvp);
  const oldTeam = fmvpPlayer.team;
  fmvpPlayer.team = 'LGD'; // simulate transfer
  const fmvpPH = playerHonors(fmvpPlayer);
  fmvpPlayer.team = oldTeam;
  const honorsConsistent = champTeamH.some(h => h.ev === 'worlds' && h.place === 1 && h.fmvpTag === worldsH.fmvpTag) &&
    fmvpPH.titles.some(t => t.ev === 'worlds' && t.team === worldsH.champ) &&
    fmvpPH.fmvp.some(f => f.ev === 'worlds' && f.team === worldsH.champ);
  const totalMvps = Object.values(S.players).reduce((s, pl) => s + (pl.mvpN || 0), 0);
  const mvpTracked = totalMvps >= 200;
  // International regionRec updated across the season
  const intlTracked = Object.values(S.players).some(pl =>
    Object.values(pl.regionRec||{}).some(r => r.n > 0) &&
    !historicalRegionEdges(pl).length);

  return {
    openingTagsOk, notYetAt9, acqAt10, ratingBonusOk, keptBetween5and8, lostBelow5, ratingRevertedOk,
    fmvpTieOk, migIdempotent, legacyReadOk, all7Present, noRf, all15Leagues, honorsConsistent, mvpTracked, intlTracked,
    honorsCount: S.honors.length, totalMvps, worlds: { champ:worldsH.champ, runner:worldsH.runner, fmvp:worldsH.fmvpTag }
  };
})()`);

for (const [k, v] of Object.entries(res)) {
  if (typeof v === 'boolean') assert.ok(v, `honors check failed: ${k}`);
}
console.log('PASS: honors, FMVP, single-game MVP, legacy migration, and dynamic regional killer tags.',
  JSON.stringify({ honorsCount: res.honorsCount, totalMvps: res.totalMvps, worlds: res.worlds }));
