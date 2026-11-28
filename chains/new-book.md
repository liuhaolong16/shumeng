# 新书：从零到交付

## 什么时候走这条
手上只有一个题材想法，或者一个只有几章试验稿的目录，想按顺序把十步走完。

## 前置
- 装好 Node，能跑 `node bin/shumeng.mjs version`。
- 认三件事：平台、频道、形态。任一不明先问，别默认。
- 准备一个空书目录，产物都落在它下面（结构见 `SKILL.md` 的输入契约）。

## 步骤（编号，每步一句做什么 + 跑什么命令 + 通过标准）

1. **自检** — 跑 `node bin/shumeng.mjs doctor`；过：`ok` 为真，数据表无过期（过期只 warn，但要记下来）。
2. **立项目** — 按 `modules/01-pitch.md` 落 `hitrate.json`，跑 `node bin/shumeng.mjs hitrate --root <书>`；过：`sm-hitrate` 不红，`status` 允许开写。没过就别往下走。
3. **定设定** — 按 `modules/02-form.md` 落 `form.json`，跑 `node bin/shumeng.mjs check --root <书>`；过：`missing` 里不再有 `form.json`。
4. **搭世界与人物** — 走 `03`–`05`，每落一件就跑一次 `check`；过：`novel-worldbook-complete`、`novel-charcard-fit`、`novel-relation-graph-complete`、`novel-relation-conflict` 没有红。
5. **铺伏笔** — 走 `06`，跑 `check`；过：`novel-foreshadow-recycle` 不红（每条都有回收章号）。
6. **出大纲** — 走 `07`，跑 `check`；过：`novel-outline-fields`、`novel-acts-structure`、`sm-hook-rotation` 不红。
7. **落细纲** — 走 `08`，跑 `check`；过：`novel-outline-detail` 不红，强度曲线不是一条直线。
8. **写前三章** — 走 `09`，跑 `node bin/shumeng.mjs opening --root <书>`；过：`sm-opening` / `novel-opening-score` 不红。这是最该反复改的一步。
9. **写后续章** — 每章写完跑 `check`；过：`chapter` 阶段十道门不红，`sm-outline-coverage` 不红（大纲始终覆盖正文）。
10. **交付** — 走 `11`，跑 `check` 最后一次；过：`novel-deliverables` 不红、`ok` 为真，然后交人终审。

## 走不下去的分叉
- 第 2 步分数不够 → 回 `01` 换题材切口或换赛道，别改阈值。
- 第 5 步回收章号写不出 → 说明反转还没落到章节上，回 `07` 先定章。
- 第 8 步开篇门一直红 → 走 `chains/golden-three.md`，不要靠加长正文硬救。
- 第 9 步大纲被正文反超 → 先补纲再写，`sm-outline-coverage` 会一直红。
- 交付卡在缺件 → 缺就是缺，写进报告，不要用「基本齐了」代替。
