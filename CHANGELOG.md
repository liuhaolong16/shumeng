# 变更记录

## 0.3.0 · 2026-11-29

**工业化 / 可上架改造版**。对外三件事：开源仓可用、上架包合规、商业化文案不虚假。

### 修复（阻断级）
- `.github/workflows/shumeng.yml` 仍指向插件仓遗留路径 `skills/shumeng/**`：独立仓 push 不触发、触发即失败。改为全仓触发，并新增「上架包字段级校验」作业。
- `SKILL.md` frontmatter 补齐开放平台必填 `description_zh` / `description_en` / `author`，新增 `examples_zh` / `examples_en` / `allowed-tools` / `user-invocable`。
- 版本号三处打架（`package.json` 0.2.0、`SKILL.md` / `manifest.yaml` / `CORE_VERSION` 0.1.0）→ 统一 0.3.0，并把 `manifest.yaml` 降级为派生镜像，由校验脚本逐字段对拍。
- `package.json` 引用不存在的 `SKILL.en.md` → 补齐英文技能文件；补齐 `NOTICE.md`。
- `README.md` 的 `git clone <repo>` 占位符、插件仓视角路径 `skills/shumeng/core/`、指向不存在的 `data/style-corpus/NOTICE.md` → 全部修正并补该文件。

### 新增
- `tools/build-store-package.mjs`：从开源仓确定性生成开放平台技能包与 zip；消除所有三级目录、生成 `references/` 平铺索引、`scripts/` 入口与 `templates/` 骨架、输出哈希清单。
- `tools/validate-store-package.mjs`：字段级校验（必填项、版本一致性、目录深度 ≤2、引用可达、无密钥/绝对路径、CLI 冒烟、zip 结构），FAIL 即 exit 1，可直接进 CI。
- `PUBLISHING.md`：开发者认证 → 收入变现 → 上传 → 定价 → 审核的完整上架路径与自查清单。
- `NOTICE.md`、`data/style-corpus/NOTICE.md`、`SKILL.en.md`。

### 变更（合规口径）
- `listing.md` / `license-commercial.md` 删除「商店档含批量 / 团队 / 深度诊断 / 官方模板」这类**代码里不存在**的增量能力描述；命令名对齐真实 CLI（`hitrate` / `opening` / `check` / `trace` / `review` / `entities` / `diagnose` / `db` / `knowledge` / `measure` / `lint`）。
- 免费档与商店档的差异改为**分发形态**（源码自取 vs 云端运行/加密/免安装/更新支持），判据能力不阉割。
- `references/monetization.md`（**随上架包分发**）仍残留「批量/团队/深度诊断/官方模板」不实宣称与 29~59 元旧定价 → 全篇按真实口径重写，定价统一 ¥9。这是工业级改造时漏网的合规风险，本版补齐。

### 新增（商业结构 · 与绘卷同源）
- 补齐 `COMMERCIAL.md`、`PROVENANCE.md` 与 `docs/store/` 四件套（`01-listing.md` / `02-provenance.md` / `03-license-commercial.md` / `04-release-notes.md`），逐节对齐绘卷 `huijuan`；核心原则一致：**MIT 已含商用，付费买的不是功能分层**。
- `COMMERCIAL.md` / `PROVENANCE.md` 随上架包分发；`docs/store/` 为销售物料，不进 zip。
- 定价由用户裁定为 **¥9 一次性买断**：`data/license-tiers.json` 新增结构化 `pricing`（`mode: one-time` / `amount: 9` / `CNY`），`listing.md` / `license-commercial.md` / `PUBLISHING.md` / `README.md` / `docs/store/01-listing.md` 全量同步；删除旧价位建议与订阅话术。
- `test/commercial-structure.test.mjs`：守六件套齐全、章节锚点、¥9 唯一口径、无未实现能力宣称（151 项测试）。
- 构建器 `sourceInputs` 纳入新物料；`package.json.files` 与包内 README 同步。

## 0.2.0 · 2026-11-29

独立仓首发：技能 + CLI + 判据 + 知识层 + 4 篇公有领域语料；新增 CI、20 组测试、第三方出典与商用声明。

## 0.1.0 · 2026-11-27

首个可运行版本（骨架 + 迁移）。

### 新增
- 独立包骨架：`package.json` / `LICENSE` / `README` / `manifest.yaml` / `SKILL.md`。
- `core/`：阶段机、hooks、hook-library、platforms、detail-rules、ai-index、prose-qc（含 style-rules / style-corpus）、beats、prose-meter。
- `data/`：文风档案与样本（从宿主迁入，随包走）。
- `adapters/`：fs 适配器（独立模式）。

### 变更
- 宿主 `lib/` 下 11 个模块改为 `export *` re-export，实现唯一在本书梦。
- `style-corpus` 的数据目录改为「包内 `data/`」，可用 `SHUMENG_DATA_DIR` 覆盖。

### 已知限制
- `plugin-only` 档能力（调用模型写正文、写回面板）需要宿主注入适配器，独立模式报 `blocked`。
- 文风样本版权未逐篇核验；公开发布前需按 `data/style-corpus/NOTICE.md` 处理。
