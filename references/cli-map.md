# 书梦 · CLI 全表（生成口径：`bin/shumeng.mjs` 的 COMMANDS）

> 全部命令都可以加 `--text` 看人读版；默认输出 JSON（便于被别的 agent 接）。
> 退出码：`0` 通过 / `1` 有红 / `2` 用法或环境错误。

| 命令 | 作用 | 关键参数 | 退出码语义 |
|---|---|---|---|
| `doctor` | 自检：版本 / 数据新鲜度 / 能力分级 / 适配器 | — | 恒 0（只报状态） |
| `stages` | 阶段机十步与每步产物 | — | 恒 0 |
| `hitrate` | 立项命中率（15 维 + 否决/天花板 + 势能） | `--root <书>` 或 `--file <卡>`；`--write` | 0 = ≥75 可开工 / 1 = <75 或卡不完整 |
| `opening` | 开篇验收（四窗口 + 100 分 + 12 类低留存） | `--root <书>` | 0 = ≥70 / 1 = <70 或没有正文 |
| `diagnose` | 数据诊断（11 指标 / 根因树 / 七步 / 切书） | `--root <书>` 或 `--file <metrics>`；`--words N` | 恒 0（只出建议，不判红） |
| `tracks` | 赛道雷达（男 14 / 女 9；热度三态） | `--channel m\|f`；`--state hot\|balanced\|blue`；`--pick true` | 恒 0 |
| `db` | 派生索引库 | `--action rebuild\|stats\|query\|stale`；`--table`；`--where '<json>'`；`--sql` | 0 成功 / 1 需先 rebuild |
| `check` | 对一本书跑全部门（四态） | `--root <书>` | 0 无红 / 1 有红 / 2 不像一本书 |
| `gates` | 列出内置判据并**自证每条都能红** | — | 0 全部可失败 / 1 有空壳 |
| `contracts` | 列出 JSON Schema 契约 | — | 恒 0 |
| `examples` | 列出随包样例 | — | 恒 0 |
| `knowledge` | 知识层检索（单轮最多 3 篇） | `--q <词>` | 恒 0 |
| `version` | 版本 | — | 恒 0 |
| `help` | 用法 | — | 恒 0 |

## 典型组合

```bash
# 1) 新书：先立项，再开写
node bin/shumeng.mjs hitrate --root <书>          # 卡 <75 就不写正文
node bin/shumeng.mjs opening --root <书>          # 首章写完先过开篇

# 2) 连载：批量体检
node bin/shumeng.mjs check --root <书库>/<书>

# 3) 上线后：先回填数据，再诊断
node bin/shumeng.mjs diagnose --root <书> --words 120000

# 4) 跨书：建索引再问
node bin/shumeng.mjs db --action rebuild --root <书库>
node bin/shumeng.mjs db --action query --root <书库> --sql "select book,count(*) c from chapters group by book"
```

## 与插件的关系

宿主里同名能力是 `aigc_shumeng`（`action` 枚举与上表同名：`hitrate / opening / momentum / ledger / knowledge / diagnose / db`）。
两入口必须对同一输入给出同一个数——对拍见插件侧 `test/shumeng-parity.test.mjs`。
