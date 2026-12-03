# 第三方与来源清单（销售物料 · 交法务版）

> **版本 0.6.5　｜　定价 ¥6 一次性买断　｜　更新日期 2026-12-03**
> 与绘卷 `docs/store/02-provenance.md` 同源。顶层台账见 `PROVENANCE.md`，逐条方法论落点见 `references/source-map.md`。
> 本清单是**事实登记与处置说明，不构成法律意见**；涉及第三方权利的独立判断由使用方自行完成。

**结论：书梦上架包（zip / 商店）随包分发的文件里，没有任何第三方原文、第三方代码、字体、模型权重或位图素材。**
下表是「思想来源」与「出典留存」，**不是复制来源**；唯一逐字节副本 S01 为 MIT 授权且**不随上架包分发**。

| 编号 | 来源与类型 | 用途 | 许可状态 | 复制原文 | 是否随包 |
|---|---|---|---|---|---|
| S01 | novel-engine v3.0.4（GitHub，**MIT**） | 命中率 / 开篇卡 / 六台账 / 诊断 / 包装的设计依据 | **MIT** | **是**（逐字节副本，仅出典） | **否** |
| S02 | tomato-viral-novel 参考集 | 赛道卡、钩型轮换、读者心理口径 | **未声明** | 否 | 否 |
| S03 | 平台创作参数与公开方法论资料 | `packClaim` 参照值（不参与判红） | 公开资料 | 否 | 否 |
| S04 | 4 篇公有领域作品 | 文风度量样本 | 公有领域 | 是（公有领域允许） | **是** |
| S05 | 仍在版权期内的网文节选 55 条 | 仅元数据索引（**无正文**） | 原作者所有 | 否 | 否 |
| S06 | 本仓自写的 `references/` `knowledge/` `modules/` | 全部方法论文档 | 本仓 MIT | 不适用 | 是 |

**数字真源（可逐项复核，不靠手写）**：`core/gates.mjs` 的 `SHUMENG_GATES` = 10 条；`data/hitrate.json` 的 `dims` = 15 项；`knowledge/` = 23 篇、`modules/` = 14 篇；`data/style-corpus.json` 的 `total` = 59，其中公有领域原文 4 篇（`data/04-*` … `data/07-*`）、版权期内仅元数据 55 条。数字由 `test/commercial-facts.test.mjs` 与代码对拍，改动即红。

## 适用范围与不适用范围

- **覆盖**：上架包内随包文件的来源、许可状态、是否含第三方原文/代码/素材，以及可执行的复核方式。
- **不覆盖**：用户用书梦写出的小说（版权归用户）、平台审核结论、商业结果、第三方素材在具体使用场景下的权利判断。
- **不构成**：法律意见、侵权担保、对 S02 等「许可未声明」来源的权利背书。S02 只取方法结论、不复制句子与代码；若法务认为仍需独立授权，应自行取得，本清单不代为承诺。

## 处理规则（可对外承诺）

1. **未声明许可的来源（S02）只取方法结论，句子与代码都不复制**；`references/` 全部自写。
2. **S01 虽为 MIT，仍不进上架包**：`core/` 不 import、`vendor/` 被构建器排除、`.py` 不打包、不执行；它只留在开源仓供逐条核对。
3. 所有阈值与权重均由本项目自己定义，可在 `data/*.json`、`core/gates.mjs` 逐值追溯，带 `asOf` / `reviewAfter`。
4. 字体只做名称探测、不内嵌；模型权重与大文件不提供、不转售。
5. 逐文件 sha256 清单为开源仓 `dist/BUILD-MANIFEST.json`（**不在上架包内**），由发布方随商品页以书面版提供；`node tools/build-store-package.mjs --check` 守源仓漂移。上架包内不含 `tools/`、`test/`、`dist/`。
6. 不收集、不存储、不随包分发任何平台账号、Token、Cookie 或密钥。

## 复核方式（交法务可直接复跑）

**在上架包根目录**（Node ≥ 20.11，无需源码）：

```bash
node scripts/shumeng.mjs doctor      # ok:true / version 0.3.3 / corpus 4 篇 / 0 篇私有语料
node scripts/selfcheck.mjs           # ok:true / 目录深度、引用可达、无密钥
node scripts/shumeng.mjs help        # 命令表
```

**在开源仓**（可复核构建与哈希）：

```bash
npm test                                     # 含商业数字对拍与包内引用门
npm run release:check                        # 字段级门禁，FAIL 即阻断发版
node tools/build-store-package.mjs --check   # dist 与源仓无漂移
```

`dist/BUILD-MANIFEST.json` 逐文件给出 `path` / `sha256` / `bytes`；`dist/VALIDATION-REPORT.json` 给出每项校验的 pass / warn / fail。二者都是**发布产物，不在上架包内**，由发布方随商品页或售后提供书面版。

## 出货形态

| 形态 | 含什么 | 不含什么 |
|---|---|---|
| 技能包（zip / 商店，¥6 买断） | `SKILL.md`、`references/`、`scripts/`、`templates/`、`core/`、`data/`、`bin/`、`examples/`（随包样例，平铺）、`LICENSE`、`NOTICE.md`、`PROVENANCE.md`、`COMMERCIAL.md` | `vendor/`、`test/`、`tools/`、`.github/`、`examples/` 深层原始语料、位图、第三方原文、第三方代码 |
| 开源仓（GitHub / npm，免费） | 上述全部 + 源码、测试、CI、`vendor/` 出典副本 | 未授权语料正文、任何凭证 |
| 书面尽调材料（**交付方式如实写**） | 本清单的书面版 + 逐文件哈希清单 + 署名总表 | 额外代码（与开源版同内容） |

> 第三行不是「包内文件」：`docs/store/` 与 `dist/` 均不进上架包。交付路径为：① 开源仓公开可读，任何人不购买也可核对；② 发布方在商品详情页或售后附件提供书面版。**本清单不承诺包内附带这些文件**，也不承诺额外的支持时限或赔付条款。
