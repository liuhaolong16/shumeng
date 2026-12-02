/**
 * 事件级大纲（v3 · 吸收 StoryWriter 的「事件↔事件关系」机制）
 * ==================================================================
 * 来源：StoryWriter（arXiv:2506.16445）——outline agent 产「事件级大纲」，事件之间带关系；
 * planning agent 把事件分配到章。**只取机制，不引依赖、不引数据集、不调模型。**
 *
 * 为什么值得抄：章级要点只说「这章发生什么」，说不出「这章的事是前一章哪件事的结果」。
 * 伏笔收了但读者觉得突兀，往往就是**因果没登记**。
 *
 * 数据形状（都写进已有文件，不新增真相文件）：
 *   outline.json  → events: [{ id, summary, cause:[id], result:[id], chapters:[no] }]
 *   chapterplans/ → events: [id]      （章纲声明「本章兑现哪些事件」）
 *
 * 判据（会真翻）：
 *   · 引用不存在的事件 id          → **fail**（数据坏了）
 *   · 因果成环                     → **fail**
 *   · 事件没落到任何章（chapters 空）→ warn（登记了但没人写）
 *   · 章纲引用了未在大纲登记的事件  → fail
 *   · 大纲事件在章纲里一次没出现    → warn（可能只是还没写章纲）
 */

export const EVENT_SCHEMA = 1
export const EVENT_ID_RE = /^E\d{1,3}$/

/** 因果边：cause → this → result */
export function eventEdges(events = []) {
  const out = []
  for (const e of events) {
    for (const c of e.cause || []) out.push({ from: c, to: e.id, kind: 'cause' })
    for (const r of e.result || []) out.push({ from: e.id, to: r, kind: 'result' })
  }
  return out
}

/** 从 outline + chapterplans 建图并判据 */
export function buildEventGraph({ outline, chapterplans, chapters = [] } = {}) {
  const evs = Array.isArray(outline && outline.events) ? outline.events : []
  const plans = Array.isArray(chapterplans) ? chapterplans : (chapterplans && chapterplans.chapters) || []
  const ids = new Set(evs.map((e) => e.id))
  const issues = []
  const add = (level, code, msg, where) => issues.push({ level, code, msg, where })

  if (!evs.length) {
    return { ok: true, present: false, status: 'skipped', events: [], edges: [], issues: [], reason: '大纲没有 events[]（未启用事件级大纲）' }
  }

  /* ① id 合法且唯一 */
  for (const e of evs) {
    if (!EVENT_ID_RE.test(String(e.id || ''))) add('fail', 'bad-id', `事件 id 不合规：${e.id}（要形如 E01）`, 'outline.events')
    if (!e.summary) add('warn', 'no-summary', `事件 ${e.id} 没有 summary`, 'outline.events')
  }
  const seen = new Set()
  for (const e of evs) {
    if (seen.has(e.id)) add('fail', 'dup-id', `事件 id 重复：${e.id}`, 'outline.events')
    seen.add(e.id)
  }

  /* ② 引用必须存在 */
  for (const e of evs) {
    for (const c of e.cause || []) if (!ids.has(c)) add('fail', 'missing-ref', `${e.id} 的 cause 指向不存在的事件 ${c}`, `outline.events#${e.id}`)
    for (const r of e.result || []) if (!ids.has(r)) add('fail', 'missing-ref', `${e.id} 的 result 指向不存在的事件 ${r}`, `outline.events#${e.id}`)
  }

  /* ③ 因果成环（有环则「谁先发生」无解） */
  const edges = eventEdges(evs)
  const adj = new Map()
  for (const x of edges) {
    if (!adj.has(x.from)) adj.set(x.from, [])
    adj.get(x.from).push(x.to)
  }
  const state = new Map() /* 0 未访问 1 在栈 2 完成 */
  const cycle = []
  const dfs = (n, path) => {
    if (state.get(n) === 1) { cycle.push([...path, n].join('→')); return }
    if (state.get(n) === 2) return
    state.set(n, 1)
    for (const m of adj.get(n) || []) dfs(m, [...path, n])
    state.set(n, 2)
  }
  for (const id of ids) if (!state.get(id)) dfs(id, [])
  if (cycle.length) add('fail', 'cycle', `因果成环：${cycle[0]}`, 'outline.events')

  /* ④ 事件有没有落到章 */
  for (const e of evs) {
    const chs = (e.chapters || []).map(Number).filter(Boolean)
    if (chs.length === 0) {
      /* 章纲里声明了也算落到章 */
      const inPlan = plans.some((p) => (p.events || []).includes(e.id))
      if (!inPlan) add('warn', 'unassigned', `事件 ${e.id} 没落到任何章（chapters 空，章纲也没引用）`, `outline.events#${e.id}`)
    }
  }

  /* ⑤ 章纲引用必须已登记 */
  for (const p of plans) {
    for (const id of p.events || []) {
      if (!ids.has(id)) add('fail', 'plan-ref-missing', `第 ${p.no || '?'} 章章纲引用了未登记的事件 ${id}`, `chapterplans#ch${p.no || '?'}`)
    }
  }

  /* ⑥ 大纲事件在章纲里一次没出现（章纲可能还没写全 → 只 warn） */
  if (plans.length) {
    const usedIds = new Set(plans.flatMap((p) => p.events || []))
    for (const e of evs) {
      const inChapter = (e.chapters || []).map(Number)
      const touched = usedIds.has(e.id) || inChapter.some((n) => plans.some((p) => Number(p.no) === n))
      if (!touched) add('warn', 'never-in-plan', `事件 ${e.id} 在已写章纲里一次没出现`, `outline.events#${e.id}`)
    }
  }

  const fail = issues.filter((i) => i.level === 'fail')
  return {
    ok: fail.length === 0,
    present: true,
    status: fail.length ? 'fail' : issues.length ? 'warn' : 'pass',
    count: evs.length,
    edges: edges.length,
    events: evs.map((e) => ({ id: e.id, summary: e.summary || '', cause: e.cause || [], result: e.result || [], chapters: (e.chapters || []).map(Number) })),
    issues,
    chapterNo: chapters.length || undefined,
  }
}

/**
 * 按事件取「写这一章要看的历史」——StoryWriter 的「按当前事件压缩历史」，
 * 我们落成**确定性引用**而不是摘要：因事件在哪章、果事件要埋到哪章。
 */
export function contextForEvent(events = [], id) {
  const byId = new Map(events.map((e) => [e.id, e]))
  const self = byId.get(id)
  if (!self) return { ok: false, reason: `未登记事件 ${id}` }
  const causes = (self.cause || []).map((c) => byId.get(c)).filter(Boolean)
  const results = (self.result || []).map((r) => byId.get(r)).filter(Boolean)
  const chaptersOf = (list) => [...new Set(list.flatMap((e) => (e.chapters || []).map(Number)).filter(Boolean))].sort((a, b) => a - b)
  return {
    ok: true,
    id,
    summary: self.summary || '',
    selfChapters: (self.chapters || []).map(Number),
    causes: causes.map((e) => ({ id: e.id, summary: e.summary, chapters: (e.chapters || []).map(Number) })),
    results: results.map((e) => ({ id: e.id, summary: e.summary, chapters: (e.chapters || []).map(Number) })),
    lookBackChapters: chaptersOf(causes),
    lookAheadChapters: chaptersOf(results),
    how: '写本章时：lookBackChapters 的章可回看承接；lookAheadChapters 的章要留借口不要一次用光',
  }
}

export function renderEventGraph(g) {
  if (!g.present) return '（未启用事件级大纲：outline.json 没有 events[]）'
  const L = [`事件级大纲：${g.count} 个事件 / ${g.edges} 条因果边 · ${g.status}`]
  for (const e of g.events || []) {
    const rel = [e.cause.length ? `因:${e.cause.join(',')}` : '', e.result.length ? `果:${e.result.join(',')}` : ''].filter(Boolean).join(' ')
    L.push(`· ${e.id} ${e.summary}${rel ? '（' + rel + '）' : ''}${e.chapters.length ? ' → 第' + e.chapters.join('/') + '章' : ''}`)
  }
  for (const i of g.issues || []) L.push(`  [${i.level}] ${i.code}：${i.msg}`)
  return L.join('\n')
}
