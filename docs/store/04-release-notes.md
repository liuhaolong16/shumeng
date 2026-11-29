# 版本升级说明（销售物料 · 0.3.0）

> 与绘卷 `docs/store/04-release-notes.md` 同源同构。技术侧完整变更见 `CHANGELOG.md`。

## 0.3.0（2026-11-29）· 首个可售卖形态

这是书梦第一个**可售卖形态**：中文长篇网文的立项、开篇、连载、诊断四段链路全可跑，
10 道判据、15 维命中率、知识层 23 篇、阶段手册 14 篇、151 项测试全部到位。
商店版 **¥9 一次性买断**；开源版 MIT 免费，两者判据能力完全一致。

### 能力（对外可见）

- `doctor` 报 `standalone` 并列出缺失依赖；缺东西不阻断、显形为 `skipped` 或 `blocked`。
- `check` 输出四态 `pass` / `fail` / `warn` / `skipped`；`skipped` 永远不计为通过。
- `diagnose` 只出**建议**，不替人判「切书」；关键指标少于 3 项时明确写「判不了」。
- 零网络、零运行时依赖，Node ≥ 20.11 直接跑；断网全功能可用。
- 上架包严格两级目录，独立解压后 `doctor` / `selfcheck` 可跑通。

### 相对开发期的变化（对外可见的）

| 项 | 变化 | 影响 |
|---|---|---|
| 包结构 | 开源仓含三级目录 → 上架包**严格两级**（`SKILL.md` + `references/` `scripts/` `templates/`） | 平台可解析，不会被拒 |
| 版本 | 0.1.0 / 0.2.0 三处打架 → 统一 **0.3.0**，六处由校验器对拍 | 装的是哪一版可判断 |
| 字段 | frontmatter 缺 `description_zh` / `description_en` / `author` → 补齐八个必填 + 中英示例 | 开放平台解析通过 |
| 文案 | 商店档宣称「批量 / 团队 / 深度诊断 / 官方模板」→ **删除**（代码里不存在） | 不构成虚假宣传 |
| 商业结构 | 散落的 `listing.md` / `license-commercial.md` → 补齐 **`docs/store/` 四件套 + `COMMERCIAL.md` + `PROVENANCE.md`**，与绘卷同源 | 两条产品线可统一维护 |
| 定价 | 早期建议价 → 用户裁定 **¥9 一次性买断** | 付费方式上架后不可改，首次发布即锁定 |
| 出库 | `vendor/` 出典副本、测试、CI、位图不进上架包 | 包更小、无第三方原文、无脏数据 |
| 门禁 | 人工检查 → `npm run release:check --all` 字段级校验，FAIL 即阻断发版 | 发版可复算 |

### 升级注意

- 版本唯一真源是 `package.json`；`SKILL.md` / `manifest.yaml` / `core/index.mjs` 的 `CORE_VERSION` / `BUILD-MANIFEST.json` 由 `release:check` 对拍，改内容必须升版本。
- 旧书目录数据无需迁移：`form.json` / `hitrate.json` / `outline.json` / `story-ledger.json` 的骨架未做破坏性变更。
- 命令名以 `node bin/shumeng.mjs help` 为准；上架包内入口是 `node scripts/shumeng.mjs <命令>`（转发到 `bin/`）。
- 若曾按旧的「免费档 / 商店档功能差异」理解产品：请以 `COMMERCIAL.md` 为准——**判据不分层**，付费买的是交付形态与合规材料。

### 已知限制（如实写）

- `plugin-only` 档能力（调用模型写正文、写回面板）需要宿主注入适配器，独立模式报 `blocked`。
- 文风样本只带 4 篇公有领域作品；其余 55 条只有元数据索引，无正文（版权原因）。
- 命中和分数是**判据产物**，不承诺平台过审、签约或评分；内容门只能由人确认。
- 数值阈值带 `asOf` / `reviewAfter`，过期标「未核验」而非判死；趋势数据靠人工更新，不联网抓榜单。
- 本地不校验授权合法性、不硬锁：这是离线可用性承诺，不是防盗版措施。
