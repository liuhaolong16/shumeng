/**
 * 0.4.2 族谱与跨代校验测试
 * 负控：无图/无亲子边必须 skipped；同人多父、代际环、父龄不足必须 fail；
 * 缺年龄时年龄判据 skipped 而不是 pass。
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { buildLineage, renderLineageMarkdown, renderLineageMermaid } from '../core/lineage.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

const book = ({ edges = null, cards = {} } = {}) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ln-'))
  if (edges) fs.writeFileSync(path.join(dir, 'relation_graph.json'), JSON.stringify({ nodes: [], edges }), 'utf8')
  if (Object.keys(cards).length) {
    fs.mkdirSync(path.join(dir, 'characters'), { recursive: true })
    for (const [n, c] of Object.entries(cards)) fs.writeFileSync(path.join(dir, 'characters', `${n}.json`), JSON.stringify({ name: n, ...c }), 'utf8')
  }
  return dir
}

const E = (a, b, type) => ({ from_id: a, to_id: b, type })

test('正控：三代同堂，世代分层正确、status=pass', () => {
  const dir = book({
    edges: [E('老爷', '大郎', '父子'), E('大郎', '孙儿', '父子')],
    cards: { 老爷: { age: 70, gender: '男' }, 大郎: { age: 45, gender: '男' }, 孙儿: { age: 18, gender: '男' } },
  })
  const b = buildLineage({ dir })
  assert.equal(b.status, 'pass')
  assert.equal(b.counts.generations, 3)
  assert.deepEqual(b.generations.map((g) => g.members), [['老爷'], ['大郎'], ['孙儿']])
  assert.deepEqual(b.counts.ageSkipped, 0)
})

test('负控①：没有 relation_graph.json → skipped（不冒充没跨代问题）', () => {
  const dir = book({})
  const b = buildLineage({ dir })
  assert.equal(b.status, 'skipped')
  assert.match(b.reason, /没有 relation_graph\.json/)
})

test('负控②：只有亲属边但定不出方向 → skipped，并列出 unresolved', () => {
  const dir = book({ edges: [E('张三', '李四', '亲属')] })
  const b = buildLineage({ dir })
  assert.equal(b.status, 'skipped')
  assert.equal(b.unresolved.length, 1)
  assert.match(b.reason, /定不出/)
})

test('负控③：同一人有两位父亲 → fail', () => {
  const dir = book({
    edges: [E('甲', '孩', '父亲'), E('乙', '孩', '父亲')],
    cards: { 甲: { gender: '男', age: 40 }, 乙: { gender: '男', age: 42 }, 孩: { age: 10 } },
  })
  const b = buildLineage({ dir })
  assert.equal(b.status, 'fail')
  assert.equal(b.counts.multiParent, 1)
  assert.equal(b.problems.multiParent[0].child, '孩')
})

test('负控④：代际环（A 是 B 的父亲，B 又是 A 的父亲）→ fail', () => {
  const dir = book({ edges: [E('A', 'B', '父亲'), E('B', 'A', '父亲')] })
  const b = buildLineage({ dir })
  assert.equal(b.status, 'fail')
  assert.ok(b.counts.cycles >= 1)
})

test('负控⑤：父子年龄差不足 12 岁 → fail', () => {
  const dir = book({
    edges: [E('爹', '儿子', '父子')],
    cards: { 爹: { age: 28, gender: '男' }, 儿子: { age: 20 } },
  })
  const b = buildLineage({ dir, minParentGap: 12 })
  assert.equal(b.status, 'fail')
  assert.equal(b.counts.ageGap, 1)
  assert.equal(b.problems.ageGap[0].gap, 8)
})

test('负控⑥：两侧年龄都缺 → 年龄判据 skipped 计数，不许当作 pass 依据', () => {
  const dir = book({ edges: [E('爹', '儿子', '父子')] })
  const b = buildLineage({ dir })
  assert.equal(b.counts.ageJudged, 0)
  assert.equal(b.counts.ageSkipped, 1)
  assert.match(b.note, /年龄都缺/)
})

test('同代年龄差 ≥25 → warn（不是 fail）', () => {
  const dir = book({
    /* 长子与陪衬都挂在老爷下面 → 同在第 1 代，但两人差 33 岁 */
    edges: [E('老爷', '长子', '父子'), E('老爷', '陪衬', '父子')],
    cards: { 老爷: { age: 70, gender: '男' }, 长子: { age: 45 }, 陪衬: { age: 12 } },
  })
  const b = buildLineage({ dir })
  assert.equal(b.counts.sameGenAge, 1)
  assert.equal(b.status, 'warn')
})

test('确定性与渲染：同输入两次一致；Mermaid 含世代子图与父子边', () => {
  const dir = book({
    edges: [E('老爷', '大郎', '父子'), E('大郎', '孙儿', '父子')],
    cards: { 老爷: { age: 70 }, 大郎: { age: 45 }, 孙儿: { age: 18 } },
  })
  assert.deepEqual(buildLineage({ dir }), buildLineage({ dir }))
  const b = buildLineage({ dir })
  const mm = renderLineageMermaid(b)
  assert.match(mm, /subgraph G0\["第 1 代"\]/)
  assert.match(mm, /-->\|父子\|/)
  assert.match(renderLineageMarkdown(b), /共 3 代/)
})

test('CLI：fail 时 exit 1；skipped 时 exit 1 并打 SKIPPED；正控 exit 0', () => {
  const bad = book({ edges: [E('甲', '孩', '父亲'), E('乙', '孩', '父亲')], cards: { 甲: { gender: '男' }, 乙: { gender: '男' }, 孩: {} } })
  const r1 = spawnSync(process.execPath, [path.join(ROOT, 'bin', 'shumeng.mjs'), 'lineage', '--root', bad, '--text'], { encoding: 'utf8' })
  assert.equal(r1.status, 1, r1.stderr)

  const none = book({})
  const r2 = spawnSync(process.execPath, [path.join(ROOT, 'bin', 'shumeng.mjs'), 'lineage', '--root', none, '--text'], { encoding: 'utf8' })
  assert.equal(r2.status, 1)
  assert.match(r2.stdout + r2.stderr, /SKIPPED/)

  const ok = book({ edges: [E('爹', '儿子', '父子')], cards: { 爹: { age: 40 }, 儿子: { age: 12 } } })
  const r3 = spawnSync(process.execPath, [path.join(ROOT, 'bin', 'shumeng.mjs'), 'lineage', '--root', ok], { encoding: 'utf8' })
  assert.equal(r3.status, 0, r3.stderr)
})
