# 给 Codex：荣誉、FMVP 与赛区杀手标签（引擎接口规格）

> 前端（Claude）已按本规格接好界面，接口不存在时自动隐藏，不会报错。本文件只描述 `src/engine.js`（以及必要的 `tests/`）要做的事。用户已确认方案（2026-11-28）。

## 1. 荣誉记录 `S.honors`

### 1.1 新格式

`S.honors` 改为荣誉条目数组，每座奖杯一条：

```js
{
  year: 2026,
  ev: 'worlds',          // 'lpl_s1' | 'lpl_s2' | 'lpl_s3' | 'fst' | 'msi' | 'ewc' | 'worlds' | 'league'
  region: 'LCK',         // 仅 ev==='league' 时必填：其他赛区联赛
  split: 's2',           // 仅 ev==='league' 时必填：'s1' | 's2' | 's3'
  name: '2026 全球总决赛', // 展示名，前端直接显示
  champ: 'GEN',          // 冠军战队 key
  runner: 'BLG',         // 亚军战队 key，没有真实决赛时为 null
  champRoster: ['pid', ...],  // 夺冠时冠军队首发 5 人 pid（选手转会后荣誉仍归属个人）
  runnerRoster: ['pid', ...], // 亚军首发 5 人，没有时为 []
  fmvp: 'pid' | null,    // 见第 2 节
  fmvpTag: 'Chovy' | null
}
```

### 1.2 写入时机

- `lpl_s1` / `lpl_s2` / `lpl_s3`：季后赛结束（现有 `ev.res.champ=top8[0]` 处），冠亚军取 `top8[0]` / `top8[1]`。
- `fst` / `msi` / `ewc` / `worlds`：现有 `ev.res.champ=pl[0]` 处，亚军取 `pl[1]`。
- `league`：`splitEnd(split)` 中，对 LPL 以外五个赛区取 `regionRank(r, split)[0]` 作为该赛段联赛冠军，`runner` 取 `[1]`，`fmvp` 为 null（这些联赛不真实开打）。`name` 例：`2026 LCK 第二赛段`。
- `lpl_rf`（世界赛资格赛）不记荣誉。

### 1.3 老存档迁移（`migrateSave` / 第 85 行附近）

旧条目 `{year, worlds, runner}` 转为 `{year, ev:'worlds', name:`${year} 全球总决赛`, champ:worlds, runner, champRoster:[], runnerRoster:[], fmvp:null, fmvpTag:null}`。旧条目没有名单，前端只在战队荣誉墙显示，不计入个人。迁移要幂等。

## 2. FMVP

- 适用赛事：`lpl_s1` / `lpl_s2` / `lpl_s3` 季后赛、`fst`、`msi`、`ewc`、`worlds`（即 1.2 中有真实决赛的赛事）。
- 人选：决赛系列赛中**冠军队**出场选手，按每局 `gamePerf(row, g.mvp===pid)` 求和取最高；并列时比单局 MVP 次数，再并列比总 KDA。
- 决赛系列赛的 games 在 `finishSeries` 时可拿到（`g.sa` / `g.sb` 每行有 `pid`）。即使 `keep` 为假也要在决赛时留下计算 FMVP 所需的数据（例如在 `m.fmvp = {pid, tag}` 上直接写结果）。玩家手打、自动模拟、快进三条路径都要覆盖。
- 写入对应荣誉条目的 `fmvp` / `fmvpTag`，并 `addNews('🏅 ... 荣膺 FMVP')`。

## 3. 单局 MVP 计数

每局结算时 `P(g.mvp).mvpN = (P(g.mvp).mvpN||0) + 1`（所有比赛，包括 AI 对 AI）。旧存档缺省为 0。

## 4. 查询接口（前端调用，纯函数，不改状态）

```js
teamHonors(teamKey)
// → [{year, ev, name, place: 1|2, fmvpTag}]，place 1 = 冠军，2 = 亚军；按 year 降序、同年按赛程顺序降序

playerHonors(p)
// → {
//   titles: [{year, ev, name, team}],   // p.pid 在 champRoster 中的每一条，team 为当时战队 key
//   fmvp:   [{year, ev, name, team}],   // fmvp === p.pid 的每一条
//   mvp:    p.mvpN || 0
// }
// 均按 year 降序
```

## 5. 赛区杀手标签（动态）

### 5.1 统计

- 每名选手维护 `p.regionRec = { LCK:{n, s}, LPL:{n, s}, ... }`：仅统计**国际赛**（`ctx.intl`）中对阵该赛区战队的每一局，`n` 局数，`s` 累计 `(赢?1:0) - 赛前预期胜率`。赛前预期胜率用快模已有的胜率估计（与 `simSeries` 同一口径）。
- 初始值：`TRAITS[id].regionEdge` 里的历史数据 `[region, games, edge]` 作为先验，换算为 `n=games, s=edge*(games+12)/100`（与 `build_region_edges.py` 的收缩公式一致）。
- 边际：`edge = 100 * s / (n + 12)`（百分点）。

### 5.2 获得与失去

- 获得：`n >= 10` 且 `edge >= 8`。
- 失去：已获得的标签在 `edge < 5` 时失去（回滞，避免一两局就来回跳）。
- 历史数据中已有标签的 11 名选手开档即视为已获得。
- 状态存 `p.regionTags = ['LCK', ...]`，获得/失去时对玩家执教的队伍发新闻。
- 不做"苦手"负面标签。

### 5.3 实战效果

- 已获得的标签：对阵该赛区战队时 `matchRating` +1（仅此一项，不叠加其他加成）。需要能拿到对手赛区（`ctx` 或 `m` 上补 `oppRegion`）。

### 5.4 接口（保持现有签名）

```js
playerRegionalTags(p)
// → [{region, games, edge, label: `${region} 杀手`, active: true|false}]
// 前端只显示 active 为 true 的条目；返回字段比现在多一个 active
```

## 6. 测试

- `tests/` 增加：完整赛季后 `S.honors` 中 LPL 三个赛段、FST、MSI、EWC、Worlds 各一条且带 fmvp；五个外赛区每赛段一条 league；`playerHonors` 与 `teamHonors` 结果一致；旧存档 `{year, worlds, runner}` 迁移后可读。
- 杀手标签：构造对阵数据验证 8 获得 / 5 失去的回滞，以及 +1 只在对阵该赛区时生效。
- 冠军分布测试的阈值不应因 +1 发生明显变化。

## 接口变更（PR 描述中写明）

- `S.honors` 条目格式变更（含迁移）。
- 新增 `teamHonors(key)`、`playerHonors(p)`、`p.mvpN`、`p.regionRec`、`p.regionTags`。
- `playerRegionalTags(p)` 返回值新增 `active`，且改为动态。
