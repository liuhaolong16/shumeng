# 变更记录

> **路径说明**：本记录里的 `tools/` `test/` `docs/` `dist/` 及顶层营销文件均指**开源仓**，**不在上架包内**；本文件是开发者变更记录，不供买家按路径找文件。
> **时效**：下方各条里的定价、测试条数、哈希都是当时的历史快照，勿引用为当前值；当前定价以 `data/license-tiers.json` 的 `pricing` 为准，当前上架包以 `dist/HANDOFF-FACTS.json` 的 `facts.zip.sha256` 为准。

## 0.6.5 · 2026-12-03（版本门递增 + 对外物料版本口径统一）

**起因**：账号下已有 `0.6.4` 包，平台版本门要求包内版本严格大于当前最新版；同号包即使重建也无法提交。本轮只递增版本号并重建双包，判据、阈值、CLI、能力、定价（¥6 一次性买断）与目录结构均未改。

- **版本真源**：六处（SKILL.md / SKILL.en.md / package.json / manifest.yaml / CORE_VERSION / 构建产物）统一 `0.6.4 → 0.6.5`；顶层物料（COMMERCIAL / listing / NOTICE / PROVENANCE）同步。
- **补并行会话遗漏**：0.6.1–0.6.4 迭代时未同步的对外物料版本口径本轮一并统一到 0.6.5——`docs/store/01-listing.md`、`02-provenance.md`、`03-license-commercial.md`、`license-commercial.md`、`README.md`、`PUBLISHING.md` 的**当前态引用**；历史快照（旧版本条目、审核反馈回填）保留不篡改。
- **CHANGELOG 补账**：下方 0.6.1–0.6.4 为并行会话已提交但漏记的变更，本轮据提交 `9fe222e`/`03f1cb0`/`a1d927c`/`f900b77`/`fa2fdc6` 补记，未改任何代码。
- **验收**：以命令输出为准（`npm test` / `release:check --all` / `validate:free` / `verify-handoff --full`）。交接复算的跨仓防漂移门红灯来自插件副本（停在 0.6.1），按既有边界不触碰插件仓。
- **上传口径**：完整版用 `dist/shumeng-0.6.5.zip`，哈希以 `dist/BUILD-MANIFEST.json` 与 `dist/HANDOFF-FACTS.json` 为准；免费先行版独立资产 `shumeng-free` / `0.1.0` 按序重建。

## 0.6.1–0.6.4 · 2026-12-02 ~ 12-03（并行会话变更补记，据 git 提交实录）

- **0.6.1**（`9fe222e`）：新增 `docs/audit-skillforge-20261202.md`，skill-forge 1.8.2 审计书梦，61 fail 全在打包/文案层，无功能缺陷。
- **0.6.1**（`03f1cb0`）：修审计抓到的三类死链（61 fail → 4 fail，剩余为误报），`tools/build-store-package.mjs` 补链。
- **0.6.2**（`a1d927c`）：`styles/` 随包（修复平台驳回「内置文件缺失」），六真源升 0.6.2。
- **0.6.3**（`f900b77`）：团队成员「写作专家」显形为随包文件、补 `agents/reader.md`、新增 `tools/preflight-store-assets.mjs` 上架资产预检；六真源升 0.6.3。
- **0.6.4**（`fa2fdc6`）：上架预检扩到六口径、清空壳目录，`tools/build-store-package.mjs` 同步；六真源升 0.6.4。

## 0.6.0 · 2026-12-02（v3：自由度预算 / 常驻进度 / 审查循环可执行 / 短篇显形）

九步链路解决「按顺序把该有的都有」；这一版补的是剩下四个真缺口（先核实现状再动手，不重写已落地的部分）：

- **新增 `core/autonomy.mjs`**：写章任务预留 15%（≥320 字）的 `autonomy` 槽，只放可自取目录，明写「未注入 ≠ 不许写」「只约束硬设定、不约束怎么写」。判据：`chapterplanSelf` 被挤掉 = **fail**；无 autonomy 槽 = **warn**。
- **新增 `core/pipeline-state.mjs`**：`<书>/.pipeline-state.json` + ≤200 字一行「我做到哪了」，作为写正文时**唯一常驻记忆**；缺文件进 `warnings`，不进 `missing`（缺进度不是缺料）。
- **新增 `core/review-runner.mjs`**：`nextReviewAction` / `parseReviewReply` / `applyReviewResult` / `renderDispatch`。空回执、解析不出 verdict、判 rework 无章号一律 `skipped`（**绝不默认通过**）；打回状态机强制「从卷审重跑」；同卷 ≥3 次或读者 5 轮仍有 P0 → 硬闸。**不 spawn、不越权**，派发由宿主执行。
- **`buildPack` 增三件**：`state` / `autonomy` / `skills`（技能路由：文风档案 / 法则包 / 开篇卡 / 伏笔台账 / 红蓝对抗，只告诉挑哪 1–2 个），并显形 `volumeMode`；短篇无卷时卷简介改由「细纲·本段」顶上并记 **skipped**。
- **预算裁剪序改为**「场景 → 指针 → 自由度」，章纲与上一章末 1000 字永不裁。
- **CLI**：`state get|set`、`reviewloop --action next|apply`、`pack --slot <id>`（foreshadow/worldbook/outline/detail/synopsis/form/prevChapter）。
- **契约**：`contracts/review-receipt.schema.json`、`contracts/state.schema.json`。
- **测试**：+23 断言（含 6 条负控），全量 **290/290**；免费包裁剪门同步通过（新命令命名 `reviewloop`，避开既有 `review` 撞名）。

## 0.5.0 · 2026-12-02（小说线 v2：从六步基底长成九步完整小说引擎）

- **起因**：v1 的六步阶段机（`stages.mjs`）只回答「有没有写、过没过门」，回答不了三件事——每步该看见什么（注入面）、该写多长（字数口径）、规划件怎么被正文按需取用（标签 + 路由）。用户要求把流程从「世界书→人物卡→关系图→线索链伏笔→大纲→细纲」六步扩为完整九步引擎，并配前置拆解、上下文路由器、四类子 agent 审查与半自动/全自动两模式。
- **修法**：在 v1 之上**叠加** v2，不替换既有门、钩子、平台口径与诊断（原有资产全部保留）。新增五个纯函数模块：
  - `core/pipeline9.mjs`：五步走基底 + 九步（`STAGES9`）+ 字数口径（`BUDGET_RATIO` 1/100·1/50·1/25·1/10·1/5 与写死下限）+ 工作流路由（<8 万字不分卷=短篇跳过卷纲）+ 只读判据 `checkPipelineBook()`。**下限是硬线，容忍带 0.8–1.5 只压比例不压下限。**
  - `core/context-router.mjs`：写正文最小注入包（本章章纲 + 前后两章 + 本卷简介 + 故事简介摘段 + 出场人物卡/关系边/场景卡 + 上一章末 1000 字），其余只给指针；换章换卷显式重置；读者模式只给正文。
  - `core/planning.mjs`：九项前置拆解，覆盖率 ≥95% 且 missing=0 才放行，否则最多 4 问。
  - `core/review-contract.mjs`：卷审查/全文审查/读者/回归四类子 agent 契约（注入面、必答问题、返回结构写死），打回改完重审、读者挑不出毛病才收尾。
  - `core/orchestration.mjs`：半自动/全自动编排，`buildRunbook()` / `nextAction()` / `dispatchHint()` 给确定性指令。
- **CLI 新增**：`pipeline`（stages/budget/workflow/check）、`pack`、`tags`、`plan`、`review-contract`、`runbook` 六条命令。
- **边界**：书梦是文本判据引擎，只产规划件与注入包、不写正文、不派 agent；写盘与派发归宿主。跨仓插件副本由并行会话独立迭代，本版**不触碰插件仓**。
- **验收**：`npm test` 267/267（新增 `test/pipeline9.test.mjs` 26 条正/负控）；`release:check --all` 92/0；`validate:free` 22/0；包内 doctor/selfcheck 全绿。版本六处真源升 `0.5.0`；对外物料版本头统一。**交接复算 `verify-handoff --full` 18 pass / 2 fail，两条 fail 全在 `aigc-plugin` 组（文体门 A14/B1、sync-shumeng-source 版本不一致），源于插件仓并行会话的独立迭代；本版按边界未触碰插件仓，待用户裁定合并。**
- **上传口径**：完整版用 `dist/shumeng-0.5.0.zip`，哈希以 `dist/BUILD-MANIFEST.json` 与 `dist/HANDOFF-FACTS.json` 为准。

## 0.4.2 · 2026-12-01（补「族谱」：亲属边 → 世代分层 + 跨代校验）

**缺口证据**：`lib/relations.mjs:247` 的关系边类型里有 `亲属`，但全仓搜 `族谱|谱系|世代|lineage|generation` **零命中**，角色卡也无 `family/parent` 字段。即：能说「两人是亲属」，说不出「谁是谁的父辈、在第几代」。

- **新增** `core/lineage.mjs` + `lineage` 命令：亲子边按类型词定向（`父/母/父子/父女/母子/母女` 父辈在前，`子/女/儿子/女儿` 反向），以「无父节点 = 第 0 代」BFS 推世代。
- **四条判据**：同人有两位父/两位母（按 `gender` 区分）→ `fail`；代际环 → `fail`；父子年龄差 < `--min-gap`（默认 12）→ `fail`；同代年龄差 ≥25 → `warn`。
- **判不了必须显形**：无 `relation_graph.json` / 只有「亲属」等定不出方向的边 → `skipped`（exit 1）；两侧年龄都缺 → `ageSkipped` 计数，不当作 pass 依据。
- 产物：`--text` 人读报告、`--write` 写 `lineage.json`、机读里带 `mermaid` 谱系图。
- **只读**：不改 `relation_graph.json`、不改角色卡。
- **测试**：`test/lineage.test.mjs` 10 条断言 / 6 条负控（含 CLI 真进程）。
- **未改**：关系边类型枚举、10 条既有判据 id 与全部阈值。

## 0.4.1 · 2026-12-01（补「长期跟进」：进度看板）

**起因（诚实的那个版本）**：有人贴过一份「长篇写作能力清单」（前期架构 / 章节生产 / 一致性维护 / 修改辅助 / **长期跟进**）。当时只做了粗对齐就判定「已被 modules 01–13 覆盖、不算增量」，没有逐条取证。复核后改判：**前四段基本覆盖，第五段「长期跟进」整段没有**——在 `SKILL.md` 与 `modules/*.md` 搜「复盘 / 更新节奏 / 进度跟进 / 跨会话」零命中。

- **新增** `core/progress-board.mjs` + `progress` 命令：章状态（ok/missing/pending）、纯字数、逾期与临近到期伏笔、未收线索、缺席角色（连续 N 章未出现）、可执行的第一步、四项复盘清单；`--write` 才落 `PROGRESS.md`。
- **字数口径不另立一套**：`stripMarkup` + `pureCount` 与宿主 `lib/contracts.mjs` 逐字符同规则，由跨仓测试对拍。
- **判据可失败**：无 `chapters/` 或 `outline.json` → `skipped`（exit 1，不算通过）；缺章跳号必须点名；逾期伏笔与缺席角色必须进复盘清单。
- **分工**：跨会话记忆归宿主（goal / handoff），书梦只产文件，不内置持久状态、不做定时。
- 半覆盖三处的最小对齐：角色卡口癖读 `catchphrase || style`（插件侧已接线）；`story-ledger.json` 的 `chapters[].summary` **只定义为可选字段，读取侧尚未接线**（承接块仍读前 3 章正文，不做无凭据的宣称）。
- **测试**：`test/progress-board.test.mjs` 11 条断言 / 7 条负控（含 CLI 真进程）。
- **未改**：既有 10 条判据 id 与全部阈值；`form.json` / `outline.json` 结构；阶段机 10 步。

## 0.4.0 · 2026-12-01（补「写之前」这一侧：导演板 / 五维 / 法则包）

- **起因**：0.3.x 的能力全在**验收**（写完再判）。对照同类工作台，缺的是**写之前的骨架**：这一章四幕怎么排、章尾留哪类钩子、按哪个口吻写。
- **新增三件**：①`core/beat-board.mjs` + `board`（四幕节拍 + 六块章型积木 + 断章钩子三选一；四条结构判据：幕数、占比和、钩子候选数、每幕信号）；②`core/opening-brief.mjs` + `opening --brief true`（8 个分项折成对外 5 维；缺分项记 `null` 并标 `partial`，不给 0 分冒充）；③`styles/` 六套法则包 + `core/style-pack.mjs` + `styles --action list|show|check`（只引用 `style-profiles` 的档案名，不复制阈值）。
- **测试**：新增 3 支测试共 **30 条断言、9 条负控**（幕数/占比/钩子重复/无信号/缺包/死链/禁做不足/machine 空/owned 越界）。
- **版本六处同改**：`SKILL.md` / `SKILL.en.md` / `package.json` / `manifest.yaml` / `CORE_VERSION` / 构建产物；`COMMERCIAL` `NOTICE` `PROVENANCE` `listing` `license-commercial` 的当前版本行与 `dist` 同步重建。
- **未改**：既有 10 条判据 id 与全部阈值；`form.json` / `outline.json` schema 未变（新增字段一律 optional）；免费先行版 `shumeng-free` 仍是 `0.1.0`。
- **上传口径**：完整版请用 `dist/shumeng-0.4.0.zip`；哈希以 `dist/BUILD-MANIFEST.json` 与 `dist/HANDOFF-FACTS.json` 的 `facts.zip.sha256` 为准。

## 0.3.3 · 2026-11-30 21:35（上架简介重写后的版本门再递增）

- **起因**：`0.3.2` 包按七层关键词结构重写上架简介（`SKILL.md` description、商品页、英文镜像与元数据镜像）后，账号下已有 `0.3.2`，同号包再次无法提交，需递增版本。
- **修法**：六处版本真源（`SKILL.md` / `SKILL.en.md` / `package.json` / `manifest.yaml` / `CORE_VERSION` / 构建产物）统一升到 `0.3.3`；对外物料、发版说明与上架手册的版本号同步。免费先行版仍是独立资产 `shumeng-free` / `0.1.0`，按 `build:store` → `build:free` 顺序重建。
- **本版内容**：带上七层关键词结构的新简介——能力大类 / 原子功能 / 成品形态 / 平台适配 / 判据环节 / 差异化卖点 / 能力边界，全部锚定真实命令与数据；不改判据、阈值、CLI、能力清单、定价（¥6 一次性买断）与目录结构。
- **镜像同步**：description 是四处镜像真源链（`SKILL.md` → `manifest.yaml` → `SKILL.en.md` → `aigc-plugin` 插件副本），本版逐处对齐；英文描述里避免第二个「何时不用」信号词，否则 en-mirror 负控失效。
- **上传口径**：完整版请用 `dist/shumeng-0.3.3.zip`，旧 `0.3.2` 包作废；哈希以 `dist/BUILD-MANIFEST.json` 与 `dist/HANDOFF-FACTS.json` 的 `facts.zip.sha256` 为准。

## 0.3.2 · 2026-11-30 01:00（平台版本门递增）

- **起因**：上传 `dist/shumeng-0.3.1.zip` 时平台解析失败：「包内版本号 `0.3.1` 必须大于当前最新版本 `0.3.1`」，要求递增 `SKILL.md` 的 `version` 后重新打包。此前多次 `0.3.1` 补记虽重建了 zip，但版本号未递增，因此同号包无法再次提交。
- **修法**：版本六处真源（`SKILL.md` / `SKILL.en.md` / `package.json` / `manifest.yaml` / `CORE_VERSION` / 构建产物）统一升到 `0.3.2`；当前对外物料同步版本与更新日期。免费先行版仍是独立资产 `shumeng-free` / `0.1.0`，但按 `build:store` → `build:free` 顺序重建，避免沿用旧完整包内容。
- **未变**：判据、阈值、CLI 命令、能力清单、定价（¥6 一次性买断）、目录结构、随包样例均未改；本版只修平台版本门。
- **上传口径**：完整版请用 `dist/shumeng-0.3.2.zip`，旧 `0.3.1` 包作废；哈希以 `dist/BUILD-MANIFEST.json` 与 `dist/HANDOFF-FACTS.json` 的 `facts.zip.sha256` 为准。

## 0.3.1 补记 · 2026-11-30 00:30（修复平台审核「内置文件缺失」）

- **起因**：开放平台 2026-11-29 23:56 审核结论「文件质量检测不通过 / 资产包缺少必需资源 1 项：文件『随包样例』（`modules/11-deliver.md` 引用）/ 内置文件缺失」。
- **根因**：`modules/11-deliver.md` 第 4 步写了「看 `node bin/shumeng.mjs examples`：拿随包样例对照文件树」，但两个上架包都不含 `examples/`（`build-store-package.mjs` 把 examples 列为不进包），也没有名为「随包样例」的文件。平台按「文档引用了资源 → 包内找不到」判定，属真实悬空引用，不是误报。
- **修法（补资源，不删引用）**：新增 `examples/README.md`（标题即「随包样例」）与 5 份平铺真实样例（good-form / good-outline / good-chapter-001 / weak-form / weak-chapter-001，内容取自开源仓原样例）；`modules/11-deliver.md` 改为路径式引用 `examples/README.md`，仍保留完整版 `examples` 命令；构建器把 `examples` 加入白名单并只取根级文件（FLAT_DIRS），上架版 `SKILL.md` 的「examples 只在开源仓」改为「随包样例在 examples/」；`docs/store/02-provenance.md` 出货表同步。
- **CLI 对齐**：`bin/shumeng.mjs` 的 `examples` 原本只列子目录，上架包样例改为平铺后会返回空数组；现同时列目录与 `.md/.json` 文件，开源仓与上架包两种形态都能列全。
- **门禁加固**：新增 `tools/sample-bundle-check.mjs` 纯函数门与 `test/sample-bundle.test.mjs`（负控 + 真实包 + CLI 行为），`validate-store-package.mjs` / `validate-free-package.mjs` 各加 2 条门（stage 文件齐备 + zip 内含样例且两级）。**免费先行版与完整版两个 zip 都重建**，两版都可重新提交。
- 判据、阈值、CLI 命令、功能面均未改；免费版仍真删 11 个命令（含 `examples` 命令），只是随包样例**文件**可读。

## 0.3.1 补记 · 2026-11-29 18:58（新增免费先行版资产）

> 完整版判据、阈值、CLI、目录结构**均未改**；新增的是第二个独立资产，付费包 zip 单独重建仅因本文档与 PUBLISHING.md 变更。

- **起因**：平台要求账号下先有一个已过审资产才能发布付费技能。按用户指令做一个「砍掉部分功能」的免费版先过审拿资格。
- **新增** `tools/build-free-package.mjs`：从完整包 `dist/store/shumeng/` 裁剪出 `shumeng-free/0.1.0`。**真裁剪而非文案隐藏**：从 `bin/shumeng.mjs` 的 COMMANDS 表与 help 文案中移除 11 个命令（check / diagnose / tracks / measure / lint / trace / review / db / contracts / examples / knowledge），运行时调用返回「未知命令」exit 2；保留 7 个（doctor / stages / hitrate / opening / gates / version / help）与全部 10 条判据。
- **移除付费交付物**：COMMERCIAL.md、PROVENANCE.md、references/monetization.md、references/ref-monetization.md；SKILL.md / README.md / CHANGELOG.md / package.json 全部重写为免费版口径。无 ¥6 / ¥9 / 付费措辞。
- **新增** `tools/validate-free-package.mjs`（20 条平台视角验货门：ZIP 中央目录结构、九字段 frontmatter、真裁剪行为、doctor/gates/selfcheck 自证、无付费承诺、哈希对拍）与 `test/free-package.test.mjs`（5 测试，含 strip 函数负控）。`package.json` 加 `build:free` / `validate:free`。
- **验收**：免费包 194 文件、两级目录、1,115,486 B，sha256 `12569e55…`（以 `dist/BUILD-MANIFEST-free.json` 为准）；两次构建逐字节一致；验货门 20 pass / 0 fail；`npm test` **183/183**。
- `PUBLISHING.md` §0 路线图补入免费版前置步骤，新增 §0.5 对照表与操作纪律（过审后不要下架免费资产）。

## 0.3.1 补记 · 2026-11-29 18:48（纠正付费顺序：先入驻再发布，免费不能转付费）

> 与下方 `0.3.1` 同版本：判据、阈值、CLI、能力清单、**上架包均未改**；改的是开发者手册里的平台流程口径。

- **起因**：用户在客户端走到「提交审核」确认页，截图显示「价格：免费」且没有付费选项，问为何没问付费方式。
- **纠正此前错误口径**：上一轮答复与 `PUBLISHING.md` §0 原路线图写成「上传 → 过审 → 开通收款 → 签约 → 定价」，**顺序反了**。官方《收入变现》原文分三阶段：①开通入驻（实名资料 → 资料审核 → 微信签约）②发布付费资产（**发布时**选一次性 / 按月并定价）③管理收入。付费资格必须先拿到，否则发布页只显示免费。
- **硬约束（官方原文）**：3.1「资产选择是否付费后，后续将不支持修改」；FAQ「付费能力还在内测中，现阶段为不影响已安装用户的使用，暂不支持转付费」。**免费版一旦发布不能原地转付费**，想变现只能另发一个新资产。
- **手册修正**：§0 路线图与顺序说明重写；§5 标题由「开通收款（审核通过后）」改为「开通入驻（发布技能之前先做）」，并去掉「过审资产前置」这条社区口径；§6 补 FAQ 原文；§7 新增「发布页只显示免费」故障行；§99–112 实测回填：技能ID `os_2e2e37852a13aa40` 已生成、版本 / 名称 / 介绍 / 示例问句均正确解析 → **九类目录与 3 个额外 frontmatter 字段在上传解析阶段已通过**；云端 Node/Bash 仍未验证。
- **用户操作结论**：在确认页**不要点提交**；先去「收入变现」完成入驻，回来在发布时选付费 → 一次性付费 → ¥6，再提交审核。上架包哈希未变。

## 0.3.1 补记 · 2026-11-29 18:15（改价 ¥6 + 审核预检 P1 自主裁定）

> 与下方 `0.3.1` 同版本：**判据、阈值、CLI 行为、能力清单均未改**；改的是定价、对外口径与门禁，故不升版，但 zip 因包内文档变更而重建。

### 用户裁定：售价 ¥9 → ¥6（一次性买断模式不变）
- 唯一真源 `data/license-tiers.json` 的 `pricing.amount` / `label` / `tiers.store.price` / `how` / `note` 全量同步；全部对外文档（`COMMERCIAL.md`、`docs/store/` 四件套、`listing.md`、`license-commercial.md`、`PUBLISHING.md`、`README.md`、`references/monetization.md`）与构建器、校验器、两份商业测试里的断言同步。
- `PUBLISHING.md` 的「填 9 元」「为什么是 9 元」与费率测算按 ¥6 重算（1% → ¥5.94，30% → ¥4.2）。本文件保留历史原值，由扫描器按「开发者记录」豁免。

### 门禁盲区已堵（第 4 次漏网后）
- `tools/claim-scan.mjs`：`BOGUS_CLAIM_RE` 补「官方响应 / 随平台更新 / 随平台推送更新 / 当前 `0.x` 版本内的更新」等措辞；新增 `collectClaimTargets()` / `scanRepoClaims()` 纯函数，扫描面从「上架包内 md」扩到**全仓 md + 运行时数据 `data/license-tiers.json`**，覆盖不进包的 `docs/store/` 与 `PUBLISHING.md`。
- `tools/validate-store-package.mjs` 新增两道门：全仓（含销售物料）无无条款支撑的承诺、全仓定价唯一口径（旧价残留即红）。`test/commercial-facts.test.mjs` 补负控：新措辞真宣称必红、否定界定不误判、销售物料必须在扫描集合内、临时目录塞入违禁文案能红。
- 治理原则固化：**「随包文本 + 运行时数据 + 销售物料」三类进同一套纯函数扫描，扫描器自身必须有负控**；只扫 zip 的门不算闭环。

### P1 自主裁定（不越界 / 不删减 / 可逆）
| 项 | 裁定 | 落地 |
| --- | --- | --- |
| 云端沙箱是否给 Node ≥ 20.11 / Bash | 不可本地自证 → **如实披露运行条件**，不假装平台已承诺 | 商品页、随包 `COMMERCIAL.md`、EULA 草案、运行时 `covers` 同步写明「由平台提供，发布方不另行承诺」；开源版自跑验货路径保留 |
| 98 / 198 文件在官方未列的九类目录 | **不动结构**（扁平化等于删运行入口） | `PUBLISHING.md` 新增「平台侧待验证清单」记录 4 项与实测方法 |
| 3 个非官方 frontmatter 字段 | **保留**（前两个是调用开关，`license` 被镜像门引用） | 同上，待客户端本地导入实测 |
| `@references/` 语法 0 处 | **不改主文件**（官方仅「建议」，且受 `aigc-plugin` 防漂移门哈希约束） | 同上 |
| MIT 免费可得 + ¥6 的价值说明 | **补写** | 商品页新增「为什么还要付 6 元」段，明说不想要这四项就直接用开源版 |
| 随包 `COMMERCIAL.md` 仍写「由发布方在商品页提供书面版」 | **删空头承诺** | 改为「开源仓公开可读、无需购买即可核对」 |

**未删功能、未改阈值、未动目录结构、未改源仓 `SKILL.md`**；`aigc-plugin` 并行会话的文件一个没碰。

## 0.3.1 补记 · 2026-11-29 18:05（开放平台审核预检 P0 修复）

> 与下方 `0.3.1` 同版本：判据、阈值、CLI 行为、定价（¥9 一次性买断）**均未改**；只修对外口径与一处悬空引用，故不升版，但 zip 因包内 `SKILL.md` / `README.md` 变更而重建，以 `dist/HANDOFF-FACTS.json` 的 `facts.zip.sha256` 为准。

### 修复（对照开放平台官方文档与开发者公约逐条复算）
- **P0 · 商品页口径自相矛盾**：`docs/store/01-listing.md` 仍把「当前 `0.x` 版本内的更新」「官方响应」写成 ¥9 买到的卖点，与随包 `COMMERCIAL.md` 的「不承诺响应时限、不提供专属 SLA」「不承诺频率、期限」直接冲突，撞公约 2.3.2 / 2.5.1。改为与 `COMMERCIAL.md` 逐条一致的四项真实交付，并显式写出「不承诺三件事」。同款漏网一并修：`PUBLISHING.md` 的「9 元」段、`README.md` 的「随平台更新」。
- **门禁盲区（如实登记）**：`docs/store/` 与 `PUBLISHING.md` 均不进上架包，`claim-scan.mjs` 扫不到；`BOGUS_CLAIM_RE` 也未覆盖「官方响应」「随平台更新」两种措辞。本轮靠人工全仓 grep 抓到，**扫描器未加固**，留待下一轮 P1。
- **悬空引用**：`SKILL.md` §8 引用 `tools/validate-store-package.mjs`，该工具在开源仓但不在上架包内。修法不是改源仓 `SKILL.md`（会与 `aigc-plugin` 插件副本漂移、拉红防漂移门），而是在 `buildSkillMd()` 加一条断言式重写：上架版补「开源仓 / **不在本上架包内**」标注，源仓保留原文，防漂移门继续绿。
- 未处理（P1，需平台侧验证）：云端沙箱是否提供 Node ≥ 20.11 / Bash；官方未列的 9 类子目录（98 个文件）；3 个非官方 frontmatter 字段；`@references/` 引用语法；收费价值说明与商品页同步。本轮**不删功能、不改阈值、不动目录结构**。

## 0.3.1 补记 · 2026-11-29 14:40（技能治理复算账本）

> 与下方 `0.3.1` 同版本：**判据、阈值、CLI 行为、定价均未改**，只修尺子口径、门禁与治理文档；故不另起版本号，但上架 zip 因包内 `core/` 变更而重新构建。

**两轮完善版**。判据、阈值、CLI 行为与定价（¥9 一次性买断）**均未改**；改的是门禁、尺子口径与治理文档。

### 修复（真实运行时缺陷，非文档问题）
- `core/measure.mjs` 的 `walk()` 原先无排除规则，把 `dist/` 的 198 个上架包副本与 `.tmp-lint-${pid}` 测试夹具一起当技能正文统计。`test/skill-lint.test.mjs` 靠 `test.after` 清理夹具，测试进程被中断（超时 / 并行会话）就残留；仓内残留目录数随中断次数增长，每个含负向词 152.87/千字的 `d-skill/SKILL.md`，把 `lint` 从 **B 级 fail 0** 污染成 **C 级 fail 1**，进而使 `release:check --all` 变红。
- 两层修复：① 新增 `SKIP_DIR_RE`（与 `.gitignore` 对齐：`.git` / `node_modules` / `dist` / `.tmp-*` / 隐藏目录），`core/skill-lint.mjs` 的教科书词扫描复用同一规则；② 夹具改到系统临时目录，进程被杀也不在仓内留残留。
- 修复后 `lint` 回到 **B 级 / fail 0**。负向密度、统计字数、残留数均为变动量，以账本 `facts` 与 `lint` 输出为准，不在文档写死。新增 `test/measure-exclusions.test.mjs`：4 项含 3 条负控（恶劣夹具不得计入 / 正常目录不得误排除 / 真仓回归不得 C）。**未删除任何残留目录**——删除需用户确认。

### 新增（关闭交接文档 §五 P3#2）
- `tools/en-mirror-check.mjs`：19 条纯函数判据，守 `SKILL.en.md` 的版本 / author / license / name 不撞名 / description 含何时用与何时不用 / `Verification` 章节 / 声明权威中文源 / 不随上架包分发 / 无密钥 / 无本机绝对路径 / npm files 收录。
- 接入 `validate-store-package.mjs` 默认门：**64 → 84 pass**；`release:check --all` **67 → 87 pass**。`SKILL.en.md` 补齐 `Verification` 章节与形态声明。
- `test/en-mirror.test.mjs`：9 项含 **7 条负控**，证明每扇门都能红。

### 修复（第三次漏网：随包方法论文档）
- `references/monetization.md`（**随上架包分发**，构建器另生成 `ref-monetization.md` 平铺副本）第 17–18 行仍把「`0.x` 内更新随平台推送」「官方响应与售后边界／约定责任上限」写成卖点，与上一轮从 `COMMERCIAL.md` / `license-tiers.json` 删掉的口径矛盾。改为「随包合规材料 + 确定性门禁」两条真实卖点，并显式列出**不承诺的三件事**。
- 新增 `tools/claim-scan.mjs` 纯函数（禁语正则 + 否定语境豁免），`validate-store-package.mjs` 的 5c 门从「只扫 `COMMERCIAL.md`」扩到**包内全部 124 份 md**；`CHANGELOG.md` 因是「删除了什么」的历史记录整份豁免。`test/commercial-facts.test.mjs` 加负控：真宣称必红 / 否定界定不误判 / 表格真宣称不被豁免词放过。
- 这是同类问题第三次出现（顶层文案 → 运行时数据 → 随包方法论文档），现已由统一纯函数覆盖全部随包文本。

### 新增（把交接快照变成可复算账本）
- `tools/verify-handoff.mjs`：一次复算书梦 + 插件仓全部状态，输出 JSON；`skipped`（该跑没跑）拉红、`known`（已登记待拍板）显形、`omitted`（本模式省略）不计缺陷；`--full` / `--gate` 两种模式。
- `test/handoff-recompute.test.mjs`：5 项含 2 条负控，证明「跨仓缺失不静默通过」与「known 不洗白新回归」。
- 开源仓同级目录的交接文档《技能治理与书梦 0.3.1》（**不在本仓、不在上架包内**）新增 §九 复算账本，修正 3 项状态漂移与 2 处口径混淆。

### 文档口径
- 商品/发布文案不再写死测试条数（改一处漏 6 处是已踩过两次的漂移源），改为指向账本 `facts`；`test/commercial-facts.test.mjs` 加门防复发。
- CHANGELOG 历史验收数字标注为「当时的历史快照，勿引用为当前值」。

## 0.3.1 · 2026-11-29

**合规物料与门禁二次完善版**。判据、阈值、CLI 行为与定价（¥9 一次性买断）**均未改**；只改文档、门禁与版本口径。

### 修复（并发编辑留下的版本漂移）
- 一次有意的 0.3.1 升版只做了一半：`SKILL.md` / `package.json` / `manifest.yaml` / `CORE_VERSION` 已升到 0.3.1，`SKILL.en.md` 与全部商品/合规文档仍是 0.3.0 → 六处统一 0.3.1，zip 名同步为 `dist/shumeng-0.3.1.zip`。
- `manifest.yaml` 的 `description` 与 `SKILL.md` 扩写后的 `description` 不一致 → 由校验器逐字段对拍确认已同步。
- 门禁里硬编码的 `版本 0.3.0` 改为**动态读取 `package.json`**，下次升版不再因常量变红。

### 新增（随包合规物料与门禁）
- `COMMERCIAL.md` 重写为形态无关版：只在开源仓存在的路径全部标注「不在本包」；补适用/不适用边界、版本头与「验收」章节（3 条可复跑命令 + 8 项数字对拍表）。
- 删除三处无条款支撑的承诺（「官方问题响应」「约定责任上限与售后边界」「`0.x` 内更新随平台推送」），`license-commercial.md` 与 `docs/store/03` 同步。
- `PROVENANCE.md` / `NOTICE.md` 补路径说明与法务复核命令；`CHANGELOG.md` 加文件级路径说明。
- `docs/store/02-provenance.md`（交法务版）补版本 / 定价、适用范围与不适用范围、复核命令、6 个数字的代码真源脚注，并把「书面尽调材料随商店版提供」改为如实写交付方式。
- `tools/validate-store-package.mjs` 新增 5b「随包根物料引用门」与 5c「商用说明可信度门」，补齐只校验 `SKILL.md` 的盲区。
- `test/commercial-facts.test.mjs`：10 判据 / 15 维 / 23 篇 / 14 篇 / 59 条 / 4 篇 / 55 条 / ¥9 与代码真源双向对拍；并新增运行时档位数据负控（`doctor` 输出不得残留「官方问题响应」「随平台推送更新」）。
- 验收（**当时的历史快照，勿引用为当前值**）：`npm test` 零 fail、`release:check --all` 零 fail、独立解压目录 `doctor` / `selfcheck` 全绿。当前数字以 `node tools/verify-handoff.mjs --full` 为准。

## 0.3.0 · 2026-11-29

**工业化 / 可上架改造版**。对外三件事：开源仓可用、上架包合规、商业化文案不虚假。

### 修复（阻断级）
- `.github/workflows/shumeng.yml` 仍指向插件仓遗留路径 `skills/shumeng/**`：独立仓 push 不触发、触发即失败。改为全仓触发，并新增「上架包字段级校验」作业。
- `SKILL.md` frontmatter 补齐开放平台必填 `description_zh` / `description_en` / `author`，新增 `examples_zh` / `examples_en` / `allowed-tools` / `user-invocable`。
- 版本号三处打架（`package.json` 0.2.0、`SKILL.md` / `manifest.yaml` / `CORE_VERSION` 0.1.0）→ 统一 0.3.0，并把 `manifest.yaml` 降级为派生镜像，由校验脚本逐字段对拍。
- `package.json` 引用不存在的 `SKILL.en.md` → 补齐英文技能文件；补齐 `NOTICE.md`。
- `README.md` 的 `git clone <repo>` 占位符、插件仓视角路径 `skills/shumeng/core/`、指向不存在的 `data/style-corpus/NOTICE.md` → 全部修正并补该文件。

### 新增
- `tools/build-store-package.mjs`：从开源仓确定性生成开放平台技能包与 zip；消除所有三级目录、生成 `references/` 平铺索引、`scripts/` 入口与 `templates/` 骨架、输出哈希清单。
- `tools/validate-store-package.mjs`：字段级校验（必填项、版本一致性、目录深度 ≤2、引用可达、无密钥/绝对路径、CLI 冒烟、zip 结构），FAIL 即 exit 1，可直接进 CI。
- `PUBLISHING.md`：开发者认证 → 收入变现 → 上传 → 定价 → 审核的完整上架路径与自查清单。
- `NOTICE.md`、`data/style-corpus/NOTICE.md`、`SKILL.en.md`。

### 变更（合规口径）
- `listing.md` / `license-commercial.md` 删除「商店档含批量 / 团队 / 深度诊断 / 官方模板」这类**代码里不存在**的增量能力描述；命令名对齐真实 CLI（`hitrate` / `opening` / `check` / `trace` / `review` / `entities` / `diagnose` / `db` / `knowledge` / `measure` / `lint`）。
- 免费档与商店档的差异改为**分发形态**（源码自取 vs 云端运行/加密/免安装/更新支持），判据能力不阉割。
- `references/monetization.md`（**随上架包分发**）仍残留「批量/团队/深度诊断/官方模板」不实宣称与 29~59 元旧定价 → 全篇按真实口径重写，定价统一 ¥9。这是工业级改造时漏网的合规风险，本版补齐。

### 新增（商业结构 · 与绘卷同源）
- 补齐 `COMMERCIAL.md`、`PROVENANCE.md` 与 `docs/store/` 四件套（`01-listing.md` / `02-provenance.md` / `03-license-commercial.md` / `04-release-notes.md`），逐节对齐绘卷 `huijuan`；核心原则一致：**MIT 已含商用，付费买的不是功能分层**。
- `COMMERCIAL.md` / `PROVENANCE.md` 随上架包分发；`docs/store/` 为销售物料，不进 zip。
- 定价由用户裁定为 **¥9 一次性买断**：`data/license-tiers.json` 新增结构化 `pricing`（`mode: one-time` / `amount: 9` / `CNY`），`listing.md` / `license-commercial.md` / `PUBLISHING.md` / `README.md` / `docs/store/01-listing.md` 全量同步；删除旧价位建议与订阅话术。
- `test/commercial-structure.test.mjs`：守六件套齐全、章节锚点、¥9 唯一口径、无未实现能力宣称。
- 构建器 `sourceInputs` 纳入新物料；`package.json.files` 与包内 README 同步。

### 新增（二次完善 · 随包合规物料与门禁）
- `COMMERCIAL.md` 重写为**形态无关版**：只在开源仓存在的路径全部显式标注「不在本包」；CLI 入口对齐包内 `scripts/shumeng.mjs`；补版本、适用 / 不适用边界与「验收」章节（可复跑命令 + 逐项对拍表）。
- 删除三处无条款支撑的承诺（「官方问题响应」「约定责任上限与售后边界」「`0.x` 内更新随平台推送」），改为有界定表述并明确「不另设赔付条款、不承诺响应时限与退款条件」。
- `PROVENANCE.md` / `NOTICE.md` 补路径说明与法务可复跑的复核命令；`CHANGELOG.md` 加文件级路径说明。
- `docs/store/02-provenance.md`（交法务版）补版本 / 定价、适用范围与不适用范围、复核命令、6 个数字的代码真源脚注；把「书面尽调材料随商店版提供」改为**如实写交付方式**——`docs/store/` 与 `dist/` 均不进上架包，只能由商品页或售后提供书面版。
- `tools/validate-store-package.mjs` 新增 5b「随包根物料引用门」（悬空路径未标注即 FAIL）与 5c「商用说明可信度门」（版本 / 验收 / 无空头承诺），补齐上一轮只校验 `SKILL.md` 的盲区。
- `test/commercial-facts.test.mjs`：把 10 判据 / 15 维 / 23 篇 / 14 篇 / 59 条 / 4 篇 / 55 条 / ¥9 与代码真源双向对拍，文档漂移即红。

## 0.2.0 · 2026-11-29

独立仓首发：技能 + CLI + 判据 + 知识层 + 4 篇公有领域语料；新增 CI、20 组测试、第三方出典与商用声明。

## 0.1.0 · 2026-11-27

首个可运行版本（骨架 + 迁移）。

### 新增
- 独立包骨架：`package.json` / `LICENSE` / `README` / `manifest.yaml` / `SKILL.md`。
- `core/`：阶段机、hooks、hook-library、platforms、detail-rules、ai-index、prose-qc（含 style-rules / style-corpus）、beats、prose-meter。
- `data/`：文风档案与样本（从宿主迁入，随包走）。
- `adapters/`：fs 适配器（独立模式）。

### 变更
- 宿主 `lib/` 下 11 个模块改为 `export *` re-export，实现唯一在本书梦。
- `style-corpus` 的数据目录改为「包内 `data/`」，可用 `SHUMENG_DATA_DIR` 覆盖。

### 已知限制
- `plugin-only` 档能力（调用模型写正文、写回面板）需要宿主注入适配器，独立模式报 `blocked`。
- 文风样本版权未逐篇核验；公开发布前需按 `data/style-corpus/NOTICE.md` 处理。
