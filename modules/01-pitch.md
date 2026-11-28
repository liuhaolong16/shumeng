# 立项（pitch）

## 这一步只回答一个问题
这个题材现在值不值得写。不是「好不好看」，是按可核对的维度算，分数够不够开写。

## 产物（写到哪、长什么样）
`<书>/hitrate.json`：一张卡，按 `data/hitrate.json` 的 `dims` 逐维填整数分 + 一句扣分理由，另带 `notes`（人写的判断依据）。
维度 id、权重、否决项（`vetoDims`）、上限项（`ceilingDims`）都以 `data/hitrate.json` 为准，卡里不另定一套。
CLI 只读这张卡算分，不替你写卡。

## 怎么做（3–6 步，可执行）
1. 读 `data/hitrate.json`：哪些维 `check` 是 auto（可机算）、哪些是 human（必须人判）、`vetoDims`、`ceilingDims`、`notApplicable`。
2. 逐维打分，human 维必须写理由；满分维别超过 `selfDeception.fullScoreCountMax`，超了按规定扣分。
3. 落卡到 `<书>/hitrate.json`。
4. 复算：`node bin/shumeng.mjs hitrate --root <书目录>`；已有卡文件也可用 `--file` 指过去。
5. 看 `status`、`weakest`、`caps`：不合格就按 `weakest` 的 `action` 改一项再复算，别改阈值。
6. 大纲已存在时会连带算 `momentum`（势能三项），一并看。

## 过的门
- `sm-hitrate`：独立包的立项门。缺卡、卡没打完、否决项为 0、总分低于门槛都判红；门槛取 `data/hitrate.json` 的 `thresholds`。
- `novel-hitrate-pass`：宿主侧同语义门。
- `sm-data-fresh`：数据表过了 `reviewAfter` 只 warn 并标「未核验」。

## 判不了的时候
- 题材落在 `notApplicable`（文学 / 实验 / 纯文学 / 同人）→ 门返回 `skipped`，不是通过。
- 平台未定 → 与平台相关的维只给通用档，并在卡里写「平台未定」。
- 趋势数据过期 → 不拿过期数字判红，按未核验处理。

## 常见错（每条一句话，能照做）
- 用「我觉得好看」当核心设定分：改成一句话写清它新在哪。
- 把字数多当爽点密度：数节点，不数字数。
- 每维都给满分：先挑最弱三维重打，否则自欺规则会扣。
- 卡里自定权重：权重只认 `data/hitrate.json`。
- 分数低就去改阈值：改题材或改理由。
- 没算完就开写：没打完的卡等于没算，门会判红。
