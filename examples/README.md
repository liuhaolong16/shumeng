# 随包样例

本目录是**随包样例**：几份最小、可直接阅读的真实书稿片段，供 `modules/11-deliver.md` 第 4 步对照文件树使用。

上架包只收录下列**平铺文件**（两级目录，不嵌套 `chapters/`），开源仓的原始样例仍在 `examples/good/`、`examples/weak/`、`examples/long/`：

| 文件 | 用途 |
|---|---|
| `good-form.json` | 合格样例的立项表：作品定位、平台口径、篇幅与标签 |
| `good-outline.json` | 合格样例的纲目结构：卷 / 章与关键钩子 |
| `good-chapter-001.md` | 合格样例的正文首章：章名 + 正文 |
| `weak-form.json` | 弱样例的立项表：用于对照命中率差异 |
| `weak-chapter-001.md` | 弱样例的正文首章：用于对照开篇评分差异 |

## 怎么用

1. 用 `node bin/shumeng.mjs hitrate --root <你的书目录>` 看立项命中率；
2. 用 `node bin/shumeng.mjs opening --root <你的书目录>` 看开篇评分；
3. 拿输出与上面的合格 / 弱样例对拍，确认 `form.json`、`outline.json`、`chapters/ch001.md` 的落点和字段名没写错。

**免费先行版**不含 `examples` 命令（`help` 中不列，运行时返回未知命令），但本目录随包提供，直接按路径阅读即可；完整版还可用 `node bin/shumeng.mjs examples` 列出目录。

样例只用于对照结构，不代表评分门槛；阈值以 `data/*.json` 与 `core/gates.mjs` 为唯一真源。
