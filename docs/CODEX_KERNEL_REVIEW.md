# 给 Codex：比赛内核检查与接手说明

> 用法：把本文件全文粘贴给 Codex（或让 Codex 读取 `docs/CODEX_KERNEL_REVIEW.md`）。

## 你的角色

你是《峡谷经理人》（esports-manager）的**比赛内核负责人**。从现在起：

- **你（Codex）负责内核**：`src/sim.js`、`src/engine.js`、`data/traits/`（含特质数据的生成方法）、`tests/`。
- **Claude 负责界面与前端**：`src/ui.js`、`src/watch.js`、`src/style.css`、`src/index.tpl.html`、`build_web.py` / `build.sh` 的打包部分、`src-tauri/` 与 `scripts/`。
- 跨边界的改动（例如回放数据格式、`playGame` 返回字段）先在 PR 描述里写清楚“接口变更”，让另一方同步。

仓库规则：动手前先按 `AGENTS.md` 调用 **grill-me** 技能和用户对齐方案；回复用户用中文。

## 第一项任务：完整检查现有内核

请通读并检查以下文件，输出一份**问题清单**（按严重程度排序：bug → 数值失衡 → 性能 → 可读性），每条写明文件与行号、复现方式、建议修法。先出清单、和用户确认后再改。

### 1. `src/sim.js`

**1v1 SOLO（中路对线状态机，1 秒一步）**
- 入口：`simSolo1v1(teamA, teamB, pickA, pickB, opts)` → `createSolo` + 循环 `soloStep` + `soloResult`。
- 四种胜利条件：一血、100 补刀、一塔、10:00 起缩圈（12:00 前必分胜负）。`soloAllIn` 的 `forced` 分支是缩圈强制决斗。
- 返回值必须保持：`{teamA, teamB, A, B, winner, winReason, dur, frames, log, rec?}`。
- 检查点：胜因分布是否合理（目前约 一血 55% / 补刀 25% / 火圈 14% / 一塔 6%），英雄克制（`isRanged`、`archetype`）是否生效，选手能力差距是否体现。

**5v5 召唤师峡谷（分阶段，DT = 3 秒一步）**
- 入口：`playGame(d, opts)` → `createGame5` + 循环 `step5` + `game5Result`。
- 宏观阶段 `phaseAdj`、战力 `champPow` / `teamPow`、资源 `objTimers` / `takeObj`（小龙、峡谷先锋、虚空巢虫、男爵、远古龙、魂）、团战、推塔、回城出装（`ITEMS` / `BUILDS`）。
- 校准常数：`SIM5 = {TD, FN, SK, IT, LV, SPD, ENC, DT}`。
- `playGame` 返回字段**不得删改**：`w, dur, kA, kB, turA, turB, dragA, dragB, baronA, baronB, goldDiff, mvp, mvpTag, pA, sa, sb, events, bans, picks, blue, first, impacts`。
- 硬性不变量（测试里有）：`sum(sa.k)===kA`、`sum(sb.k)===kB`、`sum(sa.d)===kB`、`sum(sb.d)===kA`，每名选手 `0 <= a <= 本队击杀 - k`。
- 胜率要和 `evalDraft(d).pA` 校准：500 局五分位平均偏差 < 6%（目前 4.6%）。
- 性能：快速模拟每局 < 5 ms（目前测试里平均约 4 ms，P95 约 6 ms，余量偏小）。

**回放存储**：`pushReplay` / `findReplay` / `toggleKeepReplay` / `pushReplayTrim`。最近 10 局保留关键帧，最多 10 局永久保留，更早的只留比分与 KDA。

### 2. `src/engine.js`（与比赛结果相关的部分）

- BP 与阵容评估：`draftPower`、`styleEdge`、`evalDraft`（`pA = sigmoid(diff/5.2)`）。
- 状态 / 心态：五档状态、五档心态，每局最多跨一档；`settleSeriesMental`（连胜/连败放大、决赛加成、0.3×res 回归）。
- 本场实际能力：`matchRating(p, role, ctx)` = `effRating` + 心态档 × 2.0 × 压力 + 国际赛 `big`×0.5 + 淘汰赛 `ko`×0.5。
- 选手特质：`playerTraits`、`traitTags`、`initialForm`（读 `TRAITS[tag].base`）。
- 赛后联动：`applyGameImpact`（状态波动、英雄熟练度成长）。

### 3. `data/traits/traits.json`（选手历史特质）

- 来源：Leaguepedia Cargo API `ScoreboardPlayers`，2023–2026 共 198 个赛事、约 12 万条选手单局记录。
- 单局表现 = 胜负 ±0.6 + 0.4 × 按位置标准化的 log((K+A+1)/(D+1))。
- 字段：`big` 国际赛相对联赛加成，`ko` 淘汰赛相对常规赛/小组赛加成，`stab` 状态波动倍率，`res` 抗压（败后 vs 胜后），`base` 近期状态基线；`n / ni / nk` 为样本量。已按样本量收缩并扣除赛区均值与“强队结构性偏差”。
- 用户要求的手感：Chovy 大赛软脚、Faker 大赛爆发。请复核这些标签在数据上站得住，并检查是否有明显误判的选手。

## 已知待查问题（优先看）

1. **BLG 统治力过强**。用户执教 TES，跑 6 个赛季（每季 7 个冠军）统计：
   - 基线提交 `91e2b43`（旧模拟）：BLG 约拿 64% 冠军；
   - 新模拟 + 关闭特质：约 71%；
   - 新模拟 + 特质全权：约 89%（MSI 几乎全拿）；
   - 现在特质与心态按半权计入：约 79%。
   单次 6 季的波动很大，要多跑几组种子再下结论。可能的原因：阵容强度差（BLG 约 89，其他强队约 85）经过 `sigmoid(diff/5.2)` 与 BO5 叠加后被放大；连胜带来的心态上升形成正反馈；BLG 多名选手有大赛爆发特质。目标是强队仍是热门，但 MSI / 世界赛冠军分布更接近真实（多支队伍都有机会）。
2. 5v5 的 P95 耗时约 6 ms，单局平均离 5 ms 上限只有约 1 ms 余量。
3. 1v1 缩圈局最长 645 s，确认 12:00 前必分胜负在所有分支都成立。

## 不能破坏的接口（前端依赖）

前端 `src/watch.js` 直接读取以下内容，改动前请先和 Claude / 用户沟通：

- 实时观战：`createSolo(...,{record:true})` / `soloStep(g)`，`createGame5(d,{record:true})` / `step5(G)`；读取 `g.F.A/B`、`g.t`、`g.log`、`g.over`、`g.winner`、`g.wave`、`g.tw`、`g.fx`、`g.fxT`，以及 `G.t`、`G.champs`、`G.towers`、`G.front`、`G.obj`、`G.team`、`G.feed`、`G.gs`、`G.fx`、`G.over`、`G.winner`、`G.d`。
- 常量与工具：`SIM_RATE5`（1x = 每秒 15 秒游戏时间）、`SIM_RATE1`、`MAP5`、`ITEMS` / `ITEM_CN` / `itemIconUrl`、`buildTowers`、`fmtSec`。
- 回放格式（`recordOf` / `soloResult().rec`）：5v5 为 `{v, dur, blue, champs, teams, f, st, ev, feed, gs}`，`f` 每 3 秒一帧，`st` 每 12 秒一帧，`ev` 事件码 `K/B/S/T/R/O/F`；1v1 为 `{v, start, f, items, sum2}`，由 `soloFrameAt` 解码。改格式时请提升 `SIM_VER`，并保证旧存档回放能读或能安全降级。
- 录像时间约定（播放器按此解码）：`f[0]` 是开局第 0 秒，`f[k]` 对应第 3k 秒，最后一帧为终局；`st[k]` 对应第 12k 秒，最后一条为终局统计；`ev` 按发生顺序排列，同一秒内先 `S` 后 `B`（辅助装升级也要先记卖出地图集）。
- 回放摘要字段 `pl:{A,B}`：每名选手 `[选手, 英雄, 击杀, 死亡, 助攻]`，由 `ui.js` 写入，裁剪录像时必须保留。

## 接口变更

- `draftFeedback(d, champ?, role?)` 返回 A/B 两支队伍的优势与风险、A 方预测胜率 `pA`、相对上一步或候选操作的变化 `deltaA`、`partial`、`last` 和 `banReason`。同一方法用于实时和候选预览，调用不会修改 BP。未选完的阵容用暂估概率，禁用说明单独展示。
- `draftReview(d, side)`（v2.1.9）返回赛前 BP 复盘：`steps` 为该方每一步禁用/选择（`label`、`kind`、`champ`、`role`、`grade` good/ok/bad、`gap` 与当时最佳的差距、`pros`/`cons`、`better` 更好的选择；选人另有 `edge` 比常规选择的差值，禁用另有 `denied`/`cost`），`hurt` 为对手最伤该方的 1–2 手，`good`/`bad` 为总结。纯函数，不修改 BP；`ui.js` 按阵容缓存。
- 机制克制（`DRAFT_COUNTERS`）只按对手高出常规阵容的部分计分：`draftThreats` 额外返回每项威胁的 z 值（相对各位置本位英雄池的均值与方差），`counterStrength` 取 `weight×2.6×max(0, z−0.25)`，上限 1.0。下路无专属组合时按 `ADC_STYLE`×`SUP_STYLE` 类型给配合；`ENGAGE_STARTERS`＋`AOE_FOLLOWUPS` 给开团跟进加分。
- 临场发挥（v2.1.10）：`ensureSeriesForm(ctx)` 在比赛场合 `m.ctx` 上写入 `sform:{A,B}`（系列赛共享浮动，随存档保存），`simSeries` 与 `ui.js` 的 `matchCtx` 都会调用；`createGame5` 为每队生成 `G.team[side].dayForm`（`FORM_SWING.game` 本局浮动 + `sform`），`phaseAdj` 把它加到全队阶段强度上。`DRAFT_WIN_SCALE` 4.3→5.7，`evalDraft().pA` 已按新的胜率曲线重新拟合。
- `playGame` / `game5Result` 新增 `masteryChanges`。每条记录 `{pid, tag, champ, prev, next, gain}`，仅包含玩家所执教队伍。保留系列赛对局明细时，该字段也写入 `m.gm`。快模和观战共用结算。
- `playerProfTier(p, champ, value?)` 供档案和 BP 展示经过职业记录或实战培养确认的招牌。`p.ratingDelta` 和 `p.ratingYearStart` 用于能力变化展示。旧存档可缺少这些显示字段。
- `aiChoose(d, {lookahead:true})` 为实时 BP 提供对手应对和己方联动预判，`AI_DRAFT_WAIT_MS` 是每手 AI 禁选的展示时长。快模调用 `aiChoose(d)` 走单步评分。BP 与实战共用能力和阵容权重。
- 回放帧、统计和事件编码保持原格式。

### 持续战斗与赛后快照

- 5v5 主循环仍每 3 秒调用 step5。G.fights 包含进行中的战斗，可读取 id、x、y、kind、resource、start、phase、A、B。A 与 B 按英雄索引存储，phase 为 engage、brawl、chase 或 over。战斗按 1 秒子步推进，快模、观战与快进共用同一随机流。
- rec.ev 保留 原有 F、K 等事件。新增 FS、FA 和 FE，格式如下。K 的最后一列追加 fightId，无关联时为 null。秒数可落在 3 秒帧之间。
  ```js
  [t, 'FS', fightId, x, y, kind, [champIndex, ...], resource]
  [t, 'FA', fightId, actorIndex, action, targetIndexOrNull]
  [t, 'FE', fightId, winnerSide, killsA, killsB]
  ```
- action 取 engage、engageMiss、cc、ult、flash、dodge、peel、escape 或 steal。动态 G.feed 可含 fight 和 attr（包含 14 分钟对线压制 `lane`、资源提前布控与无视野探河道/被抢龙归因 `macro`、以及交锋中的 `tf`/`react`/`ment`）。录像解说元组第六位仍为可选 attr，第七位为可选 fight，过程动作可从 FA 重建。
- rec.f 保留原有每 3 秒位置和血量帧，rec.st 保留原有每 12 秒统计帧。可选 rec.fightFrames 补齐战斗中间秒，每块 14 字符，依次为 2 字符的战斗秒数、2 字符的 fightId，以及按全场 10 名英雄顺序各 1 字符的当前血量。解码沿用 dec2 / dec1，血量以 63 为满，0 为阵亡。多个战斗同时进行时，由 FS/FE 区间恢复全部进行中的战斗，同一中间秒仅写入一条按秒数严格递增的 10 人血量帧（fightId 指向该秒主活跃战斗），位置仍从相邻 rec.f 帧读取，缺省 fightFrames 的旧录像沿用原轨道。
- game5Result 和保留的系列赛单局保留 lane14、cs14 与 gd14，并追加 cs10（A、B 各按 TOP / JUG / MID / ADC / SUP 排列）、gold15（A 减 B，单位金币）及 comeback。15 分钟落后至少 2,000 且最终赢下的一方触发 comeback，未打到快照时点时相应新字段为 null。

## 经典模式接口（v2.2.0）

- 新文件 `src/classic.js`（在 engine.js 之后、sim.js 之前加载，`tests/harness.js` 已同步）。只在 `S.classic` 存在时生效。
- 它通过重新赋值包装了这些内核函数：`buildSeason`、`eventInfo`、`eventSkipPhase`、`transferWindowOpen`、`playerValue`、`splitEnd`、`intlPrize`、`ensureRoster`、`newGame`、`migrateSave`；并给 `EV.lpl_s1/s2/s3`、`EV.lpl_rf`、`EV.msi`、`EV.worlds` 加了分派：事件对象带 `classic:true` 时走经典实现，否则走原实现。新增事件类型 `c_promo`（升降级赛）。
- 事件对象新增可选字段 `ev.info`（{name,date,loc,fmt}，`eventInfo` 优先读它）、`ev.classic`、`ev.split`、`ev.cfg`。
- engine.js 改动：`finishOffseason` 里新增 `lastLplSplit()`（取本赛季最后一个已完成的 LPL 赛段，替代写死的 `lpl_s3`），经典模式不再执行 “29 岁以上自由球员随机退役”，2025 年前不生成随机新秀，并调用 `classicOffseasonHook(y)`；`ensureRoster`、`aiSuperteamChase`、`aiTransfers` 跳过 `homeTeam === S.user && debutYear === S.year` 的玩家队青训保护新秀（`isUserHomeProtected`），且 `aiSuperteamChase` / `aiTransfers` / `trimRoster` 不在同年抢挖或裁掉刚完成真实转会（`classicTransferYear === S.year`）或刚出道的真实新秀。
- 选手新增可选字段：`real`、`debutYear`、`faSeasons`、`retirePool`、`retiredYear`、`comebackYear`、`homeTeam`（玩家队满员时新秀的优先签约归属 key）、`classicTransferYear`（真实转会生效年份）；队伍新增 `defunct`、`formerRegion`、`aliases`（改名后保留的历史简称数组，`classicFindTeam` 默认先精确匹配 `short` 再回退 `aliases`）；赛区新增 `LSPL`（次级联赛，只模拟排名）与 `DEFUNCT`（已解散）。
- `window.CLASSIC`（由 `data/classic/build_classic.py` 生成）新增 `transfers` 字段（`[{year, region, team, players: [id, ...]}]`，来自 `data/classic/transfers.txt`），在 `classicOffseasonHook` 中于 `classicTeamChanges` 与 `classicDebuts` 之后由 `classicTransfers(y)` 执行（玩家执教的队伍不受影响，目标为玩家队时仅发提示新闻）。
- `CH` / `CHAMP_KEYS` / `PROFESSIONAL_HEROES` 在经典模式下会按存档年份原地移除未上线英雄（`applyChampGate`），开现行档或读档时自动恢复。

## 约束

- 零外部运行时依赖，原生 JS；`python build_web.py` 仍要产出单文件 `dist/index.html`。
- Windows / Mac / 手机 / Tauri v2 都要能跑。
- 改完运行：`python build_web.py && node tests/run.js`（测试涵盖 1v1 100 局、5v5 300 局、500 局校准、状态心态、回放、完整赛季），全部通过才能提交。
- 统计赛季冠军分布可参考：在 `tests/harness.js` 的 `load()` 之后循环 `newGame('TES')` → `simUntilUser(true)` → `advanceEvent()`，统计 `curEvent().res.champ`。

## 伤害占比接口（v2.2.1）

- `playGame` / `game5Result` 返回的 `sa` / `sb` 每行新增 `dmg`：本局对英雄伤害（近似生命值）。由 `fightTick` 的命中伤害与 `tradeLane` 的对线消耗累计，按目标等级与装备换算为生命值；不消耗随机数，不影响胜负。旧存档缺失时界面显示 “-”。
- v2.3.0 接口变更：
  - `src/champs.js` 新增 `window.HERO_COUNTERS`（跨位置技能点名克制表）并扩充 `window.LANE_COUNTERS`；
  - `src/engine.js` 扩充 `THREAT_KEYS`（新增 `immobileAp` / `frontline` / `shortRange`）与 `DRAFT_COUNTERS`（新增 `Nocturne` 等 20 条），新增 `heroCounter(a, b)`、存档跨年归档字段 `S.seasonArchive`、S 赛后青训即时确认状态 `S.pendingYouth`（`prepareYouthDraft` / `decideYouthPlayer` / `tryPromoteReservedYouth` / `hasUndecidedYouth`），以及分层财政危机接口 `FIN_WARN_LINE = 200` / `FIN_CRISIS_LINE = -200` / `finWarnLine` / `finCrisisLine` / `inFinancialWarning` / `inFinancialCrisis`（限制付费引援与高薪续约，`forcedFireSale` 含董事会兜底注资与 `-1.5` 初始心态惩罚）；`src/classic.js` 新增 `classicPrepareUserYouth(nextYear)`；
  - `src/sim.js` 扩充 `ITEMS`，新增 `ITEM_MODS`、`CHAMP_BUILDS`（172 名英雄 `lane` / `tf` 双套出装）、`pickChampBuild`、`itemModTip`，`game5Result` 的 `sa`/`sb` 每行附带 `bs`（出装流派 `'lane'|'tf'`）。
- v2.4.0 接口变更：
  - 新增存档字段 `S.league`（缺省视为 LPL）与 `userLeague()`；LEC 存档的 `S.history[]` 多一个 `lec`；
  - 新增赛事类型 `lec_s1` / `lec_s2` / `lec_s3`，LEC 存档没有 `lpl_*` 赛事；国际赛用 `splitRank(region, split)` 取赛区名次；
  - `data/lec.json` 新增 `invites`（构建后为 `ROSTER.LEC.invites`），LEC 存档中这两支队的赛区为 `ERL`。
- 临场战术接口变更：
  - `createGame5(d, opts)` 新增 `opts.tacticSide`（`'A'|'B'`，缺省不启用）。启用后 `G.tac = {side, pending, used, last, raids}`；`step5` 在时机出现时写入 `G.tac.pending = {key, title, ask, opts:[{id,name,desc,fit,mark}]}`，每类（`jungle` / `fight` / `behind`）每局最多一次；
  - 新增 `chooseTactic(G, id)`：作答并写一条「战术」战报，`id` 为空表示交给教练组（没有加成）；`G.tac.off = true` 后不再出题；
  - 只有观战入口（`ui.js` 的 `playGame` 动作）会启用。`playGame(d)`、AI 对局、快速模拟和自动模拟不受影响，不作答时逐项结果与原比赛一致；录像格式不变；
  - 契合度常模 `TACTIC_NORM` 与加成 `TACTIC_EDGE` 在 `sim.js`，专项测试为 `node tests/tactics.js`。
