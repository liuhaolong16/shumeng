# 插章与重编号工作流（21-insert-renumber）

> 用于给「第NNN章 标题」按序号编号的小说批量插入新章（扩写／放慢节奏／加情节）。

---

## 一、核心难点

1. 整块插入会破坏重编号
2. 插错位置导致章号错位
3. 插章破坏「仅主角知晓某秘密」类铁律

---

## 二、标准脚本模板

```python
# -*- coding: utf-8 -*-
import io, sys, re
SRC = r'...原文.txt'            # 作用于【原文】，不要直接改派生文件
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')
# (before_num, 标题, 正文) — 新章插在 before_num 这一章【之前】
CH = [(256, '盟书初定', '　　正文段落，全角空格缩进。可多段。'),
      (258, '论功',     '　　第二段示例。')]
raw = open(SRC, encoding='gb18030').read()
lines = raw.split('\n')
chap_re = re.compile(r'^\s*第\s*0*([0-9]+)\s*章')
def find_chapter_line(num):
    for i, l in enumerate(lines):
        m = chap_re.match(l)
        if m and int(m.group(1)) == num: return i
    return None
# 关键：DESC 顺序插入，低号不扰动高号行位置
for before_num, title, body in sorted(CH, key=lambda x: x[0], reverse=True):
    idx = find_chapter_line(before_num)
    if idx is None: print('未找到第%d章，跳过' % before_num); continue
    # 关键：必须 .split('\n') 逐行插入，否则整章塌成一行导致重编号丢正文
    new_block = ('第%03d章 %s\n' % (before_num, title) + body).split('\n')
    for bl in new_block: lines.insert(idx, bl); idx += 1
# 整体顺序重编号（保留标题文字）
new_lines = []; cur = 0
for l in lines:
    m = chap_re.match(l)
    if m:
        cur += 1
        mm = re.match(r'^\s*第\s*0*([0-9]+)\s*章\s*(.*)$', l)
        title_part = mm.group(2).strip() if mm else ''
        new_lines.append('第%03d章 %s' % (cur, title_part))
    else:
        new_lines.append(l)
open(SRC, 'w', encoding='gb18030').write('\n'.join(new_lines))
print('插入章数:', len(CH), ' 总章数:', cur)
```

---

## 三、必做步骤

1. **备份原文**：`cp 原文.txt 原文·扩写前备份.txt`
2. 写 `expand_actN.py`，`before_num` 选目标段内现有章号
3. 运行脚本
4. **校验**（见下）
5. 重跑派生（第一人称转换版 / 细纲 / 粗纲，粗纲的幕范围起止按内容锚点重新定位）

---

## 四、校验脚本（每次必跑）

```python
nums = [int(m.group(1)) for l in open(SRC, encoding='gb18030').read().split('\n') if (m := re.match(r'^\s*第\s*0*([0-9]+)\s*章', l))]
assert nums == list(range(1, nums[-1] + 1)), '章号不连续！'
# 校验无空章、无残留旧词（改名后应为 0）
```

---

## 五、铁律审计（「仅主角知X」类约束）

遍历每章正文，对每个配角专名检查——同一句（按 。！？\n 切分）内不得同时出现 配角名 与 秘密元素。主角可在内心独白提及，配角绝不可说破。
> 新章里把秘密来源写作「自家琢磨的心得/秘籍指的路」即可安全绕过。

---

## 六、坑位清单

| # | 坑 | 规避 |
|---|---|---|
| 1 | 整块插入塌行 | 务必 `body.split('\n')` 逐行 insert |
| 2 | 升序插入错位 | 务必 DESC 顺序（低号先插） |
| 3 | 编码 | 源是 GBK，读/写均用 `gb18030`，脚本本身 UTF-8 |
| 4 | 粗纲范围过期 | 每扩完一段按内容锚点（关键情节节点/势力更迭处）重定位 |
| 5 | 插章卡时间线 | 若原文有分期改名设定（前期称A、后期称B），新章需对应时期用语 |

---

## 七、人物/派系改名（前置可选）

全量改名按 old 长度降序逐词替换避免子串错替；书名号内或含关键词的行需 skip 保护（如「金戒指」≠「金手指」）。
