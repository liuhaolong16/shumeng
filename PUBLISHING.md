# 上架与变现手册（WorkBuddy 开放平台）

> 结论先行：**本地交付已经完成，可直接上传的 zip 在 `dist/shumeng-0.3.1.zip`**。
> 但「注册认证 / 上传 / 实名 / 微信签约 / 收款」都发生在你的真实账号上，**必须由你本人操作**，我不会代登录或代提交。
> 本文流程基于 2026-11-29 的公开信息整理，**以开放平台 `open.workbuddy.cn` 最新政策为准**。

---

## 0. 一句话路线图

```
本地 release:check → 拿 zip → 开放平台开发者认证 → 上传技能包 → 审核通过
→ 开通「收入变现」收款账户 → 微信签约 → 发布付费版本 → 定价
```

顺序不能反：**没有审核通过的资产，连收款账户都开不了**。

## 1. 资产形态判定（先别选错）

开放平台有六类资产，互斥。书梦是**技能（Skill）**，不是专家 / 连接器 / 专家团 / Buddy 应用：

| 判据 | 书梦 | 结论 |
|---|---|---|
| 卖的是「省时间」还是「判断力」 | 一套可复用、可验收的**流程与判据** | 技能 |
| 核心是不是一个 SKILL.md 流程文件 | 是，另有 `references/` `scripts/` `templates/` | 技能 |
| 有没有需要常驻的 API / CLI 服务 | 没有，纯本地零网络 | 不是连接器 |
| 有没有单一角色人设 | 没有（那是 `agents/` 里的角色卡，不是商品本体） | 不是专家 |

**分类**：技能市场 9 类里选 **「内容创作」**。`manifest.yaml` 的 `marketplace_category` 已按此记录；英文枚举值以平台下拉为准，因此**没有**写进 SKILL.md frontmatter（避免非法枚举导致解析失败）。

## 2. 本地准备（已自动化，你只需复制这三条命令）

```bash
cd <你的 clone 目录>/shumeng
npm test                    # 全量负控测试（条数见 verify-handoff.mjs --full），含打包面与商业合规检查
npm run build:store         # 生成 dist/shumeng/ 与 dist/shumeng-0.3.1.zip
npm run release:check       # 字段级校验：PASS 才能上传
```

`release:check` 会输出三级计数（pass / warn / fail）并写 `dist/VALIDATION-REPORT.json`。
**任何 fail 都会 exit 1**，把报告修到 `fail: 0` 再上传。基线不在文档里写死：以 `verify-handoff.mjs --full` 输出的三级计数与 `dist/VALIDATION-REPORT.json` 为准。

产物清单：

| 文件 | 用途 |
|---|---|
| `dist/shumeng-0.3.1.zip` | **要上传的就是它**（198 个文件，约 1.1 MiB，两级目录；含 `COMMERCIAL.md` / `PROVENANCE.md`） |
| `dist/store/shumeng/` | zip 的解包形态，便于人工抽查 |
| `dist/BUILD-MANIFEST.json` | 每个文件的 sha256 + zip sha256，可复算 |
| `dist/VALIDATION-REPORT.json` | 校验明细，含每条检查的结论 |

### 同源商业物料（与绘卷 `huijuan` 对齐）

书梦与绘卷采用**同一套商业结构**，两条产品线可统一维护；上架时要用的文案都在这里：

| 绘卷 | 书梦 | 用途 |
|---|---|---|
| `LICENSE` | `LICENSE` | MIT 原文 |
| `NOTICE` | `NOTICE.md` | 版权与第三方署名 |
| `PROVENANCE.md` | `PROVENANCE.md` | 只吸收思想、未复制原文的台账（**随上架包**） |
| `COMMERCIAL.md` | `COMMERCIAL.md` | 可选商用授权：MIT 已含商用，付费非功能分层（**随上架包**） |
| `docs/store/01-listing.md` | 同名 | 商品详情页（填商品信息抄它） |
| `docs/store/02-provenance.md` | 同名 | 交法务的来源清单 |
| `docs/store/03-license-commercial.md` | 同名 | EULA 草案 |
| `docs/store/04-release-notes.md` | 同名 | 发版说明 |
| `manifest.json` | `dist/BUILD-MANIFEST.json` | 逐文件 sha256 |

**同源但不同价**：绘卷的可选商用授权按「订阅期内推送」表述；书梦按你裁定为 **¥6 一次性买断**。
两者都是 Python/Node 与纯 Node 的实现差异，不影响商业结构一致性。`docs/store/` 是销售物料，**不进技能包 zip**。

## 3. 三个硬前置（缺一不可）

1. **开发者认证**：开放平台 `open.workbuddy.cn` 注册登录。个人：大陆二代身份证 + 实名手机号 + 邮箱 + 人脸核身；企业：营业执照 + 法人核身 / 腾讯云授权 / 公众号授权（三选一）。
2. **账号无违规记录**。
3. **至少 1 个审核通过的技能或专家** —— 这是「收入变现」入口的前置，按钮灰色多半就是卡在这里。

顺手把开发者主页填好：头像、20~120 字简介、联系方式。市场第一印象就靠它。

## 4. 上传与审核

1. 进入开放平台 → **技能发布管理** → 上传 `dist/shumeng-0.3.1.zip`。
2. 填写商品信息（**直接抄 `docs/store/01-listing.md`**，根目录 `listing.md` 是等价快速入口）：适合谁 / 交什么材料 / 拿到什么结果 / 有哪些限制。
   - 建议配一张「`check` 输出四态 JSON」的结果图，比堆「全能 / 专业 / 高效」管用。
   - 展示描述用 `SKILL.md` 的 `description_zh` / `description_en`；「试试这样用」用 `examples_zh` / `examples_en`。
3. 分类选「内容创作」，提交审核。
4. 审核是**安全扫描 + AI 审核 + 人工抽检**三道；官方口径 7 个工作日，实测快可次日通过。
5. **审核期间不要反复改文件重传**，会打断流程。状态长时间只显示「已发布」也属正常，耐心等。

### 上传前自查（与 `release:check` 一一对应）

- [ ] zip 顶层是 `shumeng/`，内部**没有三级目录**（本包 max depth = 2）
- [ ] `SKILL.md` 八个必填字段齐全，中英文案成对
- [ ] `version` 六处一致（SKILL.md / package.json / 包内 package.json / manifest.yaml / CORE_VERSION / BUILD-MANIFEST）
- [ ] 配置文件一个不少：`NOTICE.md` / `LICENSE` / `package.json` / `references/INDEX.md`
- [ ] 包内无真实 Token、密钥、本机绝对路径、未授权语料正文
- [ ] `node scripts/shumeng.mjs doctor` 在包内能跑通
- [ ] 商品页写的每个命令，都能在 `node scripts/shumeng.mjs help` 里找到（**本包已对齐**）

### 平台侧待验证清单（本地不能自证，发布前务必实测）

本地门禁只证明「我们想到的规则都过了」，**不等于平台解析器通过**。下列 4 项需在客户端
「上传本地技能包」做一次本地导入（不占审核额度），或邮件问 `openworkbuddy@tencent.com`：

| # | 待验证 | 现状（可量化） | 为什么没在本地改 |
| --- | --- | --- | --- |
| 1 | 云端沙箱是否提供 Node ≥ 20.11 与 Bash | 包内 29 个 `.mjs`，CLI 全部走 `node scripts/shumeng.mjs <命令>` | 平台未公开运行时清单，发布方无法替代验证；已在商品页把运行条件写成显式前提 |
| 2 | 官方基础结构只列 `references/ scripts/ templates/` | 98 / 198 文件（49.5%，以 `dist/BUILD-MANIFEST.json` 为准）在 `core/ data/ knowledge/ modules/ chains/ contracts/ agents/ adapters/ bin/` 九类目录 | 官方措辞未写「仅允许」；扁平化会删掉运行入口，未经裁定不动目录结构 |
| 3 | 3 个非官方 frontmatter 字段 | `disable-model-invocation` / `user-invocable` / `license` | 前两个是调用行为开关，`license` 被 manifest 镜像门与英文镜像门引用；移除等于改功能 |
| 4 | `@references/xxx.md` 引用语法 | 包内 0 处 | 官方措辞是「建议」；源仓 `SKILL.md` 受 `aigc-plugin` 防漂移门哈希对拍约束，改主文件会拉红并行会话的门 |

实测结果请回填本节，再决定是否重构。**结论出来前不提交正式审核**：这 4 项都属解析 / 运行层，
失败会卡在平台侧；商品页与随包合规材料已按《开发者公约》2.3.2 如实披露（见 `docs/store/01-listing.md` 与 `COMMERCIAL.md`）。

## 5. 开通收款（审核通过后）

开放平台左侧 **「收入变现」** → 查看开通介绍 → **「开通收款账户」**：

1. 按主体类型填资料（个人：姓名/证件/手机号/收款信息；企业：名称/统一社会信用代码/执照/对公账户）。
2. 资料审核（社区实测约 10 分钟量级）。
3. 通过后跳转**微信签约**：用微信扫码，在微信端确认，建立结算关系。
4. 之后在后台看收入、查账单，提现到微信。

> 实名与收款信息**只在官方页面提交**，绝不写进技能包、README 或代码。本包已校验「无密钥 / 无凭证」。

## 6. 定价：一条不能回头的规则

**已裁定：¥6 一次性买断**（用户 2026-11-29 拍板，18:14 调价；变更过程见 `CHANGELOG.md`）。在开放平台后台选「一次性买断」并填 6 元。
全仓唯一口径由 `data/license-tiers.json` 的 `pricing` 承载，`test/commercial-structure.test.mjs` 守一致。

平台支持**一次性买断**与**按月订阅**，价格自定。硬约束：

- **付费方式一旦确定，上架后不可更改**——所以首次发布就选买断；
- **免费资产不能转成付费**——想变现必须发布时就选好模式；
- 想「先免费跑量再付费」只能：上架免费版攒评价 → **另发一个新付费版**，不是把免费版改一下；
- 若未来把判据库做成持续更新服务，**另发一个新订阅资产**，不要改动现有版本。

**为什么是 6 元**：与绘卷同源的商业逻辑——MIT 已含商用，**付费买的不是功能分层**，
而是四样东西：交付形态（免安装、由平台侧运行）、随包的书面合规声明（`COMMERCIAL.md` / `PROVENANCE.md` / `NOTICE.md`）、可核验的来源台账、以及不必自行维护运行环境。
交法务的完整清单在开源仓 `docs/store/02-provenance.md`（不在本包，公开可读，无需购买即可核对）。
**不承诺三件事**：响应时限与答复频率、责任上限与赔付条款、`0.x` 内更新一定随平台推送或退款条件；平台工单渠道不提供专属 SLA。
开源版与商店版判据能力完全一致，定价定的是交付形态，不是「解锁更多功能」。

**费率口径**：内测期平台服务费公开口径约 1%，创作者实测综合成本约 0.6%（接近支付通道费）。这是内测补贴价，**不是长期契约**——做收益测算请按 10%~30% 做最坏打算。按 ¥6 计，单笔到手约 ¥5.94（1%）~ ¥4.2（30%）。

**付费资产的平台侧保护**：付费技能在云端运行并做加密防护，买家只能调用、难以下载底层提示词复制或蒸馏。这是「敢把方法论摆出来卖」的前提。

## 7. 常见失败与修复

| 现象 | 原因 | 修复 |
|---|---|---|
| 提交 zip 后解析失败 | 三级目录 / 漏配置文件 / 字段缺失 | 看 `VALIDATION-REPORT.json`；重跑 `npm run build:store`，**不要手改 dist/** |
| 装了从不被触发 | `description` 写的是特性不是场景 | 改 `SKILL.md` 的 `description`（含「何时用 + 何时不用」），升版本重传 |
| 换台机器跑不了 | 硬编码本机路径或未声明依赖 | 本包已校验绝对路径；运行时要求 Node >= 20.11，写在 `package.json` 与 `README` |
| 审核状态长期「已发布」 | 审核黑箱 | 不要反复上传；等待或邮件 `openworkbuddy@tencent.com` |
| 收款账户按钮灰色 | 认证 / 违规记录 / 过审资产三条件没齐 | 先让技能过审 |
| 想改成订阅 | 付费方式不可改 | 新建付费资产，别改旧的 |
| 买家说「按判据改了没火」 | 期望错配 | 商品页已写明：判据是指出问题的，不是平台官方判定，不承诺过审/签约/评分 |

## 8. 版本迭代纪律

- **改了 SKILL.md 或任何内容就升版本号**（语义化递增），六处同步：`package.json`、`SKILL.md`、`manifest.yaml`、`core/index.mjs` 的 `CORE_VERSION`、`listing.md`、`CHANGELOG.md`；同时更新 `docs/store/01-listing.md` 与 `04-release-notes.md`（`npm test` 守定价与结构一致）。
- 每次发版重跑 `npm run build:store && npm run release:check`，用新 zip 提交，不要复用旧包。
- `dist/` 是生成物，已加入 `.gitignore`；要改就改源文件再重建。
- 0.x 阶段 MIT 许可不倒退；未来若引入双许可，只对新版本生效并在 CHANGELOG 标 `BREAKING`。

## 9. 合规边界（上架审核会看）

- 代码与文档 MIT；第三方署名在 `NOTICE.md`，方法论出处在 `references/source-map.md`。
- `vendor/novel-engine/` 的 MIT 副本**不进上架包**；`data/style-corpus/` 只带 4 篇公有领域样本，其余 55 条只有元数据、无正文。
- 不联网、不埋点、不校验授权、不读凭证（`SECURITY.md` 是承诺，已由校验器扫描确认）。
- 命中和分数是**判据产物**，不是平台官方判定；商品页不得写「必过审 / 必签约 / 必爆」。
- 用户写出的小说版权归用户，MIT 不延伸到用户作品。

## 10. 需要你本人完成的动作（我不代办）

| 步骤 | 为什么必须你本人 |
|---|---|
| 开放平台注册 / 开发者认证 / 人脸核身 | 真实身份与实名校验 |
| 上传 zip、填商品信息、提交审核 | 你的开发者账号 |
| 「收入变现」填实名与收款资料 | 敏感个人信息，只应在官方页面提交 |
| 微信扫码签约、提现 | 你的微信与资金账户 |
| 选付费模式与定价 | 不可逆的商业决策 |

我能继续帮你做的：改商品文案、换定价档位的话术、按审核反馈调整字段、生成新版本 zip、补英文/日文文案、把判据库做成订阅版的增量内容。
