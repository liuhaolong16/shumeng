# 日更连载

## 什么时候走这条
已经在连载，每天要出一章或几章。目标是「不断更、不吃书、章末能留人」，不是每章都改到完美。

## 前置
- 大纲已覆盖到今天要写的章（`sm-outline-coverage` 不红）。
- 六台账里至少状态账本、伏笔清单在维护。
- 昨天那一章已经跑过一次 `check`，不留隔夜红。

## 步骤（编号，每步一句做什么 + 跑什么命令 + 通过标准）

1. **开工对账** — 跑 `node bin/shumeng.mjs stages`；过：知道自己在哪一步、缺哪件产物。
2. **读昨天的尾巴** — 打开上一章末段，确认今天第一句接得住它。接不住就先补一句桥。
3. **写今天这章** — 按 `modules/09-chapter.md`：`spaceTime` 落第一句，`tension` 三条各找落点，`boundary` 别越界。
4. **过门** — 跑 `node bin/shumeng.mjs check --root <书>`；过：`novel-seam-bridge`、`novel-chapter-duplicate`、`novel-state-ledger`、`novel-timeline-anchor` 不红。
5. **看钩子** — 过：本章 `hookKind` 与上一章不同型（`sm-hook-rotation`）。
6. **记账** — 更新状态账本、伏笔清单、出场角色。过：今天新埋的伏笔都登记了，今天该收的收了。
7. **推进大纲** — 写到第 N 章就补到第 N 章之后几章；过：`sm-outline-coverage` 不红。
8. **卡文时查经验** — 跑 `node bin/shumeng.mjs knowledge --q 钩子`；过：读到对应篇，单轮最多三篇。

## 走不下去的分叉
- 今天的章推不动主线 → 先确认它是不是该合并；过渡章允许，但 `readerPayoff` 要写清读者拿到了什么。
- 大纲被正文反超 → 停更一天补纲，比连写三章再回头改便宜。
- 与上一章重复 → `novel-chapter-duplicate` 会点出来，合并或换视角重写。
- 状态对不上（谁死了又出现）→ 回账本改，别在正文里打补丁。
- 时间紧到只能保一件事 → 保接缝与钩子，文面可以明天再修。
