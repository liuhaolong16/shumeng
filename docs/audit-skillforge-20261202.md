# 用 skill-forge 审书梦 0.6.1（2026-12-02）

> **修复后状态（2026-12-03 更新）**：商店形态 **61 fail → 4 fail**，且剩余 4 条全是本报告第四节列出的**误报**。
> 修法落在 `tools/build-store-package.mjs` 的 `rewriteDeadLinks()`（构建收尾统一改写，不手改产物）。

> 被审对象：`D:\AIGC\shumeng`（**0.6.1**）
> 审计工具：`D:\AIGC\skill-forge\dist\liuhao-skill-forge-store.zip` → 解压到临时目录后直接跑
> 工具版本：**1.8.2**（包内 SKILL.md 自报）
> 命令：`node scripts/skill-lint.mjs <目标目录>`

## 一、先定形态（这一步不做，结论会整体错）

同一个书梦有两种形态，**规则只对其中一种成立**：

| 形态 | 路径 | lint 结果 |
|---|---|---|
| 仓库形态（开发态） | `D:\AIGC\shumeng` | **94 fail / 35 warn**，质量分 0 |
| **商店形态（买家拿到的包）** | `dist\store\shumeng` | **61 fail / 39 warn**，质量分 0 |

skill-forge 自己的纪律是「**判据根对准买家拿到的包**」，所以**本报告的结论只采用商店形态**。仓库形态那 94 条里大量是 `tools/`、`test/`、`docs/`、`dist/` 被判「不该随包」——那正是构建时要裁掉的东西，不是缺陷。

## 二、61 条 fail 分四类

| 规则 | 条数 | 是真缺陷吗 |
|---|---|---|
| L4-refs（引用不可达） | 41 | **是**（其中大多数集中在 4 组平铺副本） |
| L8-bundled（随包声明无实体） | 16 | **是**（文档引用了包外文件 + 主文件反引号写了用户书目录里的文件名） |
| L3-antipattern（单段 >400 字） | 2 | **否**（风格语料，见下） |
| L6-residue（残留占位 XXX） | 2 | **否**（举例说明，见下） |
| L1-lines | warn | 主文件 8957 字 / 212 行，未超 12000 字阈值（warn 针对仓库形态的 13491 字） |

## 三、真缺陷（3 组）

### 缺陷 1：平铺副本保留旧相对链接（L4-refs ×24）

`tools/build-store-package.mjs:246` 的 `buildFlatReferences()` 把 `modules/ chains/ knowledge/ agents/ contracts/ references/` 全部平铺成 `references/ref-*`、`references/module-*` 等，**但文件内容里的相对链接没重写**：

```
references/ref-source-map.md  ×9 条死链
references/source-map.md      ×9 条死链
references/ref-cross-line.md  ×3
references/cross-line.md      ×3
references/knowledge-14-去AI味.md ×1
knowledge/14-去AI味.md        ×1
```

它们引用的是 `modules/xxx.md`、`knowledge/xxx.md` 这类**原目录路径**，而包里这些文件已经变成 `references/module-xxx.md`。

**修法（二选一）**
- A：构建期做链接重写（把 `modules/` → `references/module-` 等按同一张映射表替换）；
- B：平铺副本在文件头加一行「本目录为平铺副本，路径以 `references/INDEX.md` 为准」，并把正文里的反引号路径去掉。

推荐 A（买家点得通）；B 成本低但仍是死链。

### 缺陷 2：文档引用包外文件（L8-bundled ×10 / L4-refs ×15）

随包的 `CHANGELOG.md` / `COMMERCIAL.md` / `PROVENANCE.md` / `NOTICE.md` 里写着「随包」并引用了：

```
docs/store/01-listing.md      docs/store/02-provenance.md
docs/store/03-license-commercial.md
data/style-corpus/NOTICE.md
```

这些**不在包里**，平台按「必需资源」字面追究。

**修法**：构建期把这四个文件里的包外引用统一替换为「（不在本包，见开源仓）」，或干脆不把 CHANGELOG/COMMERCIAL 打进包（它们是开发者文档）。

### 缺陷 3：SKILL.md 反引号写了用户书目录里的文件名（L8-bundled ×6）

`SKILL.md:86-91` 的「输入契约」把 `hitrate.json`、`form.json`、`worldbook.json`、`characters/*.json` 写成反引号路径。它们**不是随包资源**，是**用户自己书目录里**的文件；但平台按字面追究「必需资源缺失」。

**修法**：去掉反引号改成自然语言（「用户书目录下的 `form.json`」→「创作设定文件（书目录内，非随包）」），或在该节开头统一声明「以下路径均在**用户书目录**内，不是随包资源」。

## 四、误报（2 组，建议给 skill-forge 提规则修正）

### 误报 1：L3-antipattern 判风格语料「单段 >400 字」

```
data/04-古典-红楼梦第一回.md:21   单段 407 字
data/07-古典-红楼梦第三回.md:11   单段 772 字
```

这两个文件是**逐字风格样本**（语料），本来就是长段。规则按「文档」标准判「拆清单或移入 references」，对语料不适用。**建议**：lint 对 `data/**` 或标注为样本的文件放宽单段阈值，或直接跳过。

### 误报 2：L6-residue 把举例里的 `XXX` 当占位符

```
references/source-map.md:91   残留占位：XXX
```

原文是：「中文实体自动抽取…会产出「**XXX 消失了**」的假警报」——`XXX` 是**举例**，不是待填占位。**建议**：占位符检测排除中文引号「」内的内容。

## 五、书梦自己的门为什么没抓到这些

书梦的 `tools/validate-store-package.mjs`（89 项，本轮仍 0 fail）查的是**闭包与哈希**（该在的在、哈希对得上），**不查「文件里的引用能不能点到」**，也不查「平台会不会把用户书目录的文件名当必需资源」。

**结论：两条门互补，不能互相替代。** 建议把 skill-forge 的 L4/L8 当**发版前的外部体检**跑一次，结果归档到本文件。

## 六、修复记录（2026-12-03）

在 `tools/build-store-package.mjs` 末尾加了一道 **`rewriteDeadLinks()`** 后处理，构建完统一跑，手不改产物：

| 修的是什么 | 怎么做 | 效果 |
|---|---|---|
| 平铺副本旧链接 | 按 `FLAT_GROUPS`（`modules/module-`、`chains/chain-`、`knowledge/knowledge-`、`agents/agent-`、`contracts/contract-`、`references/ref-`）+ `data/data-` 建立「原路径 → 平铺路径」映射，长键优先替换；**只有旧路径在包里确实不存在、新路径存在时才改** | L4 死链 41 → **0** |
| 包外路径与用户书目录文件名 | 反引号里的路径若包内不存在：用户书目录文件标「（用户书目录内，非随包）」；`data/*` 标明包内为 `references/data-*`；`exports/ vendor/` 标「运行期生成」；`tools/ test/ docs/ scripts/` 标「不在本包，见开源仓」 | L8 16 → **0** |

**复测**（同一份 1.8.2 工具、同一个目标）：

```
修前：61 fail / 39 warn   （L4×41  L8×16  L3×2  L6×2）
修后： 4 fail / 39 warn   （只有 L3×2 与 L6×2 —— 即上面的两条误报）
```

另外用独立脚本按「反引号内路径是否可达」自查：480 条反引号路径，**包内不存在 0 条**（`pacing.kind` 这类字段名会被朴素扫描误当成文件，已排除）。

**未修、也不打算修的 2 类**：第四节的两条误报（L3 风格语料长段、L6 举例里的 `XXX`）——它们应当修在 skill-forge 的规则里，而不是把语料改短或把例子删掉。

## 七、下一步（按性价比排序）

| 优先级 | 动作 | 落点 | 预估 |
|---|---|---|---|
| P0 | 构建期重写平铺副本里的相对链接 | `tools/build-store-package.mjs` `buildFlatReferences()` | ~30 行 |
| P0 | SKILL.md 输入契约明确「这些路径在用户书目录」 | `SKILL.md` §输入契约（真源一处，构建自动继承） | 3 行 |
| P1 | CHANGELOG/COMMERCIAL/PROVENANCE/NOTICE 的包外引用加「（不在本包）」 | 构建期替换 或 源文件改写 | ~20 行 |
| P2 | 给 skill-forge 提 L3/L6 两条规则的误报修正 | 上游仓库 | — |

审完这一遍**没有发现功能缺陷**：0.6.1 的判据、CLI、零依赖都没被挑出问题；被挑出的全部是**打包与文案**层面的事。
