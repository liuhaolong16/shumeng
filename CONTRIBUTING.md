# 参与贡献

## 先跑起来

```bash
node bin/shumeng.mjs doctor
node --test test/
```

## 三条纪律

1. **一个数只能有一个出处**。阈值写进 `data/*.json`，代码读它，文档回指它。任何地方第二次写出同一个数字，就是 bug。
2. **新判据必须能红**。在 `test/` 里配一条「故意做错」的负控；负控不红，说明判据没接上。
3. **判不了就显形**。返回 `skipped` 或 `manual`，不要用「看起来没问题」填空。

## 提 PR 前

- `node --test test/` 全绿；
- 改了 `data/` 就跑一次 `doctor`，确认 `reviewAfter` 没过期；
- 新增外部方法论，补 `references/source-map.md` 一行（出处 / 落点 / 采用或弃用及理由）。
