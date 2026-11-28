# 独立使用（无阶段）

## 这一步只回答一个问题
没有插件时，这个包还能做哪些事、怎么调；做不到的部分报 `blocked`，不许假装能做。

## 产物（写到哪、长什么样）
不产生产物，产出一份「能做什么 / 不能做什么」的清单。
要点先记一条：**本包只读产物，不替你写产物**。`hitrate.json`、`outline.json`、`chapters/*.md` 都由人或宿主写，CLI 负责判。

## 怎么做（3–6 步，可执行）
**用法一 · 独立 CLI**（零依赖，任一目录可跑）：
```
node bin/shumeng.mjs doctor
node bin/shumeng.mjs stages
node bin/shumeng.mjs hitrate --root <书目录>
node bin/shumeng.mjs opening --root <书目录>
node bin/shumeng.mjs check   --root <书目录>
```
其余子命令：`gates`、`knowledge`、`contracts`、`examples`、`version`、`help`。`help` 是唯一权威清单，别照别人的笔记敲。

**用法二 · 当技能读**：`SKILL.md` 给决策骨架，`modules/` 给逐阶段做法，`knowledge/` 给经验（单轮最多三篇），`chains/` 给串法。

**用法三 · 当库 import**：只从 `core/index.mjs` 拿，不直接 import 内部文件：
```
import { NOVEL_STAGES, loadHitrateModel, scoreHitrate, scoreOpening, runShumengGates } from './core/index.mjs'
```
`runShumengGates` 需要 `book`、`stat`、`dataFiles`、`hostGateIds`、`today` 五项上下文，缺项就显形 `skipped`。

**能力分级**（真源在 `data/capabilities.json`）：
- `standalone`：立项命中率、开篇卡、势能、包装、赛道、台账、文面度量、钩子、节拍、知识层、索引库、`check` 全部门。
- `plugin-only`：`generate-chapter`、`write-to-panel`、`text-channel`、`upload-plan`。

**插件不在时的 `blocked` 与替代路径**：
- `text-channel` → 本包不调模型；用你自己的模型或编辑器写，写完回来跑 `check`。
- `generate-chapter` → 同上，生成不由本包负责。
- `write-to-panel` → 产物一律落盘到 `<书>/`，面板只是另一个读它的界面。
- `upload-plan` → 见 `11-deliver.md` 的手工清单。
- `contracts` → 当前没有生成契约文件，命令会如实报空；不要以为「跑过就等于有契约」。

## 过的门
- `sm-stage-gate-wired`：阶段声明的门必须在本包或 `data/host-gates.json` 里真实存在，否则算死 id——这条是独立运行时的自保。
- `sm-data-fresh`：数据表过期只 warn，标「未核验」。

## 判不了的时候
- 宿主门（`novel-*`）在独立包内是 `skipped`：本包不执行它们，不把它们算绿。
- Node 版本不足、`node:sqlite` 不可用 → 索引库降级为 JSON 后端；`doctor` 会写出来。
- 需要联网取榜单 → 本包不联网，趋势数据靠人工更新并标 `asOf`。
- `diagnose` / `db` / `tracks` 已可用；`upload`（投稿/发布）**没有**——那要浏览器与账号，属插件侧（`aigc_upload_*`）与人工，本包不碰。
- CLI 只读不写：除 `hitrate --write` 与 `db --action rebuild` 外，其它命令不改盘。

## 常见错（每条一句话，能照做）
- 以为 CLI 会把产物写出来：它只读卡、只判分。
- 用插件里的同名模块当第二实现：实现唯一在本包 `core/`。
- 把 `skipped` 计成通过：它只是没判。
- 直接 import 内部文件：只从 `core/index.mjs` 取。
- 凭记忆敲子命令：先跑 `help`。
