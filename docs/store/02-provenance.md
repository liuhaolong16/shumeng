# 第三方与来源清单（销售物料 · 交法务版）

> 与绘卷 `docs/store/02-provenance.md` 同源。顶层台账见 `PROVENANCE.md`，逐条方法论落点见 `references/source-map.md`。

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

## 处理规则（可对外承诺）

1. **未声明许可的来源（S02）只取方法结论，句子与代码都不复制**；`references/` 全部自写。
2. **S01 虽为 MIT，仍不进上架包**：`core/` 不 import、`vendor/` 被构建器排除、`.py` 不打包、不执行；它只留在开源仓供逐条核对。
3. 所有阈值与权重均由本项目自己定义，可在 `data/*.json`、`core/gates.mjs` 逐值追溯，带 `asOf` / `reviewAfter`。
4. 字体只做名称探测、不内嵌；模型权重与大文件不提供、不转售。
5. 上架包内文件清单可用 `dist/BUILD-MANIFEST.json` 逐文件 sha256 复核（`node tools/build-store-package.mjs --check` 守源仓漂移）。
6. 不收集、不存储、不随包分发任何平台账号、Token、Cookie 或密钥。

## 出货形态

| 形态 | 含什么 | 不含什么 |
|---|---|---|
| 技能包（zip / 商店，¥9 买断） | `SKILL.md`、`references/`、`scripts/`、`templates/`、`core/`、`data/`、`bin/`、`LICENSE`、`NOTICE.md`、`PROVENANCE.md`、`COMMERCIAL.md` | `vendor/`、`test/`、`tools/`、`.github/`、`examples/`、位图、第三方原文、第三方代码 |
| 开源仓（GitHub / npm，免费） | 上述全部 + 源码、测试、CI、`vendor/` 出典副本 | 未授权语料正文、任何凭证 |
| 书面尽调材料（随商店版提供） | 本清单 + 逐文件哈希清单 + 署名总表 | 额外代码（与开源版同内容） |
