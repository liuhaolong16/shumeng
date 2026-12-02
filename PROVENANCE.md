# 来源与吸收台账（PROVENANCE）

> **版本 0.6.3　｜　更新日期 2026-12-02**
> 与绘卷 `huijuan` 同源（其台账 `huijuan/PROVENANCE.md` 属**开源仓外部文件，不在本包**）：逐条登记「许可状态 / 是否复制原文 / 是否随包」，缺一列视为未登记。
> **路径说明**：本文件随上架包分发。凡标注「开源仓」/「不在本包」的路径只存在于 GitHub 仓库；未标注的路径在包内均可直接打开。
> 完整的方法论落点、改造与弃用理由见 `references/source-map.md`；第三方署名见 `NOTICE.md`。

**结论：上架包（zip / 商店）里没有任何第三方原文、第三方代码、字体、模型权重或位图素材。**
开源仓里唯一的第三方**逐字节副本**是 MIT 授权的 `vendor/novel-engine/`，它只作出典留存，**不进上架包、不是运行时依赖**。

| 编号 | 来源 | 用在哪 | 许可状态 | 复制原文 | 是否随上架包 |
|---|---|---|---|---|---|
| S01 | novel-engine v3.0.4（`vendor/novel-engine/`） | 15 维命中率、四窗口开篇卡、六台账、11 项诊断、包装口径的设计依据 | **MIT** | **是**（逐字节副本，仅出典参考） | **否**（上架包不含 `vendor/`） |
| S02 | tomato-viral-novel 参考集（赛道卡 / 钩型 / 读者心理） | `data/tracks.json`、钩型轮换、知识层若干篇 | **未声明** | 否（只取方法结论，句子与代码均自写） | 否 |
| S03 | 平台创作参数与公开方法论资料 | `data/platform-profiles.json` 的 `packClaim`（只作提示，不参与判红） | 公开资料 | 否 | 否 |
| S04 | 公有领域文风样本 4 篇 | `data/` 下以 04–07 开头的 4 个 `.md` | 公有领域 | 是（原文，公有领域允许） | **是**（逐篇出处见开源仓 `data/style-corpus/NOTICE.md`，**不在本包**） |
| S05 | 仍在版权期内的网文节选 55 条 | `data/style-corpus.json` 的**元数据索引** | 各自版权归原作者 | **否**（只有元数据，**不含正文**） | 否（正文不在仓库里） |
| S06 | 本仓自写的 `references/` `knowledge/` `modules/` `chains/` | 全部方法论文档与判据 | 本仓 MIT | 不适用 | 是 |

## 处置规则（可对外承诺）

1. **许可未声明的来源（S02）只保留方法层面的结论**，且已用自己的话重写；不复制代码、不复制文档句子。
2. **唯一逐字节副本（S01）是 MIT**，仅留在开源仓供核对；`core/` 不 import 它，`.py` 不进包、不执行；上架包由构建器明确排除 `vendor/`。
3. **判据数字**（阈值、权重、门数）全部由本项目自己定义，可在 `data/*.json` 与 `core/gates.mjs` 逐值追溯，带 `asOf` / `reviewAfter`。
4. 新增来源必须在 `references/source-map.md` 登记「出处 / 落点 / 许可 / 是否复制原文」，缺列即视为未登记，不允许进门。
5. 商用尽调可索取本表的书面版（开源仓 `docs/store/02-provenance.md`，**不在本包**且公开可读）；逐文件哈希清单见开源仓 `dist/BUILD-MANIFEST.json`（**不在本包**），由发布方随商品页提供书面版。
6. 本表是**事实登记与处置说明，不是法律意见**；涉及第三方权利的独立判断由使用方自行完成。

## 复核（法务可自行执行）

在上架包根目录（Node ≥ 20.11）：

```bash
node scripts/shumeng.mjs doctor      # ok:true / version 0.3.3 / corpus 4 篇 / 无私有语料
node scripts/selfcheck.mjs           # ok:true / 包结构与引用可达
```

| 台账声明 | 复核方式 |
|---|---|
| 无第三方原文 / 代码 / 位图 | 包内文件清单 + `NOTICE.md`；`references/INDEX.md` 列出全部方法论文档 |
| 4 篇公有领域原文、55 条仅元数据 | `data/style-corpus.json` 的 `total=59`；`data/` 下仅 4 个以 04–07 开头的 `.md` |
| 10 道判据 / 15 维命中率 | `core/gates.mjs` 的 `SHUMENG_GATES`（10 条）、`data/hitrate.json` 的 `dims`（15 项） |
| 源仓与上架包一致 | 开源仓执行 `node tools/build-store-package.mjs --check`（**脚本不在本包**） |

## 不入库 / 不随包的东西

- 字体文件、模型权重、LoRA、参考图、位图：一律不进仓库，也不随包。
- 第三方 SKILL.md 原文：不镜像；`references/` 全部为本项目自写。
- 平台账号、接口凭证、Cookie、Token、密钥：不收集、不存储、不随包。
- 未授权网文节选**正文**：只有元数据索引，正文不在仓库与发布物里。
