# 路由表（无阶段）

## 这一步只回答一个问题
这句话该进哪一步、该跑哪条命令。这里不写正文，也不判分。

## 产物（写到哪、长什么样）
不产生产物。输出只有一个决定：进哪一篇 + 跑哪条命令。
入口是 `modules/` 这 14 篇，串起来的走法在 `chains/`。

## 怎么做（3–6 步，可执行）
1. 先认三件事：平台、频道、形态。任一不明就先问，别默认。
2. 照下表落到一篇 module。
3. 该篇要上游产物时先回上游，顺序见 `core/stages.mjs` 的 `NOVEL_STAGES`。
4. 想让它自己判一遍：`node bin/shumeng.mjs check --root <书目录>`。
5. 不知道走到哪：`node bin/shumeng.mjs stages`。

| 用户说什么 | 进哪篇 | 跑什么 |
|---|---|---|
| 这个题材值不值得写 | `01-pitch.md` | `hitrate --root <书>` |
| 有没有爆款相 / 帮我评选题 | `01-pitch.md` | `hitrate --root <书>` |
| 起书名 / 写简介 / 配标签 | `02-form.md` | `check --root <书>` |
| 写给谁、多长、投哪个平台 | `02-form.md` | `check --root <书>` |
| 写世界书 / 规则体系 | `03-worldbook.md` | `check --root <书>` |
| 人物卡 / 主角动机 | `04-characters.md` | `check --root <书>` |
| 关系图 / 冲突从哪来 | `05-relations.md` | `check --root <书>` |
| 伏笔 / 埋了没收 | `06-foreshadow.md` | `check --root <书>` |
| 大纲 / 分卷 | `07-outline.md` | `check --root <书>` |
| 细纲 / 这章强度与钩子 | `08-detail.md` | `check --root <书>` |
| 写这一章 / 续写 / 卡文 | `09-chapter.md` | `check --root <书>` |
| 开篇行不行 / 黄金三章 | `09-chapter.md` | `opening --root <书>` |
| 改稿 / 去 AI 味 / 审稿 | `10-qa-gates.md` | `check --root <书>` |
| 投稿前自检 | `11-deliver.md` | `check --root <书>` |
| 上线掉量 / 要不要切书 | `12-platform.md` | `check --root <书>` |
| 整套跑一遍 | `chains/new-book.md` | `doctor` → `stages` |
| 只想让它判一遍 | 本表 | `check --root <书>` |
| 有哪些门 / 门是不是空壳 | `10-qa-gates.md` | `gates` |
| 阶段机走到哪 / 下一步 | `08-detail.md` | `stages` |
| 卡文 / 想查经验 | `13-standalone.md` | `knowledge --q <词>` |
| 随包样例在哪 | 本表 | `examples` |
| 契约字段长什么样 | `13-standalone.md` | `contracts` |
| 装好了吗 / 数据过期没 | `13-standalone.md` | `doctor` |
| 当库 import 怎么用 | `13-standalone.md` | `version` |
| 要不要做短剧 | 不进门，转绘梦 | 不跑 |

## 过的门
本阶段不涉及判定。表里引用的门 id 由 `sm-stage-gate-wired` 守：阶段声明的门必须真实存在，否则算死 id。

## 判不了的时候
- 平台不明 → 不按任何平台判字数与节奏，写「平台未定」。
- 频道不明 → 情绪刚需维记 `pendingHuman`，不猜男频女频。
- 形态不明（长篇 / 短篇 / 单场景）→ 先问；短篇的分卷与阶梯规则整段作废。
- 用户只说「帮我写小说」→ 默认从 `01-pitch` 起步，并写明这是默认假设。

## 常见错（每条一句话，能照做）
- 跳过立项直接写正文：先补 `hitrate.json`，没立项卡就是一票否决。
- 把改稿当重写：改稿进 10，重写回 09。
- 拿 `skipped` 当通过：它只是没判。
- 在路由层就开始写正文：这里只做入口决定。
- 平台没定就套字数档：改成「平台未定」的通用说明。
