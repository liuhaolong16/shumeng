# 大纲（outline）

## 这一步只回答一个问题
每一章推进了什么。推进不动的一章，就是该合并或该删的一章。

## 产物（写到哪、长什么样）
`<书>/outline.json`：`chapters[]` 每章至少 `no`、`title`、`summary`、三组 id（埋设伏笔 / 回收伏笔 / 出场角色）；有分卷时另带 `acts[]`。
章末钩子写 `hookKind`，取值只认 `core/hooks.mjs` 的 `END_HOOK_TYPES`（悬念 / 反转 / 情感 / 互动 / 预告，代码里是 suspense / twist / emotion / interactive / teaser）。

## 怎么做（3–6 步，可执行）
1. 先定主线一句话，再推到卷：每卷写「从哪到哪、卷末翻一次什么」。
2. 逐章写 `summary`：一句「谁做了什么、结果变了什么」。写不出「变了什么」就是没推进。
3. 给每章补三组 id：埋的伏笔、收的伏笔、出场角色。id 必须与角色卡、伏笔清单里已有的对得上。
4. 定钩子型：相邻两章不许同型，五型轮着用。
5. 跑 `node bin/shumeng.mjs check --root <书目录>`，看 `novel-outline-ratio`、`novel-acts-structure`、`novel-outline-fields`，以及独立的 `sm-hook-rotation`、`sm-outline-coverage`。
6. 正文写到第几章，大纲就得覆盖到第几章；缺的先补纲，不许「先写再说」。

## 过的门
- `novel-outline-ratio`：大纲与正文的配比门（宿主实现）。
- `novel-acts-structure`：分卷结构门（宿主实现）。
- `novel-outline-fields`：章纲字段合法门（宿主实现）。
- `novel-hook-rotation`：宿主侧钩子轮换门。
- `sm-hook-rotation`：独立包侧同义门，相邻章同型直接判红。
- `sm-outline-coverage`：大纲章数少于正文章数即判红。

## 判不了的时候
- 平台与频道未定 → 分卷长度与时序不判，只判字段完整与钩子轮换。
- 一章要写两件事、拆不开 → 允许，但要在 `summary` 里写清主次，否则正文会散。
- 卷末反转还没想清 → 先留空并在 `notes` 里写「未定」，别填一个假的。

## 常见错（每条一句话，能照做）
- 章纲写成事件流水：每章补一句「结果变了什么」。
- 钩子全是悬念型：换成五型轮换。
- 三组 id 随手编：只写已存在的 id，交叉引用会判红。
- 正文超出大纲：先补纲再继续，否则 `sm-outline-coverage` 必红。
- 卷末没有翻盘：每卷写清「卷末翻一次什么」。
