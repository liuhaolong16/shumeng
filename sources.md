# 第三方与来源清单

> 判定口径：**随包分发的东西必须有许可与出处**；只吸收思想、不复制原文的，记在 `references/source-map.md` 里但不构成分发。
> 生成时间：2026-11-29（对应 0.2.0）。复查：`node tools/audit-thirdparty.mjs --public`

## 一、随包的第三方内容（必须合规）

| 内容 | 位置 | 许可 | 处理 |
|---|---|---|---|
| novel-engine 原文（54 文件上游 + 2 份本地补录） | `vendor/novel-engine/` | **MIT**（上游未附 LICENSE，本地补录 `LICENSE.novel-engine` 并在 `ATTRIBUTION.md` 写明） | 逐字节复制，不修改；只随包含 `.md/.json/.yaml`，`.py` 不进包 |
| 文风样本 4 篇（红楼梦/孔乙己/沉沦/红楼梦三回） | `data/style-corpus/04-07` | **公有领域**（作者逝世逾 50 年） | 短节选，仅作句法分析 |
| 文风样本其余 58 篇 | `data/style-corpus/`（**仅在开发仓**） | 多为在连载网文节选，**未授权** | **不随包**：`package.json.files` 不覆盖；`test/package-surface.test.mjs` 守着 |

## 二、只吸收思想、不分发原文的来源

逐条在 `references/source-map.md`（含采纳/改写/拒绝四种处置）：

| 来源 | 处置 | 产出 |
|---|---|---|
| `novel-engine` | 部分页面吸收进 `knowledge/`，原文另在 `vendor/` | 01–18 篇知识 |
| `tomato-viral-novel` | absorbed（镜像已删） | 09/10/13/17 篇 + `data/tracks.json` 23 卡 |
| `fiction-polish-distill` | 只吸方法（付费网关/demo 语料/逐字仿写/中文 NER **明确不收**） | `core/trace-layers` / `review-arena` / `entities` + knowledge 19/20 |
| `novel-craft`（结构方向） | evidence C：**未实读原文**，只按其描述补自撰结构清单 | `knowledge/21` |
| `aigc-novel-consistency`（上下文架构） | evidence C：同上 | `knowledge/22` |
| `humanizer` | 对照后**不吸收**（能力已被 `prose-qc` + `trace-layers` 覆盖） | 结论记在 source-map §九 |

## 三、我方自有内容

- `core/`、`bin/`、`modules/`、`chains/`、`agents/`、`contracts/`、`knowledge/` 的原创部分：**MIT**（见 `LICENSE`）；
- `data/*.json` 判据表：我方整理，MIT；其中 `tracks.json` 的赛道名称取自公开平台分类，不构成对他人数据库的复制。

## 四、这份清单怎么验

```bash
node tools/audit-thirdparty.mjs --public   # 0 阻断 0 警告才是可公开分发
node --test test/package-surface.test.mjs  # 语料/许可的硬判据
```
