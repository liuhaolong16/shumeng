# 细纲（detail）

## 这一步只回答一个问题
这一章的强度、时空、钩子、边界各是什么。细纲不产新文件，它就在 `outline.json` 的 `chapters[]` 里。

## 产物（写到哪、长什么样）
`<书>/outline.json` 里每章补齐可机检字段：
`intensity`（强度）、`words`（目标字数）、`spaceTime`（时间 / 天气 / 地点）、`tension`（三条对峙线）、`emotionArc`（情绪转折）、`boundary`（本章不写什么）、`pacing`（`{kind, next}`，kind 取 `PACING_KINDS`）、`readerPayoff`（读者收获 + 未答问题）。
字段名与档位以 `core/stages.mjs` 的 `CHAPTER_FIELDS` 为准。

## 怎么做（3–6 步，可执行）
1. 按弧推进：先定这一弧的强度曲线（哪几章高、哪一章喘），再逐章填。
2. 每章先定 `pacing.kind`，再写 `pacing.next`（下一章该干什么）。相邻章的 kind 不许一模一样。
3. 写 `spaceTime`：时间、天气、地点，第二场景另起一句。正文第一句就从这里落。
4. 写 `tension` 三条：每条「谁要什么 / 谁挡 / 代价」。三条都空说明这章没有对峙。
5. 写 `boundary`：三到六条「本章不写什么」，防跑题。
6. 写完跑 `node bin/shumeng.mjs check --root <书目录>`，看 `novel-outline-detail` 的分布结论。

## 过的门
- `novel-outline-detail`：细纲分布门（覆盖率 / 强度曲线 / 字数预算；宿主实现，规则表在 `core/detail-rules.mjs`）。
- `novel-outline-fields`：单章字段取值合法（与上一条分工：那条判单章，这条判全书分布）。

## 判不了的时候
- `spaceTime` 不必每章都有，覆盖率交给门判，别为凑覆盖写假时间。
- 一章跨两个时空又说不清 → 拆成两章，或在本章 `boundary` 里写明「跨场只写一场」。
- 强度整弧都一样 → 门会提示曲线平，但不判红；要人决定怎么改。

## 常见错（每条一句话，能照做）
- 强度全填同一个数：按弧设计高低，别糊成一条直线。
- `words` 不填：它是派活预算，缺了就算不出该给多少篇幅。
- `boundary` 写成「要写什么」：改成负面清单。
- `pacing.kind` 自造词：只取 `PACING_KINDS` 里那几个。
- 另开一个细纲文件：不建第二份真相，全写回 `chapters[]`。
