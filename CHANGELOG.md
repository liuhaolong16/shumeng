# 变更记录

> **路径说明**：本记录里的 `tools/` `test/` `docs/` `dist/` 及顶层营销文件均指**开源仓**，**不在上架包内**；本文件是开发者变更记录，不供买家按路径找文件。

## 0.3.1 · 2026-11-29

**合规物料与门禁二次完善版**。判据、阈值、CLI 行为与定价（¥9 一次性买断）**均未改**；只改文档、门禁与版本口径。

### 修复（并发编辑留下的版本漂移）
- 一次有意的 0.3.1 升版只做了一半：`SKILL.md` / `package.json` / `manifest.yaml` / `CORE_VERSION` 已升到 0.3.1，`SKILL.en.md` 与全部商品/合规文档仍是 0.3.0 → 六处统一 0.3.1，zip 名同步为 `dist/shumeng-0.3.1.zip`。
- `manifest.yaml` 的 `description` 与 `SKILL.md` 扩写后的 `description` 不一致 → 由校验器逐字段对拍确认已同步。
- 门禁里硬编码的 `版本 0.3.0` 改为**动态读取 `package.json`**，下次升版不再因常量变红。

### 新增（随包合规物料与门禁）
- `COMMERCIAL.md` 重写为形态无关版：只在开源仓存在的路径全部标注「不在本包」；补适用/不适用边界、版本头与「验收」章节（3 条可复跑命令 + 8 项数字对拍表）。
- 删除三处无条款支撑的承诺（「官方问题响应」「约定责任上限与售后边界」「`0.x` 内更新随平台推送」），`license-commercial.md` 与 `docs/store/03` 同步。
- `PROVENANCE.md` / `NOTICE.md` 补路径说明与法务复核命令；`CHANGELOG.md` 加文件级路径说明。
- `docs/store/02-provenance.md`（交法务版）补版本 / 定价、适用范围与不适用范围、复核命令、6 个数字的代码真源脚注，并把「书面尽调材料随商店版提供」改为如实写交付方式。
- `tools/validate-store-package.mjs` 新增 5b「随包根物料引用门」与 5c「商用说明可信度门」，补齐只校验 `SKILL.md` 的盲区。
- `test/commercial-facts.test.mjs`：10 判据 / 15 维 / 23 篇 / 14 篇 / 59 条 / 4 篇 / 55 条 / ¥9 与代码真源双向对拍；并新增运行时档位数据负控（`doctor` 输出不得残留「官方问题响应」「随平台推送更新」）。
- 验收：`npm test` **156/156**、`release:check --all` **67 pass / 0 warn / 0 fail**、独立解压目录 `doctor` / `selfcheck` 全绿。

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
- `test/commercial-structure.test.mjs`：守六件套齐全、章节锚点、¥9 唯一口径、无未实现能力宣称（155 项测试）。
- 构建器 `sourceInputs` 纳入新物料；`package.json.files` 与包内 README 同步。

### 新增（二次完善 · 随包合规物料与门禁）
- `COMMERCIAL.md` 重写为**形态无关版**：只在开源仓存在的路径全部显式标注「不在本包」；CLI 入口对齐包内 `scripts/shumeng.mjs`；补版本、适用 / 不适用边界与「验收」章节（可复跑命令 + 逐项对拍表）。
- 删除三处无条款支撑的承诺（「官方问题响应」「约定责任上限与售后边界」「`0.x` 内更新随平台推送」），改为有界定表述并明确「不另设赔付条款、不承诺响应时限与退款条件」。
- `PROVENANCE.md` / `NOTICE.md` 补路径说明与法务可复跑的复核命令；`CHANGELOG.md` 加文件级路径说明。
- `docs/store/02-provenance.md`（交法务版）补版本 / 定价、适用范围与不适用范围、复核命令、6 个数字的代码真源脚注；把「书面尽调材料随商店版提供」改为**如实写交付方式**——`docs/store/` 与 `dist/` 均不进上架包，只能由商品页或售后提供书面版。
- `tools/validate-store-package.mjs` 新增 5b「随包根物料引用门」（悬空路径未标注即 FAIL）与 5c「商用说明可信度门」（版本 / 验收 / 无空头承诺），补齐上一轮只校验 `SKILL.md` 的盲区。
- `test/commercial-facts.test.mjs`：把 10 判据 / 15 维 / 23 篇 / 14 篇 / 59 条 / 4 篇 / 55 条 / ¥9 与代码真源双向对拍，文档漂移即红。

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
