# 书梦 · 症状路由（你说什么 → 进哪篇 / 跑什么）

> 先查这张表，再读文件；不要从目录开始翻。
> 「读」列是 `modules/` 下的篇名或 `knowledge/` 下的篇名；「跑」列是 `node bin/shumeng.mjs …` 的真实子命令。

| 你的说法 | 读 | 跑 | 通过标准 |
|---|---|---|---|
| 这个题材能不能写 / 有没有爆款相 | `01-pitch` + `knowledge/01` | `hitrate --file <卡>` | 总分 ≥75 且否决项不为 0 |
| 我连立项卡都没有 | `01-pitch` | `hitrate`（会告诉你 15 维怎么填） | 卡里 15 维齐、每维一句扣分理由 |
| 平台选哪个 / 番茄还是起点 | `02-form` + `knowledge/15` | — | `form.json` 写了 platform + audience |
| 起书名 / 写简介 / 配标签 | `02-form` | — | 书名 ≤ 平台 `titleMax`；简介前三行出冲突 |
| 世界观怎么搭 / 力量体系 | `03-worldbook` | — | 八大模块齐，关键场景 ≥3 |
| 人物立不住 / 人设崩 | `04-characters` | — | 主卡 ≥1，动机可回溯 |
| 关系图 / 谁和谁有什么仇 | `05-relations` | — | 每条边有类型与强度 |
| 伏笔埋了忘了收 | `06-foreshadow` + `knowledge/12` | `check --root` | 伏笔无逾期未处置 |
| 大纲怎么写 / 分卷 | `07-outline` + `knowledge/03` | `check --root` | 大纲章数 ≥ 正文章数；钩型相邻不同型 |
| 细纲怎么填 / 每章多少字 | `08-detail` + `knowledge/15` | — | 每章强度/字数/时空/钩子/边界齐 |
| 这一章怎么写 / 续写 / 卡文 | `09-chapter` + `knowledge/07`/`08` | `opening --root` | 开篇 ≥70；爽点与微钩子密度达标 |
| 前三章没人看 / 开篇不行 | `09-chapter` + `knowledge/04`/`05` | `opening --root` | ≥85 可进下一阶段；<70 重构 |
| 写得像 AI / 去 AI 味 | `10-qa-gates` + `knowledge/14` | `check --root` | AI 味指数与必删词达标 |
| 有没有吃书 / 前后矛盾 | `10-qa-gates` + `knowledge/11` | `check --root` | 六账齐备；钩子轮换不撞型 |
| 投稿前检查 / 能不能发 | `11-deliver` | `check --root` | 门全绿且无 skipped 冒充通过 |
| 上线了没量 / 要不要切书 | `12-platform` + `knowledge/16`/`17` | `diagnose --file <metrics>` | 拿到 11 项里的关键 4 项再判 |
| 二十本书一起看 / 哪本最快烂 | `13-standalone` | `db --action rebuild` → `db --action stats` | 索引进过期清单为空 |
| 想脱离插件单跑 | `13-standalone` | `doctor` | `pluginLinked:false` 且能力分级列出 |
| 我要一条流水线走完 | `chains/new-book` | 按链里步骤 | 每步的「通过标准」逐条满足 |
| 只想让它自己判一遍 | `10-qa-gates` | `check --root` | 四态里没有 fail |
| 这个门为什么红了 | `10-qa-gates` | `gates`（看语义）+ `check` | 门的 `reason` 能照做 |
| 判不了怎么办 | `13-standalone` | — | 显形 `skipped`，不许当绿 |

## 三条铁律

1. **先立项再写**：没有 `hitrate.json` 就写正文 = 一票否决。
2. **先开篇再往下写**：`opening` <70 时继续写，等于把问题放大十倍。
3. **判不了就显形**：`skipped` / 人工维只表示「没判」，不是「通过」。
