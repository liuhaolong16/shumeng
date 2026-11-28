# 审稿与改稿（chapter → deliver）

## 这一步只回答一个问题
哪些地方真的不合格、该怎么改。不是「读着还行」，是有没有红门、红在哪一条。

## 产物（写到哪、长什么样）
不产新结构，改的是已有产物：`chapters/*.md`、`outline.json`、`clues_foreshadow.json`、`relation_graph.json`。
每次改完留一条记录：改了什么、为什么改、哪道门从红转绿。记录写进 `exports/` 的自检报告，不散落在对话里。

## 怎么做（3–6 步，可执行）
1. 先跑 `node bin/shumeng.mjs check --root <书目录>`，只看 `state` 不是 `pass` 的条目。
2. 分两类：`fail` 是要改的，`skipped` 是没判的。后者不算绿，也不许写进「已通过」。
3. 按门的归属回上游改：结构问题回 `07` / `08`，文面问题留本章改。
4. 想知道门本身是不是空壳：`node bin/shumeng.mjs gates`，它会自证每条门都能判红。
5. 复跑 `check`，确认红的转绿，且没有把别的门弄红。
6. 内容层面的判断（好不好看、像不像人写的）交人，不由写的人自评。

## 过的门
- `novel-prose-quality`、`novel-chapter-integrity`、`novel-chapter-duplicate`：文面与结构三条。
- `novel-text-anchor`、`novel-text-relation-anchor`、`novel-timeline-anchor`、`novel-knowledge-fill`、`novel-state-ledger`、`novel-seam-bridge`：一致性与连续性六条。
- `novel-opening-score`、`sm-opening`：开篇验收。
- `novel-deliverables`：交付四件套是否齐。
- `sm-stage-gate-wired`：阶段声明的门必须真实存在，防「门写了但没实现」。

## 判不了的时候
- 判据只认机检子集 → 其余进 `manual`，显形为「未判」，不当绿。
- 样本不足（章太短、缺上游产物）→ 门返回 `skipped`，先补样本再说。
- 两条门互相打架（改了这条红了那条）→ 停手，把冲突上呈裁决，不硬凑。

## 常见错（每条一句话，能照做）
- 自己写完自己判通过：内容门只能由人确认。
- 把 `skipped` 统计进通过率：它不计入分母。
- 只改被判红的那一句：同一病灶常在同章出现多次，改完通读一遍。
- 为了过门删内容：删到「门绿但故事断了」比红更糟。
- 改完不复跑：复跑一次成本很低，漏跑等于没改。
