# 版本升级说明

> 只写**用户能感知的变化**。判据增删、CLI 变化、数据表变动必须写；内部重构不写。

## 0.2.0（2026-11-29）

### 新增

- **`measure` 命令**：技能体检量表，输出确定性 JSON（体积/行数/负向密度/案例占比/可发布面）。同一输入跑两次逐字节一致。
- **`lint` 命令**：文体门 A/B/C 分级（行数 >500 红、description 缺失或 >900 红、负向命令 >4/千字 红、案例占比 >20% 黄；教科书词只显形）。C 级 `exit 1`，可直接进 CI。
- **`trace` / `review` / `entities`**（0.2.0 之前的 0.1.x 已有 core，本版补齐 CLI 与 selftest）：AI 痕迹四层定位、红蓝对抗审稿、实体对账。
- **知识层 +2 篇**：`21-故事结构四型与八条线`、`22-长篇上下文架构`（evidence C，自撰结构清单，未实读第三方原文）。
- **档位显形**：`doctor` 输出 `tier`（free/store），只读环境变量与包内 `LICENSE-STORE`，**不联网、不硬锁**。
- **发布面**：`repository`/`homepage`/`bugs`/`author`；独立 CI（三平台 × Node 20.11/22）；`SECURITY.md`；兼容矩阵 `references/compatibility.md`。

### 变更（**会影响的**）

- **语料分层**：`data/style-corpus/` 原先整体随包，现改为**只随包 4 篇公有领域样本**；其余 58 篇留开发仓。若你依赖那批样本做对比，会看到 `listSamples()` 里对应条目 `available:false`。
- **`sm-prereq-order` 判据**：mtime 相差 <2 秒时不再判"正文早于大纲"，改判 `skipped`（批量检出会导致同批次时间）。这是**减少假红**，不是放宽标准。
- **`db.isStale`**：加 1 秒容差（同批次写入不再被判为过期）。
- **`npm-tarball` 自检项数**：13 → 21（新增「书梦能力面」一节），自检项数不再写死。

### 修复

- `vendor.test.mjs` 不再 import 包外模块（原先引用插件仓 `lib/vendored-scope.mjs`，出仓即崩）。
- `listSamples()` 增加 `available` 字段；缺文件时显形 `false`，`readSampleText()` 返回 `ok:false`（不再返回空串当成功）。

## 0.1.x（基线）

11 个纯算法模块 + 8 张数据表 + 21 篇知识 + 14 命令 + 10 道判据门；从 AIGC 插件迁出并保留 `export *` 兼容层。
