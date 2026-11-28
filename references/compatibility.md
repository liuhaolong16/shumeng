# 兼容性矩阵

> 这张表是**承诺**：表内组合必须能跑；表外组合不保证，也不假装支持。

## 运行时

| 项 | 支持 | 说明 |
|---|---|---|
| Node.js | **20.11+ / 22.x / 24.x** | 只用标准库；`core/db.mjs` 用 `node:sqlite`（22+ 才有，20 上自动降级为「只写 JSON」并报 `sqlite: unavailable`，不影响判据） |
| 运行时依赖 | **0** | 不需要 `npm install`；`dependencies` 永远为空 |
| 平台 | Windows / macOS / Linux | CI 三平台都跑 |
| 网络 | **不需要** | 断网全功能可用；无遥测、无授权校验、不检查更新 |
| Python / ffmpeg | **不需要** | `vendor/` 里的 `.py` 只作原文参考，不进包、不执行 |

## 与 AIGC 插件的对应关系

| 插件版本 | 内嵌书梦 | 说明 |
|---|---|---|
| ≥ 0.2.2 | 0.1.x | 插件通过 `lib/novel-core.mjs` re-export 书梦 core；**实现唯一在书梦** |
| 独立使用 | 0.1.x | 不装插件也能跑 CLI 与库（`standalone` 档） |

依赖方向是单向的：**插件依赖书梦，书梦不依赖插件**。插件侧同名模块只是 re-export，书梦内部不 import 插件任何路径（由 `test/cross-line.test.mjs` 守着）。

## 能力分级

| 档 | 需要什么 | 覆盖 |
|---|---|---|
| `standalone` | 只要 Node | CLI 全部命令、判据、数据表、知识层、体检量表 |
| `plugin-only` | 装 AIGC 插件并注入书目录 | 面板、跨书索引增量、与绘梦的联动（改编评估、分镜上游） |

缺插件时 `doctor` 报 `pluginLinked: false`，`standalone` 能力照常——**不会因为缺插件而假成功或假装缺能力**。

## 语义化版本约定（0.x 阶段）

- `0.MINOR.PATCH`：PATCH 只改判据文案与修 bug；MINOR 可新增判据/命令，**不删**已有判据 id；
- 判据 id 为**公共接口**：改名等于破坏兼容，需在 CHANGELOG 标 `BREAKING` 并保留旧 id 一整个 MINOR。

## 已知不支持

| 场景 | 现状 |
|---|---|
| 纯 JS 运行时（Deno / Bun） | 未测；只用标准库，理论上可跑，但没证据 → 不承诺 |
| Node 18 及以下 | 不支持（`node --test` 的 glob 与 `node:sqlite` 都要 20+） |
| 浏览器 | 不支持（`core/` 依赖 `node:fs`） |
