---
name: shumeng
display_name: "书梦 · 中文长篇网文全流程引擎"
display_name_en: "ShuMeng · Chinese Web Novel Engine"
description: "当用户要开新书、做网文选题与立项评估、起书名简介标签、写大纲细纲分卷与章节规划、建人物卡角色设定世界观与伏笔台账、写正文续写扩写解卡文、改稿润色去AI味降AI痕迹、排单章爽点节拍与断章钩子、挑写作口吻法则、验收黄金三章开篇留人、诊断连载掉量断流或决定是否切书时使用；覆盖15维立项命中率（含番茄/七猫/起点/晋江四平台赛道与追读判定）、四窗口开篇100分卡与12类低留存（可出对外五维小卡）、爽点导演板（四幕节拍+六块章型积木+断章钩子三选一）、六套写作法则包（去AI味/番茄快节奏/起点细腻/战斗高燃/活人对话/反派压迫）、六台账防吃书、红蓝对抗审稿、AI痕迹词句段章四层定位、实体对账与11项数据诊断根因树；长篇网文、短篇、单场景、知乎盐选均可验收。零运行时依赖、断网可用，判据可失败、判不了明说skipped。不适用于短剧分镜出片、封面作图、PPT/文档排版、学术写作与新闻稿；本包不调模型，正文生成走宿主或自有工具后再跑判据验收。"
description_zh: "把中文长篇网文做成可验收流水线：动笔前算15维立项命中率，写前用爽点导演板排四幕与断章钩子、按六套法则包定口吻，开篇按四窗口与100分卡验收（可出五维小卡），连载用六台账与实体对账防吃书，掉量用11项指标根因树定位，改稿用词句段章四层定位AI痕迹。判据可失败、判不了明说skipped；零依赖纯本地、断网可用。"
description_en: "A falsifiable, offline-first pipeline for Chinese long-form web fiction: 15-dimension pre-writing hit-rate scoring, a four-act beat board with ending-hook candidates, six style rule packs, a four-window opening scorecard with a five-dimension summary, six continuity ledgers, red/blue adversarial review, and 11-metric retention diagnosis. Zero runtime dependencies."
examples_zh:
  - "这个都市异能题材值不值得开书？按 15 维命中率算一遍"
  - "帮我验收黄金三章，按四窗口和 12 类低留存逐条给分"
  - "第 12 章要打脸，帮我排四幕节拍和三个断章钩子"
examples_en:
  - "Score this urban-fantasy premise with the 15-dimension hit-rate model"
  - "Audit my first three chapters with the four-window opening scorecard"
  - "Board chapter 12's four-act beats and give me three ending hooks"
version: 0.6.4
author: "liuhaolong16"
allowed-tools: Bash,Read,Write,Glob,Grep
disable-model-invocation: false
user-invocable: true
license: MIT
---

# 书梦 · 中文小说全流程引擎

> 一句话：**动笔前先算，开篇先验收，连载先记账，掉量先定位。**
> 主文件只留决策骨架；数值与判据正文在 `data/` 与 `core/`，读完这里再按需下钻。

## 1. Scope

**触发（这些才进书梦）**

- 开新书 / 选题 / 评估「这个题材值不值得写」/ 起书名、简介、标签。
- 大纲、分卷、细纲、章节 spec、人物卡、世界观、伏笔台账。
- 写正文、续写、卡文、批量连写、扩写插章、重编号。
- 改稿、润色、去 AI 味、审稿、投稿前自检。
- 上线后的数据诊断、断流急救、书测、切书决策。
- 短篇 / 单场景 / 知乎盐选。

**不触发（转别的技能/工具）**

- 短剧分镜、机位运镜、出图出片 → 绘梦（huimeng）与短剧线。
- 纯排版、封面作图、PPT/文档生成 → 设计与办公类技能。
- 学术写作、新闻稿、广告文案 → 通用写作。

**可澄清（先问再动，别默认）**

- 平台不明（番茄 / 起点 / 七猫 / 晋江 / 飞卢 / 纵横 / 豆瓣 / 知乎盐选）→ 先问，平台决定字数与节奏。
- 频道不明（男频 / 女频 / 不分）→ 问；开局类型由「平台 × 频道」共同决定。
- 形态不明（长篇 / 短篇 / 单场景）→ 问；短篇的分卷与阶梯规则整段作废。

## 2. 三种用法

1. **独立 CLI**：零依赖、任意目录可跑；命令全表唯一在 §7（这里不重复列，免得两处一起过期）。
2. **作为技能被 agent 读**：本文件是决策骨架，按 §6 路由下钻 `modules/`；经验与判据在 `knowledge/`（读法见 §10）。
3. **作为库被 import**（宿主集成）：`import { stages, nextStage, gateCheck, hitrate } from './core/index.mjs'` —— 只 import `core/`；`modules/` 是给模型读的文本，不是 API。

## 3. 输入契约

书目录（只认这一套结构；缺项按 `skipped` 显形，不猜）：

```
<书>/
├── form.json            创作设定（类型 / 字数 / 平台 / 频道 / 书名候选）
├── hitrate.json         立项命中率卡（阶段 pitch 的产物）
├── worldbook.json       世界书（八大模块）
├── characters/*.json    角色卡
├── relation_graph.json  关系图
├── clues_foreshadow.json 伏笔清单
├── outline.json         大纲（chapters[] 承载细纲字段）
├── chapters/chNNN.md    正文
├── story-ledger.json    状态账本
└── metrics.json         数据诊断输入（可选）
```

**缺省假设**（每条都必须在产出里标「默认假设，需人确认」）

- 平台未填 → 不按任何平台判字数，只给通用档，并在回执写「平台未定」。
- 频道未填 → 不猜男频/女频，情绪刚需维记 `pendingHuman`。
- 章节字数未填 → 用 `form.chapterChars`，再退到类型默认；两者都没有才用通用档。

## 4. 阶段机（十步，顺序不可跳）

| # | 阶段 | 产物 | 这一步只回答一个问题 |
|---|---|---|---|
| 0 | `pitch` 立项 | `hitrate.json` | 这个题材值不值得写？ |
| 1 | `form` 设定 | `form.json` | 写给谁、多长、哪个平台？ |
| 2 | `worldbook` 世界书 | `worldbook.json` | 规则能不能自洽地约束主角？ |
| 3 | `characters` 角色 | `characters/*.json` | 主角要什么、谁挡着？ |
| 4 | `relations` 关系 | `relation_graph.json` | 冲突从哪条边上长出来？ |
| 5 | `foreshadow` 伏笔 | `clues_foreshadow.json` | 埋了什么、打算在哪收？ |
| 6 | `outline` 大纲 | `outline.json` | 每一章推进了什么？ |
| 7 | `detail` 细纲 | `outline.json(chapters[])` | 这一章的强度、时空、钩子、边界？ |
| 8 | `chapter` 正文 | `chapters/chNNN.md` | 这一章写出来有没有兑现？ |
| 9 | `deliver` 交付 | `exports/` | 能不能直接发？ |

> 前一步没过，下一步的产出按 `blocked` 处理，**不按「通过」处理**。阶段定义的真源是 `core/stages.mjs`，本表只是人读镜像。

## 5. 准出：一票否决

任一成立 → 不许交付，并写清是哪条：

1. **没立项卡就开写**（新书缺 `hitrate.json`）。
2. **开篇没过验收就往下写**（`opening` < 线且未修）。
3. **自评当通过**（写的人自己判「可以了」；内容门只能由人确认）。
4. **判不了却说通过**（`skipped` / `manual` 被当成绿——它们只是「没判」）。

## 6. 主干路由

| 你说的是 | 从这里进 |
|---|---|
| 这个题材能不能写 / 有没有爆款相 | `modules/01-pitch.md` → `hitrate` |
| 起书名 / 写简介 / 配标签 | `modules/02-form.md` → `packaging` |
| 写世界书 / 人物 / 关系 / 伏笔 | `modules/03`–`06` |
| 大纲 / 分卷 / 细纲 | `modules/07` `08` |
| 写这一章 / 续写 / 卡文 | `modules/09-chapter.md` |
| 这一章怎么排节拍、章尾留什么钩子 | `board`（四幕 + 六块章型积木 + 断章钩子三选一；过渡章加 `--form transition`） |
| 按哪个口吻写 / 这段太 AI 味 | `styles`（六套法则包；`--platform 番茄` 看这本书命中哪几包） |
| 这本书写到哪了 / 下一章先写什么 / 这轮复盘复查什么 | `progress`（章进度+纯字数+逾期伏笔+缺席角色+可执行下一步；`--write` 落 `PROGRESS.md`） |
| 家族族谱 / 谁是谁的父辈 / 父子年龄差对不对 / 有没有两个爹 | `lineage`（亲属边→世代分层；查同人多父、代际环、父龄不足、同代年龄差；出 Mermaid） |
| 改稿 / 去 AI 味 / 审稿 | `modules/10-qa-gates.md` |
| 投稿前自检 / 发出去 | `modules/11-deliver.md` |
| 上线后掉量 / 要不要切书 | `modules/12-platform.md` → `diagnose` |
| 想把一整套流程跑一遍 | `chains/new-book.md` |
| 只想让它自己判一遍 | `bin/shumeng.mjs check --root <书>` |

## 7. 常用命令

```bash
node bin/shumeng.mjs doctor                         # 自检：能力分级 / 数据新鲜度 / 适配器
node bin/shumeng.mjs stages                         # 阶段机与当前缺口
node bin/shumeng.mjs hitrate  --root <书>           # 15 维命中率 + 势能
node bin/shumeng.mjs opening  --root <书>           # 四窗口 + 100 分卡 + 12 类低留存
node bin/shumeng.mjs opening  --root <书> --brief true   # 同一份结果的对外五维小卡
node bin/shumeng.mjs board    --root <书> --chapter 3    # 爽点导演板（四幕 + 断章钩子三选一）
node bin/shumeng.mjs styles   --action check             # 六套法则包自检（缺包/死链/空承诺即 exit 1）
node bin/shumeng.mjs progress --root <书>                # 进度看板：章进度/纯字数/逾期伏笔/下一步（默认不写盘）
node bin/shumeng.mjs progress --root <书> --write        # 落 PROGRESS.md（人读看板，可反复重生成）
node bin/shumeng.mjs lineage  --root <书>                # 族谱：世代分层 + 四条跨代判据（默认不写盘）
node bin/shumeng.mjs check    --root <书>           # 跑全部门，输出四态
node bin/shumeng.mjs diagnose --root <书>           # 数据诊断（只出建议）
node bin/shumeng.mjs db rebuild --root <书库>       # 重建派生索引
node bin/shumeng.mjs knowledge --q 卡文             # 知识层检索（单轮 ≤3 篇）
```

## 8. 判据总览

<!-- gates:begin -->
合计 **10** 条判据，真源在 `core/gates.mjs` 的 `SHUMENG_GATES`（1 个 core 实现文件）；其中有测试 4 条、**无测试 6 条**、无文档锚点 10 条。
逐条明细见 `references/gates-index.md`；每条判据都配可失败口径——样本不足报 `skipped`，`skipped` 不计入通过率，也不冒充通过。
开源仓里的量具脚本（不随包）会对拍 id 集合，漂移即 FAIL。
<!-- gates:end -->

## 9. 能力分级

每条能力标一档，缺依赖时**显式报 `blocked` 并给替代路径**，不静默降级：

| 档 | 含义 | 例子 |
|---|---|---|
| `standalone` | 只靠本包就能跑 | 命中率、开篇卡、台账检查、文面度量、索引库 |
| `plugin-only` | 需要宿主提供文本生成 / 面板 / 连接器 | 调用模型写正文、把结果写进面板 |

## 10. 知识层读取纪律

- `knowledge/` 只放**经验与判据**，不放引擎代码。
- **单轮最多读 3 篇，命中即停**；先看 `knowledge/README.md` 的「解决什么」列定位。
- 蒸馏篇头部必须写 `source / evidence(A|B) / chars`，篇末写 `## 机检对应`；缺了就是没验证。

## 11. 与 AIGC 插件的关系

- 书梦是**独立包**：插件不在时，`standalone` 档能力全部可用。
- 插件在时，由插件侧适配器注入书目录、产物写入、面板与文本通道（独立模式的接口见 `adapters/fs.mjs`），`plugin-only` 档能力才可用。
- 依赖方向单向：**插件依赖书梦，书梦不依赖插件**；插件侧同名模块只是 re-export，实现唯一在本书梦。
- 与绘梦的**跨线分工**（番茄方法论「两边都留」）：分工真源在绘梦仓（外部资产，不在本包），书梦侧履行说明见 `references/cross-line.md`；门 id 用 `sm-`，不碰绘梦前缀。

## 11.1 0.5.0：小说线 v2 九步引擎（从六步基底长成完整小说引擎）

v1 的六步阶段机（§4）回答「有没有写、过没过门」；v2 在其之上叠加**规划产物与上下文注入**，不替换任何既有门、钩子、平台口径与诊断。核心真源 `core/pipeline9.mjs`，纯函数、只读盘、不改产物。

- **五步走基底 → 九步**：世界书 → 人物卡 → 关系图 → 线索链与伏笔 → 故事简介（这五步是整本书的基底）→ 大纲 → 细纲 → 卷纲 → 章纲。每步声明 `inject`（可看见什么）与 `forbid`（给了文件也不注入），依赖链单向，不可倒流。
- **字数口径**（分母唯一在 `BUDGET_RATIO`）：故事简介 = 正文 1/100（≥500）、大纲 1/50（≥1000）、细纲 1/25、卷纲 = 本卷正文 1/10（≥3000）、章纲 = 本章正文 1/5（≥500）。卷纲内含本卷简介 500–1000 字。容忍带只压比例（0.8–1.5），不压写死的下限。
- **工作流路由**：<8 万字且不分卷 = 短篇，卷纲整段跳过、由细纲顶上；中/长/超长篇同一套九步（超长篇每卷写完必停卷审查）。
- **上下文路由器**（`core/context-router.mjs`）：写正文只注入本章章纲 + 前后两章章纲 + 本卷简介 + 故事简介摘段 + 本章出场人物卡与关系边 + 场景卡 + 上一章末 1000 字；其余（世界书分模块/细纲/线索/其他卷/更早正文）只给指针由 AI 按需读。换章换卷显式重置，不累积旧上下文。读者模式只给正文，不给任何设定与技能。
- **前置拆解**（`core/planning.mjs`）：写世界书前先做九项拆解，逐项标「显式 / 推断 / 缺失」，覆盖率 ≥95% 且 missing=0 才放行，否则先问人（≤4 问）。
- **四类审查契约**（`core/review-contract.mjs`）：卷审查（`agents/writer.md` 写作专家 + 书梦 + 卷纲 + 故事简介 + 路由器）、全文审查（`agents/writer.md` 写作专家 + 书梦 + 细纲 + 路由器）、读者（`agents/reader.md`，不注入技能）、回归（只查改坏没改坏）。打回后改完必须重过该轮审查，读者挑不出毛病才收尾。
- **两种模式**（`core/orchestration.mjs`）：半自动每步停下给用户看；全自动一路推进，只在审查打回与收尾停。`runbook` 命令出逐步清单，`nextAction()` 给确定性下一步。

```
node bin/shumeng.mjs pipeline --action stages|budget|workflow|check
node bin/shumeng.mjs pack --task write-chapter --no 5 --root <书目录>
node bin/shumeng.mjs tags --root <书目录>          # 场景/人物/线索 → 章号
node bin/shumeng.mjs plan --idea "..." --write <项目计划书.md>
node bin/shumeng.mjs review-contract --kind volume-review|full-review|reader|regression
node bin/shumeng.mjs runbook --mode half|full --total <字数> --volumes <卷数>
```

## 11.2 团队与随包资产（文中叫法 → 包内文件）

> 上架平台按 SKILL.md 字面核对「必需资源」，所以文中出现的每个角色名、目录名、文件路径，这里都给唯一答案。**下面这张表就是口径**：表里没有的东西，SKILL.md 也不许提。

### 七个角色（都在 `agents/`，都是随包文件）

| 文中叫法 | 随包文件 | 它负责什么 |
|---|---|---|
| 写作专家 | `agents/writer.md` | 把细纲兑现成正文：一章一文件、接住上一章、章末留钩子 |
| 读者 | `agents/reader.md` | **只读正文**、不给设定；说「哪儿想往下看、哪儿想合上」 |
| 改稿 | `agents/editor.md` | 只改被判红的点，每处能说出改的是哪一项 |
| 审核 | `agents/reviewer.md` | 按门逐条审核，出可复核报告供人签字 |
| 挑刺（红队） | `agents/critic.md` | 专找「判据说绿但其实不该绿」的地方 |
| 裁决 | `agents/arbiter.md` | 门与门打架、角色结论冲突时，整理清楚上呈给人 |
| 立项 | `agents/planner.md` | 动笔前把「值不值得写」算清楚 |

### 四份随包资产目录

| 文中叫法 | 随包目录 | 装什么 |
|---|---|---|
| 六套写作法则包 | `styles/` | 6 个按口吻定必做/禁做的法则包 JSON |
| 判据与代码 | `core/` | 纯函数判据、路由器、审查执行器 |
| 机读契约 | `contracts/` | 各产物的 JSON Schema |
| 方法论与知识层 | `references/`、`modules/`、`knowledge/` | 平铺副本 + 原目录 |

### 用户书目录里的文件（**不随包**，运行期由你生成）

> 下面这些**不在本包里**——它们是读者自己那本书的产物，由本技能的命令写进书目录。包里只有生成它们的代码与判据。

| 文件 / 目录 | 谁写 | 装什么 |
|---|---|---|
| `form.json` | 创作设定 | 类型 / 受众 / 字数 / 书名候选 |
| `hitrate.json` | 立项 | 15 维命中率卡 |
| `worldbook.json` | 世界书 | 八大模块 |
| `characters/` | 角色卡 | 一角色一文件（+ 立绘） |
| `relation_graph.json` | 关系图 | 人物节点与关系边 |
| `clues_foreshadow.json` | 线索链与伏笔 | 埋设 / 回收 / 状态 |
| `synopsis.json` | 故事简介 | 全书走向，1/100 字数且 ≥500 |
| `outline.json` | 大纲 | 章级五字段（含 events） |
| `volumes/` | 卷纲 | 一卷一文件 |
| `chapterplans/` | 章纲 | 一章一文件 |
| `chapters/` | 正文 | 一章一文件 |
| `story-ledger.json` | 六台账 | 线索 / 道具 / 时间线等 |
| `metrics.json` | 数据诊断 | 11 项后台数据 |
| `.pipeline-state.json` | 进度 | 「我做到哪了」（唯一常驻记忆） |
| `exports/` | 交付 | 导出的成品 |

## 12. 出典（vendor/）

- `vendor/novel-engine/` 是第三方技能 **novel-engine v3.0.4（MIT）** 的逐字节副本，2026-11-27 由绘梦迁入，书梦自此为唯一持有方。
- 许可与来源写在 `vendor/novel-engine/ATTRIBUTION.md`；`LICENSE.novel-engine` 是**依上游元数据补录**的 MIT 文本（上游包内未附 LICENSE）。
- 它**不是**书梦的运行时依赖：`core/` 不 import 它、`bin/` 不调它。9 个 `.py` 只留在仓库、不进 npm 包。
- 想让副本不随包分发：删掉 `package.json.files` 里 `vendor/**` 那几条即可，代码与判据不受影响。
- 「哪条判据出自它的哪一页」见 `references/source-map.md`（采用 / 改造 / 弃用 三张表）。

## 13. 0.4.0 新增的三件（写前这一侧）

前 0.3.x 的能力都在**验收**（写完再判）；0.4.0 补的是**写之前**。

| 能力 | 入口 | 它回答什么 | 判据（会红） |
|---|---|---|---|
| 爽点导演板 | `board --chapter N` | 这一章四幕各写多少字、每幕必须出现什么信号、章尾用哪类钩子 | 幕数≠4（过渡章未声明）、占比和≠1、钩子候选≠3、某幕无信号 |
| 开篇五维小卡 | `opening --brief true` | 对外沟通时的 5 个数（由 100 分卡的 8 个分项折算） | 缺分项记 `null` 并标 `partial`，**不许给 0 分冒充** |
| 风格法则包 | `styles --action list/show/check` | 这本书按哪个口吻写：必做几条、禁做几条 | 缺包 / `profileRef` 死链 / 禁做<3 条 / `machine` 为空 |

**三条纪律**：

- 导演板只给**骨架与信号**，不生成文句——书梦不调模型这条不变。
- 五维是**投影**：不新造分，总分仍以 100 分卡为准；换算权重写在 `core/opening-brief.mjs` 的 `BRIEF_DIMS`，可复算。
- 法则包只**引用** `style-profiles` 的档案名，不复制阈值；自定义走书目录 `styles.local.json`（只覆盖阈值），**不导入任意 md**（提示词注入面）。

## 13.1 0.4.1：进度看板（长期跟进）

这一段此前**整段缺失**——书梦能判一章、判一本书，但说不出「这本书写到哪、下一章先干谁、这轮复盘复查什么」。

```
node bin/shumeng.mjs progress --root <书目录> [--text] [--write]
```

- 读 `outline.json` / `chapters/` / `clues_foreshadow.json` / `characters/`，产出：章状态（ok/missing/pending）、纯字数、逾期与临近到期伏笔、未收线索、缺席角色、**可执行的第一步**、四项复盘清单。
- **字数不另立口径**：与宿主 `chapterStats` 的 `pureCount` 逐字符一致（去注释 / 代码块 / 标题行 / 「本章完」，再只数汉字字母数字）。
- 判据可失败：无 `chapters/` 或 `outline.json` → `skipped`（exit 1，**不算通过**）；缺章跳号必须点名；逾期伏笔必须进复盘清单。
- **分工写死**：书梦只产**文件**；「跨会话记住进度」归宿主（goal / handoff 账本）。书梦不内置持久状态，也不做定时。

## 13.2 0.4.2：族谱与跨代校验

关系图原来只能存「亲属」边（`type: 亲属`），**存不下辈分**——谁是谁的父辈、在第几代、父子年龄差对不对，全都判不了。家族流/宅斗/玄幻里最典型的硬伤恰恰是跨代的。

```
node bin/shumeng.mjs lineage --root <书目录> [--text] [--write] [--min-gap 12]
```

- 读 `relation_graph.json` 的边 + `characters/*.json` 的 `gender`/`age`，亲子边按类型词定向（`父/母/父子/父女/母子/母女` 父辈在前，`子/女/儿子/女儿` 反向），「无父节点 = 第 0 代」BFS 推世代。
- **四条判据**：①同一人两位父/两位母 → fail；②代际环 → fail；③父子年龄差 < `--min-gap`（默认 12）→ fail；④同代年龄差 ≥25 岁（疑似辈分标错）→ warn。
- **判不了必须显形**：无 `relation_graph.json`、或只有「亲属」等定不出方向的边 → `skipped`（exit 1，**不算通过**）；两侧年龄都缺 → 计 `ageSkipped`，不当作 pass 依据。
- 产物：`--text` 人读报告、`--write` 写 `lineage.json`、机读里带 `mermaid` 谱系图。
- **只读**：不改 `relation_graph.json`、不改角色卡——发现的问题由人决定怎么改。

## 13.4 自由度与极简注入（0.6.0）

九步链路（0.5.0）解决的是「按顺序把该有的都有」；这一版解决的是**剩下的两个真问题**：

1. **别把 AI 定死**。`buildPack` 为写章任务留出 `autonomy` 槽（默认总预算的 15%，最低 320 字），里面**只有目录、没有内容**：文风档案 / 六套法则包 / 伏笔台账 / 世界书其他模块 / 上一章完整正文 / 大纲细纲。并明写三条授权：**未注入 ≠ 不许写**、只约束硬设定不约束怎么写、自行补的内容回头自洽。判据：`chapterplanSelf` 被挤掉是 **fail**（施工图不可让位），没有 autonomy 槽是 **warn**。
2. **常驻记忆只留一件**。`state` 槽读 `<书>/.pipeline-state.json`，渲染成 ≤200 字一行「当前步骤｜第几卷｜第几章｜刚完成什么｜回改几次｜读者第几轮」。别的一律每章整包替换（`reset[]` 三条 + `drop[]` 四条）。缺进度文件只进 `warnings`，不算缺料。
3. **按需自取有闭环**：`pack --slot foreshadow|worldbook|outline|detail|synopsis|form|prevChapter` 真的把内容递过去——「给目录」和「取得到」是同一件事的两半。
4. **审查循环可执行**：`core/review-runner.mjs` + `reviewloop` 命令把「派谁 / 注入什么 / 要什么回执 / 打回从哪重跑」变成状态机。空回执、解析不出 verdict、判 rework 却没给章号——一律 `skipped`，**绝不默认通过**；同卷回改 ≥3 或读者 5 轮仍有 P0 → 硬闸停下交人。**书梦不 spawn agent**（零依赖不越权起进程），`spawn_teammate` 由宿主执行。
5. **短篇无卷显形**：<8 万字且不分卷时 `volumeMode=skipped`，卷简介由「细纲·本段」顶上，**记 skipped 不记 pass**。

## 14. 版本记录

- **0.6.0**（2026-12-02）v3 迭代：补自由度预算（`core/autonomy.mjs`）、进度状态（`core/pipeline-state.mjs`）、审查循环执行器（`core/review-runner.mjs`）+ 2 份契约（`review-receipt` / `state`）+ 3 个命令（`state` / `reviewloop` / `pack --slot`）；`buildPack` 增 `state` / `autonomy` / `skills` 三件并显形 `volumeMode`，预算裁剪序改为「场景 → 指针 → 自由度」，章纲与上一章末段永不裁。测试 +23 条断言（含 6 条负控：无 autonomy 槽 warn、章纲被挤 fail、空回执 skipped、rework 无章号 skipped、短篇 skipped 不 pass、缺进度进 warnings）。全量 290/290。同时补记 0.5.0 的九步链路（`pipeline9` / `context-router` / `review-contract` / `planning`，`plan`/`pipeline`/`pack`/`tags`/`budget` 五命令）——那批此前只有代码与模块文档，本节补上口径。
- **0.4.2**（2026-12-01）补「族谱与跨代校验」：关系图能存亲属边却存不下辈分，家族流/宅斗/玄幻的典型硬伤（同人两个爹、父子差 8 岁、代际环）全都判不了。新增 `core/lineage.mjs` + `lineage` 命令——亲子边定向 → 世代 BFS → 四条判据（同人多父 / 代际环 / 父龄不足 / 同代年龄差过大），出 Mermaid 谱系图；判不了（无图、方向定不出、两侧年龄缺）一律 `skipped` 不计通过。测试 10 条断言 / 6 条负控。

- **0.4.1**（2026-12-01）补「长期跟进」这一段（此前整段缺失，是能力清单里唯一真缺的一类）：新增 `core/progress-board.mjs` + `progress` 命令——读 `outline.json` / `chapters/` / `clues_foreshadow.json` / `characters/`，产出章进度、纯字数、逾期伏笔、未收线索、缺席角色、**可执行的第一步**与四项复盘清单；`--write` 才落 `PROGRESS.md`。字数口径与宿主 `chapterStats` 的 `pureCount` 逐字符一致（`stripMarkup` 去注释/代码块/标题行/「本章完」）。四条判据可失败：无正文/无大纲 → `skipped`、缺章跳号必须点名、逾期伏笔进清单、缺席角色进清单。**跨会话记忆归宿主**（goal / handoff 账本），书梦只产文件、不内置持久状态。测试 11 条断言、7 条负控。
- **0.4.0**（2026-12-01）补「写之前」这一侧：①`core/beat-board.mjs` + `board` 命令（四幕 + 六块章型积木 + 断章钩子三选一，四条结构判据可失败）；②`core/opening-brief.mjs` + `opening --brief`（8 分项折 5 维，缺失记 null）；③`styles/` 六套法则包 + `core/style-pack.mjs` + `styles` 命令（只引用 profile 名，不复制阈值）。三支测试共 30 条断言、9 条负控。**判据阈值与既有 10 条判据 id 均未改。**
- **0.3.1**（2026-11-29）按「技能上下文经济学」做一轮信噪比迭代：删 §2 与 §7 的重复命令（命令全表唯一在 §7，§2 只留三种用法的判据）；补「库只 import `core/`，`modules/` 是给模型读的文本不是 API」这条边界；补本节。**判据、阈值、CLI 行为均未改。**
- **0.3.0** 工业级上架改造：`description` 写清触发 / 不适用，补 `examples_zh/en`、`allowed-tools`、许可与商业结构。
- **0.2.0** 独立仓首发：技能 + CLI + 判据 + 知识层 + 4 篇公有领域语料。
