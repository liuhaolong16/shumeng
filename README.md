# 书梦 · 中文小说全流程引擎

> 动笔前先算，开篇先验收，连载先记账，掉量先定位。

书梦是一套面向中文长篇网文的**可执行方法论**：不是提示词合集，而是把「值不值得写」「开篇行不行」「有没有吃书」「掉的量该修哪里」拆成**可复现的判据**，并配一个零依赖的 CLI。

- **零依赖**：只用 Node 内置模块，`dependencies` 为空。
- **可独立**：复制目录即可运行，不需要任何平台或插件。
- **可联动**：作为 AIGC 插件的内置技能时，通过适配器拿到书目录、面板与文本通道。
- **不造假**：判不了就报 `skipped` / `manual` / `pass:null`，不冒充通过。
- **不联网**：不埋点、不检查更新、不校验授权；断网全功能可用（见 `SECURITY.md`）。

## 安装

```bash
# ① 直接跑（克隆即用）
git clone https://github.com/liuhaolong16/shumeng.git && cd shumeng
node bin/shumeng.mjs doctor

# ② npm
npm i -g shumeng && shumeng doctor

# ③ 作为库
npm i shumeng
```

要求 Node **>= 20.11**。索引数据库优先用 `node:sqlite`（Node 22.5+），不可用时自动降级为 JSON 后端。

## 快速开始

```bash
node bin/shumeng.mjs doctor                          # 自检：能力分级 / 数据新鲜度 / 适配器
node bin/shumeng.mjs hitrate  --root examples/weak   # 立项：15 维命中率 + 势能曲线
node bin/shumeng.mjs opening  --root examples/good   # 开篇：四窗口 + 100 分卡 + 12 类低留存
node bin/shumeng.mjs check    --root examples/good   # 全书：pass / fail / warn / skipped
node bin/shumeng.mjs diagnose --root examples/good   # 运营：11 项数据诊断（只出建议）
node bin/shumeng.mjs db rebuild --root examples      # 索引库：跨书查询
node bin/shumeng.mjs trace    chapters/ch003.md      # 改稿：四层定位
node bin/shumeng.mjs review   --root examples/good   # 红蓝对抗
node bin/shumeng.mjs entities --root examples/good --names 沈砚,阿箩
node bin/shumeng.mjs measure                         # 技能体检量表（确定性 JSON）
node bin/shumeng.mjs lint                           # 文体门：C 级阻断，可直接进 CI
```

完整命令表：`node bin/shumeng.mjs help`。

## 能力矩阵

| 阶段 | 能力 | 依赖档 |
|---|---|---|
| 立项 | 15 维加权命中率、否决/天花板封顶、势能三跃升、赛道三态 | standalone |
| 包装 | 书名式样与长度、简介结构、标签组、封面文案 | standalone |
| 开篇 | 四窗口最低交付、8 模块 100 分、12 类低留存、五句链 | standalone |
| 大纲 | 章纲字段校验、钩子轮换、强度曲线、字数预算 | standalone |
| 正文 | AI 味指数、必删词、句式与段落度量、爽点/微钩子密度 | standalone |
| 台账 | 六账齐备、伏笔逾期、状态漂移 | standalone |
| 运营 | 11 项数据诊断、根因树、修复七步、切书判定 | standalone |
| 生成 | 调用模型写正文、写回面板 | plugin-only |

## 判据为什么可信

1. **可失败**：每条判据都配一个「故意做错」的负控，负控不红就说明判据是空壳。
2. **不猜**：样本不足（短章、缺数据）报 `skipped`，不计入通过率。
3. **有出处**：阈值集中在 `data/`，带 `asOf` / `reviewAfter`；过期会打「未核验」，不拿过期数字判死。
4. **吸收有台账**：每条外部方法论在 `references/source-map.md` 里写明出处、落点、采用/改造/弃用及理由。

## 目录

```
core/        纯算法：阶段机、门引擎、命中率、开篇卡、台账、诊断、索引库
adapters/    fs（独立）/ aigc（插件注入）
data/        数值与表格（阈值、赛道、平台、钩子、契约字段）
modules/     阶段手册（00 路由 … 13 独立使用）
chains/      串好的工作流（新书 / 黄金三章 / 救盘 / 日更 / 改编）
knowledge/   知识层（单轮最多读 3 篇）
agents/      角色卡（planner / writer / critic / reviewer / editor / arbiter）
contracts/   JSON Schema（生成物）
references/  判据索引、症状路由、CLI 表、吸收台账
examples/    三个样例（弱 / 合格 / 长篇节选）
test/        20 组测试，含负控与打包面对拍
tools/       构建、校验、三仓同步、第三方审计
.github/     CI：三系统 × 两 Node 版本 + 上架包字段级校验
```

## 两条分发线

| | 开源仓 / npm（本仓库） | 开放平台技能包 |
|---|---|---|
| 拿到什么 | 完整源码、CLI、测试、CI | 合规 zip：`SKILL.md` + `references/` + `scripts/` + `templates/` |
| 怎么用 | `git clone` / `npm i` / `npx shumeng` | 市场安装，AI 直接调用 |
| 判据能力 | 全部 | 全部，**不阉割** |
| 差异 | 源码自取、可改、可自行部署 | 云端运行、加密防复制、免安装；更新经平台下发，不承诺频率与期限 |

```bash
npm run build:store       # 生成 dist/shumeng/ 与 dist/shumeng-0.6.5.zip
npm run release:check     # 字段级校验（FAIL 即 exit 1）
```

## 商业结构（与绘卷同源）

书梦与同源产品线「绘卷 huijuan」采用**同一套商业结构**：MIT 开源 + 可选付费形态 + `docs/store/` 四件套 + 逐文件哈希。
核心原则一致——**MIT 已含商用，付费买的不是功能分层**，而是交付形态与书面合规材料。

| 绘卷 | 书梦 | 作用 |
|---|---|---|
| `LICENSE` | `LICENSE` | MIT 原文 |
| `NOTICE` | `NOTICE.md` | 版权与第三方署名 |
| `PROVENANCE.md` | `PROVENANCE.md` | 来源台账（随上架包） |
| `COMMERCIAL.md` | `COMMERCIAL.md` | 可选商用授权（随上架包） |
| `docs/store/01-listing.md` | 同名 | 商品详情页 |
| `docs/store/02-provenance.md` | 同名 | 交法务版来源清单 |
| `docs/store/03-license-commercial.md` | 同名 | EULA 草案 |
| `docs/store/04-release-notes.md` | 同名 | 发版说明 |
| `manifest.json` | `dist/BUILD-MANIFEST.json` | 逐文件 sha256 |
| `references/08-licensing.md` | `knowledge/18-商业化与合规.md` + `references/source-map.md` | 技术侧合规红线 |

**定价差异（如实）**：绘卷按「订阅期内推送」表述；书梦按用户裁定为 **¥6 一次性买断**（`data/license-tiers.json` 的 `pricing` 是唯一真源，`npm test` 守一致）。
`docs/store/` 是销售物料，不进技能包 zip；`COMMERCIAL.md` / `PROVENANCE.md` 随包分发。

上架步骤、认证与收款、定价与审核清单见 **[PUBLISHING.md](PUBLISHING.md)**；商品页文案见 [docs/store/01-listing.md](docs/store/01-listing.md)（快速入口 [listing.md](listing.md)）；许可口径见 [COMMERCIAL.md](COMMERCIAL.md) 与 [docs/store/03-license-commercial.md](docs/store/03-license-commercial.md)。

## 工程门禁

`npm test`（全量负控，条数见账本）→ `npm run doctor` → `npm run lint`（C 级阻断）→ `npm run measure`（两次输出逐字节一致）→ `npm pack` 干净目录安装 → `npm run build:store` → `npm run release:check`。
CI 在 Ubuntu / Windows / macOS × Node 20.11 / 22 上跑前四步，再由独立作业跑上架包校验。

## 与 AIGC 插件的关系

书梦**先是一个独立技能，再是插件的内置技能**。插件里同名的 `lib/*.mjs` 只是 `export *`，实现唯一在本书梦的 `core/`；因此独立使用不会缺能力，插件使用不会两处各写一遍而分数漂移。

## 不做什么

- 不生成整本小说直接发表（本引擎是脚手架，署名与发表权归作者）。
- 不做短剧分镜与出片（走绘梦）。
- 不联网抓榜单：趋势数据靠人工更新并标 `asOf`。
- 不替代人工终审：内容门只能由人确认。
- 不承诺平台过审、签约、评分——分数是判据产物，不是平台官方判定。

## 许可

代码与文档 **MIT**（见 `LICENSE`）；第三方署名见 [NOTICE.md](NOTICE.md)，来源台账见 [PROVENANCE.md](PROVENANCE.md)，
可选商用授权与 **¥6 一次性买断** 口径见 [COMMERCIAL.md](COMMERCIAL.md)。
`data/style-corpus/` 只含 4 篇公有领域样本，其余条目仅有元数据、不含正文，详见 [data/style-corpus/NOTICE.md](data/style-corpus/NOTICE.md)。
