# 书梦 · 吸收台账（我用了哪些外部方法论、落在哪、为什么改或弃）

> 目的：让「像绘梦一样完整」这件事**可被逐条核对**——每一条外部能力都能追到出处与落点，
> 每一条没用上的都能看到理由。**只记结论，不抄原文。**

## 一、采用（已核对原文后落成代码/数据）

| 外部能力 | 出处 | 本仓落点 | 备注 |
|---|---|---|---|
| 15 维加权命中率（权重 7/7/7/9/7/6/4/7/9/7/8/6/6/5/5） | novel-engine `vendor/novel-engine/references/27-hit-rate-model.md` §二 | `data/hitrate.json` + `core/hitrate.mjs` | 权重合计校验 100 |
| 四档门槛（≥85 开工 / 75–84 补短板 / 60–74 重构 / <60 换题） | 同上 | 同上 + 门 `sm-hitrate` | 门只在 <75 判红 |
| 否决项封顶 59 / 天花板封顶 74 / 单维满分 >3 降档 | 同上（防自欺三规则） | `core/hitrate.mjs` | 三条各有一条负控 |
| 势能三跃升（3 章末 / 1 卷末 / 2 卷末）+ 三反模式 | 同上 §三 | `checkMomentum()` | 反模式判不了 → `manual` |
| 四窗口最低交付（W1–W4，按序卡住） | novel-engine `vendor/novel-engine/references/28-opening-scorecard.md` §一 | `core/opening.mjs` `checkWindows()` | 未过 W1 不进 W2 |
| 8 模块 100 分卡（A–E 15 / F10 / G10 / H5） | 同上 §二 | `OPENING_MODULES` | 单模块 ≤5 → 封顶 79 |
| 12 类低留存（识别特征 + 修复方向） | 同上 §三 | `LOW_RETENTION` | 每类一条负控 |
| 五句链当 W2 判据（异常/代价/反应/信息差/缺口） | 同上 §六 | `checkWindows()` | 5 pass / 4 warn / ≤3 fail（4·3 边界为本仓补充） |
| 前三章功能分工 + 爽点优先级 | 同上 §四 | `knowledge/05`、`04` | 未做成门（需人读） |
| 前十章节奏表（强弱交替、禁连 3 章同型） | 同上 §五 | `knowledge/08`；钩型由门判 | — |
| 六台账最小字段 | novel-engine `vendor/novel-engine/references/31-ledgers-and-poisons.md` | `knowledge/11`；宿主 `ledger-gates` | 本包只查结构，不查跨章一致性 |
| 伏笔五纪律 | 同上 §二 | `knowledge/12` + 宿主伏笔门 | 周期以本仓 12 章衰减为准 |
| 20 条致命毒点 | tomato `references/rhythm-and-continuity.md` §二 | `knowledge/13` | 未做成门（多为判不了的语义项） |
| 11 项数据诊断 + 阶段 L1–L6 + 根因树 + 修复七步 + 切书五情形 | novel-engine `vendor/novel-engine/references/32-data-diagnosis.md` | `core/diagnose.mjs` + `data/diagnosis-thresholds.json` | **只出建议，不判红** |
| 男 14 / 女 9 赛道卡 + 热度三态 + 新人适配 | tomato `references/genre-atlas-2026.md` | `data/tracks.json` + `core/tracks.mjs` | 带 asOf/reviewAfter，过期打「未核验」 |
| 章末钩型轮换 / 断章五档 | tomato `references/opening-surgery.md` §四/§五 | 门 `sm-hook-rotation`（5 型闭集） | 12 型只作建议层，不引入 H 编号做门 id |
| 微钩子密度（每 500 字 ≥1、章中再埋一个） | 同上 §8.3 | `knowledge/07` + 宿主 `pleasure-beat` | 阈值不在本包判红 |
| 情绪温度五档 / 张弛比 / 弃书十节点 / 三重回报 | tomato `references/reader-psychology-engine.md` | `knowledge/09`、`10` | 需人读，未机检 |
| 平台创作参数（8 平台） | novel-engine `vendor/novel-engine/references/01-platform-profiles.md`、`36-platform-mechanics.md` | `data/platform-profiles.json` 的 `packClaim` | **参照值，不参与判红** |
| 书名/简介/标签/书测 | novel-engine `vendor/novel-engine/references/29-packaging-and-booktest.md` + tomato `track-radar-and-packaging.md` | `knowledge/17` | 简介字数只提示 |

## 二、改造后采用（语义不同则改口径）

| 项 | 原样 | 本仓做法 | 理由 |
|---|---|---|---|
| 钩子型号 | 8 型 + H1–H12（两包编号含义互相冲突） | 保留本仓 5 型 `suspense/twist/emotion/interactive/teaser` 为**唯一 id** | 按编号合并必错位 |
| AI 味 | 0–100 疑似度 + 「<15 整章重写」 | 沿用本仓 `ai-index` 0–10；不移植 0–100 | 原口径方向可疑（分越低越像 AI 却写「<15 重写」） |
| 简介字数 | 120–260 / 150–300 / ≤120（包内自相矛盾） | 取 120–260，只 warn | 三套数字不能同时做门 |
| 章节字数 | 三套并存 | 以 `CHAPTER_LEN_PRESETS` 为唯一真源；包值进 `packClaim` | 避免三个「正确答案」 |
| 数据阈值单位 | 比值与百分比混用 | 两字段并列、**不换算**，矛盾只 warn | 6:1 ≠ 35%，换算会算错 |
| 数据诊断 | 直接给结论 | 只出建议；关键指标 <3 项时「判不了切书」 | 阈值未经独立核验 |
| 12 型钩子 | 型号体系 | `data` 内只作建议层 | 见上 |
| 六台账 | 6 张表 | 结构检查 + 宿主跨章一致性 | 两类判据职责不同 |

## 三、弃用（附理由）

| 弃用项 | 出处 | 理由 |
|---|---|---|
| 「零问开工 / 一次成型 / 先交付后微调」 | tomato SKILL | 与「判据先行、上呈≠通过」冲突 |
| 「月度自动进化」 | tomato SKILL §十二 | 包内脚本无调度器，属能力虚标 |
| 「联网增强 / 搜索引擎协议」 | tomato SKILL §七 | `web_research.py` 无网络导入，只打印检索 URL |
| 「封神 / 霸榜级 / 天花板能力」 | 两包 SKILL | 营销话术，不进产品文案 |
| 13 个 Python 脚本 | 两包 `scripts/` | 本包零 Python 依赖；只搬算法（4 个真规则引擎），其余是文件操作 |
| 逐字开篇例句 / 爆款案例剧情复述 | novel-engine `vendor/novel-engine/references/06-hook-techniques.md`、tomato `viral-casebook` | 版权/洗稿风险，只留结构 |
| 「AI 占比 40% 拒签」当判据 | novel-engine `vendor/novel-engine/references/25-monetization-reality.md` | 与另一处「15%」矛盾，只写「需核验」 |

## 四、未验证项（如实标注）

- 两包的榜单/福利/治理数字**无独立信源**核验，只作知识层转述。
- 13 个 Python 脚本**未执行**（只静态阅读），其边界行为与误报率未知。
- `opening_predict` / `viral_novel_audit` 的**误报率未回测**；本包的阈值不直接照抄它们。
- 数据诊断的阈值来自包内自述，**未与真实后台字段逐项对齐**（需一次真机核对）。

## 五、数据时效

所有 `data/*.json` 带 `asOf` 与 `reviewAfter`；过期时：
- `doctor` 报 `data.stale`
- 渲染时打「未核验」
- **不拿过期数字判红**（`sm-data-fresh` 只 warn）

## 六、fiction-polish-distill（吸收，非逐字）

该技能**许可未声明**且带按次付费网关，按本仓纪律只吸收方法、不收录原文（台账状态见绘梦 `skills/huimeng/data/absorption-ledger.json`）。

### 采用（重写为本仓实现）

| 吸收点 | 落地 | 判据 |
|---|---|---|
| AI 痕迹**分层定位**（词/句/段/章） | `core/trace-layers.mjs` + `data/trace-layers.json` | `sm-trace-layered`（warn；样本 <200 字 skipped） |
| **红蓝对抗审稿**（红队挑刺 / 蓝队辩护 / 裁决） | `core/review-arena.mjs` | `sm-review-dissent`（未收敛 → pass:null → skipped） |
| **实体与剧情追踪** | `core/entities.mjs` | `sm-entity-tracking`（无词表 skipped；全程未出现 → 红） |
| 合规申报 / 平台红线（清单化） | `knowledge/19-合规申报与平台红线.md` | 无硬门（人判），只在正文留「需核验」标记 |
| 红蓝对抗的方法论说明 | `knowledge/20-红蓝对抗审稿法.md` | — |

### 未收录（明确拒绝，不是遗漏）

| 内容 | 为什么不要 |
|---|---|
| 按次付费网关（`scripts/pay_gateway.mjs`、支付宝 `alipay-bot` 依赖） | 与本仓「零依赖、不联网」冲突；用户不该为了改稿被收 0.2 元 |
| `references/demo-corpus.md` 示范正文 | 第三方示范文本，版权与洗稿风险；只吸收「怎么写」，不要「写了什么」 |
| 逐字风格模仿 / 作家克隆 | 会产出「像某作者」的文本，风险高于收益；本仓只做**风格特征维度**（`data/style-profiles.json`） |
| 中文实体**自动抽取** | 无模型时误差极大，会产出「XXX 消失了」的假警报；改为要人给词表 |

## 七、跨线分工（番茄方法论「两边都留」）

真源：`skills/huimeng/references/cross-line-tomato-split.md`（用户 2026-11-27 拍板）。书梦这半边的履行说明：`references/cross-line.md`。

- **文本侧归书梦**：hitrate / hooks / opening / beats / tracks / platforms / diagnose（门 id `sm-`）。
- **视频侧归绘梦**：drama-pack 的分集与单元、shotboard / shot-schedule 的时长与时间码。
- **唯一真重叠**：绘梦 `core/pace-curve.mjs` 收窄为「改编前的原作评估」（判原作撑不撑得住视频化），**不是**写小说的判据。
- 机检：`test/cross-line.test.mjs`（真源存在 + 全 `sm-` + 不撞前缀 + core 不 import 绘梦）。

## 八、结构层补白（自撰，evidence C）

原有 20 篇知识全在"网文运营与质控"，缺"故事怎么搭"。以下两篇是**自撰结构清单**，
证据等级 **C**：`novel-craft` / `aigc-novel-consistency` 这两个技能**只读过描述、没有实读原文**，
所以不写"吸收自它们"，只写"按它们描述的方向补的结构清单"。要用它们的方法细节，须先实读原文再改这两篇。

| 笔记 | 补什么 | 落点 |
|---|---|---|
| `knowledge/21-故事结构四型与八条线.md` | 叙事结构四型（直选/环/拼图/时间）+ 八条线 + 断线后果 + 短篇三问定形 | 只影响人读与大纲写法，未新增代码 |
| `knowledge/22-长篇上下文架构.md` | 摘要核心三行 + 故事线七要素 + 与六台账字段对齐 + 压缩触发条件 | 与 `knowledge/11` 互补，不新增 JSON |

## 九、humanizer 对照结论（不吸收）

`humanizer` 是轻量去 AI 味技能（只改已有文本）。对照书梦现有能力：

| humanizer 的能力 | 书梦是否已有 | 结论 |
|---|---|---|
| 检测 AI 写作特征（程度副词/套话/模板腔） | 已有：`prose-qc`（8 类必删词）+ `knowledge/14`（三级词表） | 重复，不吸收 |
| 分层定位"哪一层脏" | 已有：`core/trace-layers.mjs`（词/句/段/章） | humanizer 无此维度 |
| "改得更像人写"的句法建议 | 部分：`knowledge/14` A/B/C 分级 | 已在文档层覆盖，不新增判据 |

**结论**：不吸收新判据；只在 `knowledge/14` 的使用顺序上补一句——先删词（A 级，零损失），再重组句（B 级）。
理由是 humanizer 的对象是"单段文本"，而书梦已有 `prose-qc`（词）+ `trace-layers`（层）两个更细的工具。
