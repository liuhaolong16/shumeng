# 创作设定（form）

## 这一步只回答一个问题
写给谁、多长、在哪个平台发。三件事定不下来，后面所有字数与节奏判断都没有对象。

## 产物（写到哪、长什么样）
`<书>/form.json`：类型、目标字数、每章预期字数、平台 id、频道、书名候选（可多个）、一句话想法。
平台 id 只认 `core/platforms.mjs` 的 `PLATFORM_IDS`；写不认识的 id 等于没定平台。
书名 / 简介 / 标签是同一份设定的门面，落盘时和 `form.json` 放在一起，不另开真相。

## 怎么做（3–6 步，可执行）
1. 定平台：跑 `node bin/shumeng.mjs doctor` 确认包可用，再读 `core/platforms.mjs` 看该平台的 `pace`、`titleMax`、`firstHookByChars`、`openingByAudience`。
2. 定频道：男频 / 女频 / 不分。频道决定开局型，由 `pickOpening(platform, audience)` 给，不靠感觉。
3. 定形态与字数：长篇按平台档，短篇与单场景另算；章粒度看 `CHAPTER_LEN_PRESETS`，平台有档就用平台档。
4. 起书名与简介：书名长度不超过该平台 `titleMax`；简介前三行要出冲突与代价，不写世界观说明。
5. 落盘 `form.json`，跑 `node bin/shumeng.mjs check --root <书目录>` 看缺项与提醒。
6. 三件事有任一没定，就在 `form.json` 里显式留空并标注「待定」，不要填一个猜的值。

## 过的门
本阶段不设阶段门（`core/stages.mjs` 里 form 的 `gate` 为空）。
跑 `check` 时 `sm-data-fresh` 会顺带提醒数据表是否过期；平台一旦写进 `form.json`，后面 `novel-platform-fit` 才有判定对象。

## 判不了的时候
- 平台不明 → 不按任何平台判字数与节奏，回执写「平台未定」，只给通用档。
- 频道不明 → 开局型不猜，记 `pendingHuman`。
- 形态不明 → 先问；短篇的分卷与阶梯规则整段作废。
- 字数目标与平台档冲突 → 以平台档为准，并写明是默认假设。

## 常见错（每条一句话，能照做）
- 先起书名再定平台：书名长度与噱头强度是平台决定的，顺序反了会白改。
- 简介写成背景介绍：改成前三行出冲突与代价。
- `form.json` 里填不存在的平台 id：改用 `PLATFORM_IDS` 里的值。
- 把「女读者也会看」当频道判断：频道只按投放口径定。
- 字数目标写成一个精确数字却不写章粒度：两处都要有。
