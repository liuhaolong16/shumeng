# 书梦 · 中文小说全流程引擎

> 动笔前先算，开篇先验收，连载先记账，掉量先定位。

书梦是一套面向中文长篇网文的**可执行方法论**：不是提示词合集，而是把「值不值得写」「开篇行不行」「有没有吃书」「掉的量该修哪里」拆成**可复现的判据**，并配一个零依赖的 CLI。

- **零依赖**：只用 Node 内置模块，`dependencies` 为空。
- **可独立**：复制目录即可运行，不需要任何平台或插件。
- **可联动**：作为 AIGC 插件的内置技能时，通过适配器拿到书目录、面板与文本通道。
- **不造假**：判不了就报 `skipped` / `manual`，不冒充通过。

## 安装

```bash
# ① 直接跑（克隆即用）
git clone <repo> shumeng && cd shumeng && node bin/shumeng.mjs doctor

# ② npm
npm i -g shumeng && shumeng doctor

# ③ 作为库
npm i shumeng
```

要求 Node **>= 20.11**。索引数据库优先用 `node:sqlite`（Node 22.5+），不可用时自动降级为 JSON 后端。

## 快速开始

```bash
# 自检：能力分级、数据新鲜度、适配器
node bin/shumeng.mjs doctor

# 立项：15 维命中率 + 势能曲线（<线不许开写）
node bin/shumeng.mjs hitrate --root examples/weak

# 开篇：四窗口 + 100 分卡 + 12 类低留存
node bin/shumeng.mjs opening --root examples/good

# 全书：跑全部门，输出 pass / fail / warn / skipped
node bin/shumeng.mjs check --root examples/good

# 索引库：跨书查询（哪本逾期伏笔最多、钩子分布）
node bin/shumeng.mjs db rebuild --root examples
node bin/shumeng.mjs db query --root examples --sql "select book_id,count(*) from foreshadows where state<>'paid' group by book_id"

# 改稿：四层定位（先改词层，最省力）+ 红蓝对抗 + 实体对账
node bin/shumeng.mjs trace chapters/ch003.md
node bin/shumeng.mjs review --root examples/good      # 读 review.json：{red:[…],blue:[…]}
node bin/shumeng.mjs entities --root examples/good --names 沈砚,阿箩

# 工程侧：技能体检量表 + 文体门（C 级阻断，可直接进 CI）
node bin/shumeng.mjs measure            # 确定性 JSON：体积/行数/负向密度/案例占比/可发布面
node bin/shumeng.mjs lint               # A/B/C 分级；>500 行、description 缺失等判 C 并 exit 1
```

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
```

## 与 AIGC 插件的关系

书梦**先是一个独立技能，再是插件的内置技能**。插件里同名的 `lib/*.mjs` 只是 `export *`，实现唯一在 `skills/shumeng/core/`；因此：

- 独立使用时，不会因为「插件没装」而缺能力；
- 插件使用时，不会因为「两处各写一遍」而分数漂移（两入口逐字段对拍）。

## 不做什么

- 不生成整本小说直接发表（本引擎是脚手架，署名与发表权归作者）。
- 不做短剧分镜与出片（走绘梦）。
- 不联网抓榜单：趋势数据靠人工更新并标 `asOf`。
- 不替代人工终审：内容门只能由人确认。

## 许可

MIT。`data/style-corpus/` 下的文风样本版权归原作者，不随 MIT 再分发，详见该目录 `NOTICE.md`。
