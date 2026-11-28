# 出典（novel-engine）

本目录是第三方技能 **novel-engine v3.0.4** 的**逐字节副本**，由绘梦（`skills/huimeng`）迁入书梦，书梦自此为该副本在本仓的唯一持有方。

| 项 | 值 |
|---|---|
| 上游 | `workbuddy:marketplace/novel-engine`（SkillHub 市场，`skillId: skill_2102999605199261696`） |
| 版本 | 3.0.4（`manifest.yaml` / `_skillhub_meta.json`） |
| 许可 | **MIT**（依据：绘梦 catalog `provenance.license` 字段；上游包内未附 LICENSE 文本，见下） |
| 迁入时间 | 2026-11-27 |
| 原位置 | `skills/huimeng/references/libtv-skills/novel-engine/` |
| 搬迁方式 | 逐字节复制，SHA-256 与源逐文件一致（54 文件 / 361 KB） |

## 许可处理说明（重要）

上游包内**没有** `LICENSE` / `NOTICE` 文件；MIT 结论来自绘梦 catalog 的 `provenance.license` 与 `upstream` 记录。
为使「可分发」站得住，本目录补了 `LICENSE.novel-engine`（MIT 标准文本）并在此写明**补录依据**。

> 若日后拿到上游原始 LICENSE 文件，以原始文件为准替换 `LICENSE.novel-engine`，并在此记录来源。

**若不希望随包分发**：从 `package.json` 的 `files` 里去掉 `vendor/**` 一行即可降级为「仅仓库内参考」，不影响任何代码与判据。

## 收录边界

- **收**：`SKILL.md`、`README.md`、`manifest.yaml`、`references/**`（43 篇 md）、`scripts/**`（9 个 .py）、`_skillhub_meta.json`。
- **不收**：上游位图（本副本本身不含）、任何运行时依赖安装。9 个 `.py` **只留在仓库**，不进 npm 包（本仓零 Python 依赖口径）。
- **不改原文**：副本逐字节保真，包括 `README.md` 里上游自带的安装示例路径与 `_skillhub_meta.json` 里的 `iconLocalPath`。改它们会让「逐字节可溯源」失效；这些路径由 `lib/vendored-scope.mjs` 统一排除出「本机绝对路径」类检查。

## 书梦与它的关系

书梦**不是**它的包装器：书梦的判据、数据表与知识层是独立蒸馏的（见 `references/source-map.md`「采用 / 改造 / 弃用」三张表）。
本目录的作用是**出典可查**——每一条「来自 novel-engine `references/27-hit-rate-model.md`」都能在这里翻到原文。
