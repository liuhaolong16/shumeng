# 变更记录

## 0.1.0 · 2026-11-27

首个可运行版本（骨架 + 迁移）。

### 新增
- 独立包骨架：`package.json` / `LICENSE` / `README` / `manifest.yaml` / `SKILL.md`。
- `core/`：阶段机、hooks、hook-library、platforms、detail-rules、ai-index、prose-qc（含 style-rules / style-corpus）、beats、prose-meter。
- `data/`：文风档案与样本（从宿主迁入，随包走）。
- `adapters/`：`fs` 适配器（独立模式）。

### 变更
- 宿主 `lib/` 下 11 个模块改为 `export *` re-export，实现唯一在本书梦。
- `style-corpus` 的数据目录改为「包内 `data/`」，可用 `SHUMENG_DATA_DIR` 覆盖。

### 已知限制
- `plugin-only` 档能力（调用模型写正文、写回面板）需要宿主注入适配器，独立模式报 `blocked`。
- 文风样本版权未逐篇核验；公开发布前需按 `data/style-corpus/NOTICE.md` 处理。
