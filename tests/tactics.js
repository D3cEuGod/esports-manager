// 临场战术专项测试：node tests/tactics.js
const { load } = require('./harness.js');
let _s = 20261227;
Math.random = () => { _s = (_s + 0x6D2B79F5) >>> 0; let t = _s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const run = load();
let fails = 0;
const ok = (c, msg) => { if (!c) { fails++; console.log('  ✗ ' + msg); } else console.log('  ✓ ' + msg); };
run(`newGame('BLG')`);

console.log('\n■ 临场战术：触发时机与次数');
{
  const r = run(`(()=>{
    const ks=Object.keys(S.teams), bad=[], seen={jungle:0,fight:0,behind:0}, choices=new Set(); let same=0, n=0, wide=0;
    for(let i=0;i<24;i++){
      const a=ks[i%ks.length], b=ks[(i+5)%ks.length]; const d=newDraft(a,b,i%2?'A':'B',[]); autoDraftRest(d);
      for(let j=0;j<4;j++){
        n++;
        const side=j%2?'A':'B', seed=i*100+j+1, keys=[];
        const G=createGame5(d,{seed,tacticSide:side,record:j===0}); G.quiet=j!==0;
        while(!G.over){
          step5(G); const p=G.tac.pending; if(!p) continue;
          if(keys.includes(p.key)) bad.push('重复 '+p.key); keys.push(p.key); seen[p.key]++;
          if(p.opts.length!==3 || p.opts.some(o=>!o.name||!o.desc||!Number.isFinite(o.fit)||Math.abs(o.fit)>1)) bad.push('选项 '+p.key);
          if(p.key==='jungle' && G.t>60) bad.push('开局太晚');
          if(p.key==='behind' && (G.t<600 || (side==='A'?1:-1)*G.goldEdge>-2500)) bad.push('逆风条件');
          const o=p.opts[(i+j)%3]; choices.add(o.id);
          if(chooseTactic(G,o.id)!==p.opts.find(x=>x.id===o.id) || G.tac.pending) bad.push('作答 '+o.id);
          if(chooseTactic(G,o.id)!==null) bad.push('重复作答生效');
          if(Math.abs(tacticAdj(G))>TACTIC_EDGE.jungle+TACTIC_EDGE.behind) bad.push('加成越界');
        }
        if(keys.length>3) bad.push('超过 3 次');
        if(j===0){ const g=game5Result(G); const lines=g.rec.feed.filter(x=>x[2]==='战术'); if(lines.length!==keys.length) bad.push('战报条数'); }
        // 关闭或不作答：与没有战术的对局逐项一致
        const X=createGame5(d,{seed}); X.quiet=true; while(!X.over) step5(X);
        const Y=createGame5(d,{seed,tacticSide:side}); Y.quiet=true; while(!Y.over){ step5(Y); if(Y.tac.pending) chooseTactic(Y,null); }
        const sig=g=>[g.winner,g.t,...g.champs.map(c=>[c.k,c.d,c.a,Math.round(c.tg)].join())].join('|');
        if(sig(X)===sig(Y)) same++;
      }
    }
    return {bad:[...new Set(bad)], seen, choices:choices.size, same, n};
  })()`);
  ok(r.bad.length === 0, '每类最多一次、三选一、只能答一次：' + (r.bad.join('、') || '无异常'));
  ok(r.seen.jungle === r.n && r.seen.fight > r.n * 0.8 && r.seen.behind > 0 && r.seen.behind < r.n, `触发次数 ${JSON.stringify(r.seen)}（共 ${r.n} 局）`);
  ok(r.choices === 9, '九个选项都能选到');
  ok(r.same === r.n, `不作答时与原比赛完全一致（${r.same}/${r.n}）`);
}
console.log(fails ? `\n${fails} 项未通过` : '\n全部通过');
process.exit(fails ? 1 : 0);
