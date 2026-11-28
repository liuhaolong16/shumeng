# 跨线分工（书梦侧半份）

> **唯一真源**是绘梦侧的 `skills/huimeng/references/cross-line-tomato-split.md`（用户 2026-11-27 拍板：**两边都留**）。
> 本文件是**书梦这半边的履行说明**——写清我用哪些字段、我不做什么、跨线只走什么方向。两份冲突时以真源为准，并当场改这里。

## 一、我持有什么（文本侧）

| 能力 | 模块 | 用法 |
|---|---|---|
| 爆款命中率 / 势能 | `core/hitrate.mjs` + `data/hitrate.json` | 动笔前打分（15 维加权 + 否决/天花板） |
| 钩子类型学 + 钩子库 | `core/hooks.mjs` / `core/hook-library.mjs` | 章末钩型闭集（5 类）+ 库；绘梦**只读引用** |
| 黄金三章 / 开篇 | `core/opening.mjs` | 章级 100 分卡 + 四窗口 |
| 章内节拍 / 爽点密度 | `core/beats.mjs` | 章内节点排布 |
| 题材赛道 | `core/tracks.mjs` + `data/tracks.json` | 男 14 / 女 9，带 asOf/reviewAfter |
| 平台字数与节奏 | `core/platforms.mjs` + `data/platform-profiles.json` | 8 平台口径 |
| 诊断与门 | `core/diagnose.mjs` / `core/gate.mjs` / `core/gates.mjs` | 11 指标 + 四态门引擎（**门 id 前缀 `sm-`**） |

## 二、我不做什么

- **不做视频侧节奏**：单集时长、单元拆分、钩子落在第几秒、分镜时长/时间码、分集交付清单——那是 `core/drama-pack.mjs` / `shotboard` / `shot-schedule`。
- **不接管 `pace-curve`**：绘梦的 `core/pace-curve.mjs` 已收窄为「**改编前的原作评估**」（拿一本小说判它撑不撑得住视频化）。书梦写新章**不该**调它，用 `opening` / `beats` / `hitrate` 即可。
- 不写绘梦的 `absorption-ledger.json` / `libtv-skill-catalog.json` / `skill-capability-matrix.json`。

## 三、接口方向（只读）

```
书梦 ──(只读)──▶ 绘梦：章节摘要 / 钩子清单 / 节奏诊断结论（供改编评估）
绘梦 ──(只读)──▶ 书梦：无（绘梦不反向写小说侧数据）
```

## 四、前缀纪律（**已按实际改过**）

真源文档原先写「书梦用 `nv-` / `sh-`」，但：

- 书梦现有门 id **全部是 `sm-`**（`sm-prereq-order` / `sm-hitrate` / `sm-opening` / `sm-hook-rotation` / `sm-trace-layered` …），改前缀会打断面板、快照与既有测试；
- `sh-` **已经是绘梦分镜表的**副前缀（真源 §二「绘梦持有」表里 `sh-*（分镜表）`）。

所以实际口径：**书梦 = `sm-`，绘梦 = `dp-` `ss-` `sb-` `sh-` `wr-` `rp-` `sf-` `cs-`**。
新增判据前两侧都 grep 一遍；`test/cross-line.test.mjs` 守这条（撞前缀就红）。

## 五、机检对应

- `test/cross-line.test.mjs`：真源文档存在、书梦门 id 全 `sm-`、不出现绘梦前缀、书梦 `core/` 不 import 绘梦模块、本文件与真源的归属关键词一致。
