# 第三方声明（NOTICE）

> **版本 0.3.2　｜　更新日期 2026-11-30**
> **路径说明**：本文件随源码与上架包分发。凡标注「开源仓」/「不在本包」的路径只存在于 GitHub 仓库；未标注的路径在包内均可直接打开。
> 用途：履行 MIT 及上游许可的署名义务。

| 内容 | 位置 | 许可 | 说明 |
|---|---|---|---|
| novel-engine v3.0.4 | `vendor/novel-engine/` | MIT | 逐字节副本，仅作**出典参考**，非运行时依赖；`core/` 不 import、`.py` 不进包、不执行。完整说明见开源仓 `vendor/novel-engine/ATTRIBUTION.md`（**不在本包**）与 `LICENSE.novel-engine`（**开源仓，不在本包**）。 |
| 公有领域文风样本 4 篇 | `data/` 下以 04–07 开头的 4 个 `.md` | 公有领域 | 逐篇出处见开源仓 `data/style-corpus/NOTICE.md`（**不在本包**）。 |
| 方法论引用 | `knowledge/` `modules/` | 各自许可 | 每条外部方法论的出处、落点、采用/改造/弃用及理由记在 `references/source-map.md`。 |

## 不包含什么

- 未授权网文节选正文（仅有索引元数据，且不含正文；逐条说明见开源仓 `data/style-corpus/NOTICE.md`，**不在本包**）。
- 任何平台账号、接口凭证、Cookie、Token。
- 第三方付费技能的网关、示范正文或密钥。

## 包内可自行核验

```bash
node scripts/shumeng.mjs doctor      # corpus 应为 4 篇公有领域 / 0 篇私有语料
node scripts/selfcheck.mjs           # 包结构与引用可达
```

## 用户产出物

用书梦写出的小说，版权归作者本人；本仓的 MIT 许可**不延伸到**用户自己的作品。

## 联系

许可或署名问题请开 issue 或按 `SECURITY.md` 的渠道联系维护者。
