# 参与贡献

## 先跑起来

```bash
node bin/shumeng.mjs doctor
npm test
```

## 三条纪律

1. **一个数只能有一个出处**。阈值写进 `data/*.json`，代码读它，文档回指它。任何地方第二次写出同一个数字，就是 bug。
2. **新判据必须能红**。在 `test/` 里配一条「故意做错」的负控；负控不红，说明判据没接上。
3. **判不了就显形**。返回 `skipped` 或 `manual`，不要用「看起来没问题」填空。

## 提 PR 前

- `npm test` 全绿；
- 改了 `data/` 就跑一次 `npm run doctor`，确认 `reviewAfter` 没过期；
- 改了 `SKILL.md` / `manifest.yaml` 的元数据，两边必须同步，并升版本号；
- 新增外部方法论，补 `references/source-map.md` 一行（出处 / 落点 / 采用或弃用及理由）；
- 新增第三方文件，补 `NOTICE.md` 与 `vendor/*/ATTRIBUTION.md`；
- 跑 `npm run release:check`，确认上架包仍然可构建、可校验。

## 发布流程（维护者）

```bash
# 1) 全量门禁：单测 + 文体门 + 确定性 + tarball + 上架包校验
npm test && npm run lint && npm run doctor
npm run build:store
npm run release:check

# 2) 改内容就升版本：package.json / SKILL.md / SKILL.en.md / manifest.yaml / CORE_VERSION / 构建产物六处同步
# 3) CHANGELOG.md 记本次变更（含「修复 / 新增 / 变更」三段）
# 4) git tag v0.3.2 && git push origin main --tags
# 5) 从 dist/ 取 zip，按 PUBLISHING.md 上传开放平台
```

**不要**手工编辑 `dist/` 下任何文件：它是 `tools/build-store-package.mjs` 的生成物，
下次构建会整体重建。要改就改开源仓源文件，再重新构建。

## 上架包的硬约束

- zip 内只允许**两级目录**（`shumeng/<file>` 或 `shumeng/<dir>/<file>`），三级目录会被平台解析拒绝；
- `SKILL.md` 的必填字段一个都不能少，中英文案成对；
- 包内不得出现真实 Token、密钥、本机绝对路径、未授权语料正文；
- `scripts/` 下的 CLI 必须能在干净目录里跑通 `doctor`。

以上全部由 `tools/validate-store-package.mjs` 自动检查，CI 会阻断不合格的提交。
