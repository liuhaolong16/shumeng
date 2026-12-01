/**
 * 族谱与跨代校验（0.4.2）
 * ==================================================================
 * 为什么要有：关系图能存「亲属」边，但存不下「谁是谁的父辈、在第几代」。
 * 家族流/宅斗/玄幻里，最典型的硬伤都是跨代的：同一人两个爹、父子差 8 岁、
 * 祖孙同代、A 是 B 的父而 B 又是 A 的祖。这些光看单条边看不出来。
 *
 * 纪律：
 *   · 只读 `relation_graph.json` 与 `characters/*.json`，不改任何文件；`--write` 只写 `lineage.json`。
 *   · **没有亲属边 → skipped**（不冒充「族谱干净」）。
 *   · 方向靠类型词判定，判不出的边**单列 unresolved**，不猜。
 *   · 判据三态：pass / fail / warn；判不了（缺 age 等）显形为 skipped，不算通过。
 */

import fs from 'node:fs'
import path from 'node:path'

export const LINEAGE_SCHEMA = 1

/** 父辈在前：`from_id` 是 `to_id` 的父/母 */
export const PARENT_UP = ['父', '父亲', '母', '母亲', '父子', '父女', '母子', '母女', '养父', '养母', '师父父']
/** 子辈在前：`from_id` 是 `to_id` 的子/女 */
export const PARENT_DOWN = ['子', '女', '儿子', '女儿', '养子', '养女']
/** 同代配偶：无向 */
export const SPOUSE = ['夫', '妻', '丈夫', '妻子', '夫妻', '配偶']
/** 亲缘但定不出方向/世代（只列，不判） */
export const KIN_OTHER = ['亲属', '兄弟', '姐妹', '兄妹', '姐弟', '兄', '弟', '姐', '妹', '叔', '伯', '姑', '舅', '姨', '侄', '甥', '堂', '表']

const norm = (s) => String(s || '').trim()

const readJson = (p) => {
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, ''))
  } catch {
    return null
  }
}

const classify = (type) => {
  const t = norm(type)
  if (!t) return 'none'
  if (PARENT_UP.some((k) => t.includes(k))) return 'up'
  if (PARENT_DOWN.some((k) => t === k || t.endsWith(k))) return 'down'
  if (SPOUSE.some((k) => t.includes(k))) return 'spouse'
  if (KIN_OTHER.some((k) => t.includes(k))) return 'kin'
  return 'none'
}

/**
 * @param {{dir:string, minParentGap?:number}} o
 */
export function buildLineage({ dir, minParentGap = 12 } = {}) {
  const graphFile = path.join(dir, 'relation_graph.json')
  const graph = readJson(graphFile)
  if (!graph) return { schema: LINEAGE_SCHEMA, status: 'skipped', reason: '没有 relation_graph.json：无从建谱系' }

  const edges = Array.isArray(graph.edges) ? graph.edges : []
  const parentEdges = [] // {parent, child, type}
  let unresolved = []
  for (const e of edges) {
    const a = norm(e.from_id)
    const b = norm(e.to_id)
    if (!a || !b || a === b) continue
    const kind = classify(e.type)
    if (kind === 'up') parentEdges.push({ parent: a, child: b, type: norm(e.type) })
    else if (kind === 'down') parentEdges.push({ parent: b, child: a, type: norm(e.type) })
    else if (kind === 'kin') unresolved.push({ a, b, type: norm(e.type), why: '亲缘但定不出辈分方向' })
  }

  if (!parentEdges.length) {
    return {
      schema: LINEAGE_SCHEMA,
      status: 'skipped',
      reason: `没有可定向的亲子边（亲属边 ${unresolved.length} 条但定不出方向）；不冒充「没有跨代问题」`,
      unresolved,
    }
  }

  /* 世代：以「无父节点」为第 0 代，BFS 递推 */
  const parentsOf = new Map()
  const childrenOf = new Map()
  for (const e of parentEdges) {
    if (!parentsOf.has(e.child)) parentsOf.set(e.child, [])
    parentsOf.get(e.child).push(e.parent)
    if (!childrenOf.has(e.parent)) childrenOf.set(e.parent, [])
    childrenOf.get(e.parent).push(e.child)
  }
  const nodes = [...new Set([...parentsOf.keys(), ...childrenOf.keys()])].sort()
  const gen = new Map()
  const queue = nodes.filter((n) => !parentsOf.has(n)).map((n) => [n, 0])
  for (const [n, g] of queue) gen.set(n, g)
  while (queue.length) {
    const [n, g] = queue.shift()
    for (const c of childrenOf.get(n) || []) {
      if (!gen.has(c) || gen.get(c) < g + 1) {
        gen.set(c, g + 1)
        queue.push([c, g + 1])
      }
    }
  }

  /* 判据 1：同人多父 / 多母（同性别 ≥2 或缺数据但 ≥3） */
  const cards = new Map()
  const charDir = path.join(dir, 'characters')
  let files = []
  try {
    files = fs.readdirSync(charDir).filter((f) => f.endsWith('.json'))
  } catch {
    files = []
  }
  for (const f of files) {
    const c = readJson(path.join(charDir, f))
    const name = norm(c?.name || path.basename(f, '.json'))
    if (name) cards.set(name, { name, gender: norm(c?.gender), age: Number(c?.age) || null })
  }
  const multiParent = []
  for (const [child, ps] of parentsOf) {
    const byGender = { male: 0, female: 0, unknown: 0 }
    for (const p of ps) {
      const g = cards.get(p)?.gender || ''
      if (/男/.test(g)) byGender.male++
      else if (/女/.test(g)) byGender.female++
      else byGender.unknown++
    }
    const tooMany = byGender.male > 1 || byGender.female > 1 || ps.length > 3
    if (tooMany) multiParent.push({ child, parents: ps, byGender })
  }

  /* 判据 2：代际环（同一条边族里出现 A→…→A） */
  const cycles = []
  const seen = new Set()
  const walk = (n, pathStack) => {
    if (pathStack.includes(n)) {
      const cyc = pathStack.slice(pathStack.indexOf(n)).concat(n)
      const key = [...cyc].sort().join('>')
      if (!seen.has(key)) { seen.add(key); cycles.push(cyc) }
      return
    }
    for (const c of childrenOf.get(n) || []) walk(c, [...pathStack, n])
  }
  for (const n of nodes) walk(n, [])

  /* 判据 3：父子年龄差（两侧都有 age 才判；缺 → skipped 计数） */
  const ageGap = []
  let ageJudged = 0
  let ageSkipped = 0
  for (const e of parentEdges) {
    const pg = cards.get(e.parent)?.age
    const cg = cards.get(e.child)?.age
    if (!pg || !cg) { ageSkipped++; continue }
    ageJudged++
    if (pg - cg < minParentGap) ageGap.push({ parent: e.parent, child: e.child, parentAge: pg, childAge: cg, gap: pg - cg })
  }

  /* 判据 4：同代却差 ≥ 25 岁（疑似辈分标错） */
  const sameGenAge = []
  const byGen = new Map()
  for (const [n, g] of gen) {
    if (!byGen.has(g)) byGen.set(g, [])
    byGen.get(g).push(n)
  }
  for (const [g, list] of byGen) {
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = cards.get(list[i])?.age
        const b = cards.get(list[j])?.age
        if (!a || !b) continue
        if (Math.abs(a - b) >= 25) sameGenAge.push({ gen: g, a: list[i], b: list[j], diff: Math.abs(a - b) })
      }
    }
  }

  const counts = {
    nodes: nodes.length,
    parentEdges: parentEdges.length,
    generations: Math.max(0, ...gen.values()) + 1,
    multiParent: multiParent.length,
    cycles: cycles.length,
    ageGap: ageGap.length,
    sameGenAge: sameGenAge.length,
    ageJudged,
    ageSkipped,
  }
  const status = counts.multiParent || counts.cycles || counts.ageGap ? 'fail' : counts.sameGenAge ? 'warn' : 'pass'

  return {
    schema: LINEAGE_SCHEMA,
    status,
    generations: [...byGen.entries()].sort((x, y) => x[0] - y[0]).map(([g, list]) => ({ gen: g, members: list.sort() })),
    edges: parentEdges.map((e) => ({ parent: e.parent, child: e.child, type: e.type })),
    counts,
    problems: { multiParent, cycles, ageGap, sameGenAge },
    unresolved,
    note: ageJudged ? null : '两侧年龄都缺，年龄差判据 skipped（未计入 fail）',
  }
}

/** Mermaid 族谱：按世代分层 + 父子边 */
export function renderLineageMermaid(board = {}) {
  if (board.status === 'skipped') return `%% 族谱未生成：${board.reason || '判不了'}`
  const L = ['flowchart TD']
  const id = (s) => 'p' + String(s).replace(/[^\u4e00-\u9fa5a-zA-Z0-9]/g, '_')
  for (const layer of board.generations || []) {
    L.push(`  subgraph G${layer.gen}["第 ${layer.gen + 1} 代"]`)
    for (const m of layer.members) L.push(`    ${id(m)}["${m}"]`)
    L.push('  end')
  }
  for (const e of board.edges || []) L.push(`  ${id(e.parent)} -->|${e.type}| ${id(e.child)}`)
  return L.join('\n')
}

/** 人读报告 */
export function renderLineageMarkdown(board = {}) {
  if (board.status === 'skipped') return `# 族谱\n\n⚠ SKIPPED：${board.reason}\n\n判不了 ≠ 没问题。\n`
  const c = board.counts
  const L = ['# 族谱与跨代校验', '']
  L.push(`- 角色 ${c.nodes} 人，亲子边 ${c.parentEdges} 条，共 ${c.generations} 代`)
  L.push(`- 结论：**${board.status}**（同人多父 ${c.multiParent}、代际环 ${c.cycles}、年龄差不足 ${c.ageGap}、同代年龄差过大 ${c.sameGenAge}）`)
  if (board.note) L.push(`- 注：${board.note}`)
  L.push('')
  L.push('## 各代')
  for (const layer of board.generations || []) L.push(`- 第 ${layer.gen + 1} 代：${layer.members.join('、')}`)
  const P = board.problems || {}
  if ((P.multiParent || []).length) {
    L.push('', '## ❌ 同人多父/多母')
    for (const p of P.multiParent) L.push(`- ${p.child} ← ${p.parents.join('、')}（男 ${p.byGender.male} / 女 ${p.byGender.female} / 未知 ${p.byGender.unknown}）`)
  }
  if ((P.cycles || []).length) {
    L.push('', '## ❌ 代际环')
    for (const cy of P.cycles) L.push(`- ${cy.join(' → ')}`)
  }
  if ((P.ageGap || []).length) {
    L.push('', '## ❌ 父子年龄差不足')
    for (const a of P.ageGap) L.push(`- ${a.parent}(${a.parentAge}) → ${a.child}(${a.childAge})，差 ${a.gap} 岁`)
  }
  if ((P.sameGenAge || []).length) {
    L.push('', '## ⚠ 同代年龄差过大（疑似辈分标错）')
    for (const s of P.sameGenAge) L.push(`- 第 ${s.gen + 1} 代：${s.a} 与 ${s.b} 差 ${s.diff} 岁`)
  }
  if ((board.unresolved || []).length) {
    L.push('', '## 判不了（未计入 fail）')
    for (const u of board.unresolved.slice(0, 10)) L.push(`- ${u.a} ↔ ${u.b}（${u.type}）：${u.why}`)
  }
  return L.join('\n') + '\n'
}
