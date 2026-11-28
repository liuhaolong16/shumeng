# 写正文（chapter）

## 这一步只回答一个问题
这一章写出来有没有兑现细纲。兑现不了就回细纲改，不要在正文里硬圆。

## 产物（写到哪、长什么样）
`<书>/chapters/chNNN.md`，一章一文件，章号三位补零。
章首保留锚点注释（`<!-- anchoredTo: N -->`），它把正文锚回大纲；删了这条，锚点门就无从判定。
正文只写场景，不写作者说明；章末停在未完成处。

## 怎么做（3–6 步，可执行）
1. 打开本章细纲：`spaceTime` 落第一句，`tension` 三条各找一处落点，`pacing` 决定这章的松紧。
2. 按 `boundary` 的负面清单写，别把不该出现的线拉进来。
3. 写完当场对三件事：出场人物都在角色卡里、用到的规则在世界书里、埋的伏笔已登记。
4. 开篇三章另算：跑 `node bin/shumeng.mjs opening --root <书目录>` 看四窗口与评分卡。
5. 全章跑 `node bin/shumeng.mjs check --root <书目录>`，逐条看 `chapter` 阶段的十道门。
6. 有红就改这一章，不要靠改上游去糊过去。

## 过的门
- `novel-text-anchor`：正文与大纲锚点是否对得上。
- `novel-text-relation-anchor`：正文里的人物关系有没有跑偏。
- `novel-timeline-anchor`：时间线有没有打架。
- `novel-knowledge-fill`：设定与知识有没有被填上（不是空转）。
- `novel-state-ledger`：状态账本有没有跟着更新。
- `novel-seam-bridge`：与上一章的接缝有没有接住。
- `novel-chapter-integrity`：本章结构是否完整。
- `novel-chapter-duplicate`：是否与旧章重复。
- `novel-prose-quality`：文面质量。
- `novel-opening-score` / `sm-opening`：开篇验收（宿主与独立包各一实现）。
- `sm-prereq-order`：首章不得早于大纲；写在设定之前必判红。

## 判不了的时候
- 首章不足两百字（去掉注释后）→ 开篇门返回 `skipped`，不是通过。
- 本章是过渡章、没有强冲突 → 允许，但 `readerPayoff` 要写清读者拿到了什么。
- 正文与细纲冲突且作者要保正文 → 回头改细纲，两处不能各说各的。

## 常见错（每条一句话，能照做）
- 删掉章首锚点注释：留着，门靠它对齐。
- 一章里塞两章的量：拆章，或按 `words` 压回预算。
- 用旁白交代设定：改成人物做一个动作把规则用出来。
- 章末把话说完：留一个未完成处再收。
- 红门没改就往下写：下一章会把这一章的错误放大。
