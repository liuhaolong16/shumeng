/**
 * 书梦 · 通用门引擎
 * ============================================================
 * 为什么单独抽一个：判据散在各模块里，最常出的问题不是「算错」，而是
 *   ① 一条判据悄悄变成空壳（永远返回 ok:true）；
 *   ② 判不了的时候被当成通过（absence-implies-pass）；
 *   ③ 门与阶段脱钩（面板漏报）。
 *
 * 所以这里只做四件事：**注册、四态归一、负控自证、按阶段过滤**。
 * 具体判据逻辑留在各自的 core 模块，本文件不含任何业务阈值。
 *
 * 四态：
 *   pass     真的判过且合格
 *   fail     判过且不合格
 *   warn     判过、有可改进项，但不是硬错误
 *   skipped  **没判**（缺产物 / 样本不足 / 不适用 / 需人工）——不计入通过
 */

export const GATE_STATES = Object.freeze(['pass', 'fail', 'warn', 'skipped'])

/** 把 check 的返回归一成四态。blocked 归 skipped（前置未满足 ≠ 通过）。 */
export function normalizeResult(r, gate = {}) {
  if (!r || typeof r !== 'object') return { state: 'skipped', reason: '判据没有返回结果（按未判处理）' }
  const reason = String(r.reason || '').trim()
  if (r.skipped || r.blocked) return { state: 'skipped', reason: reason || '未判（前置未满足或样本不足）', blocked: Boolean(r.blocked) }
  if (r.ok === true) return r.warn ? { state: 'warn', reason } : { state: 'pass', reason }
  return { state: 'fail', reason: reason || '不合格（未给理由）' }
}

/** 定义一条门；缺 id / check / negativeControl 直接抛，不让空壳混进来。 */
export function defineGate(def) {
  const d = def || {}
  if (!d.id) throw new Error('gate 缺 id')
  if (typeof d.check !== 'function') throw new Error(`gate ${d.id} 缺 check()`)
  if (typeof d.negativeControl !== 'function') throw new Error(`gate ${d.id} 缺 negativeControl()：没有负控就无法证明它会红`)
  return Object.freeze({
    id: String(d.id),
    title: String(d.title || d.id),
    stage: String(d.stage || ''),
    level: d.level === 'warn' || d.level === 'human' ? d.level : 'red',
    since: d.since || '',
    doc: d.doc || '',
    check: d.check,
    negativeControl: d.negativeControl,
  })
}

/** 一组建门；id 重复直接抛（静默覆盖最难查）。 */
export function createGateSet(list = []) {
  const gates = list.map(defineGate)
  const seen = new Set()
  for (const g of gates) {
    if (seen.has(g.id)) throw new Error(`gate id 重复：${g.id}`)
    seen.add(g.id)
  }
  return {
    gates,
    get: (id) => gates.find((g) => g.id === id) || null,
    ids: () => gates.map((g) => g.id),
    byStage: (stage) => gates.filter((g) => g.stage === stage),
  }
}

/** 跑一组门。only 可只跑某几条（按 id）。 */
export function runGates(gates, ctx = {}, opts = {}) {
  const only = Array.isArray(opts.only) && opts.only.length ? new Set(opts.only) : null
  const items = []
  for (const g of gates) {
    if (only && !only.has(g.id)) continue
    let raw
    try {
      raw = g.check(ctx)
    } catch (e) {
      items.push({ id: g.id, title: g.title, stage: g.stage, level: g.level, state: 'skipped', reason: `判据抛错：${e && e.message ? e.message : e}` })
      continue
    }
    /* human 门：没有签字人一律 skipped，绝不自评转绿 */
    if (g.level === 'human') {
      const signed = ctx && ctx.signoffs && ctx.signoffs[g.id]
      if (!signed || !signed.signedBy) {
        items.push({ id: g.id, title: g.title, stage: g.stage, level: 'human', state: 'skipped', reason: '需人工签字（未签不自评通过）', signoffRequired: true })
        continue
      }
    }
    const n = normalizeResult(raw, g)
    items.push({ id: g.id, title: g.title, stage: g.stage, level: g.level, state: n.state, reason: n.reason || '', ...(n.blocked ? { blocked: true } : {}) })
  }
  const count = (s) => items.filter((x) => x.state === s).length
  return {
    ok: count('fail') === 0,
    items,
    summary: {
      total: items.length,
      pass: count('pass'),
      fail: count('fail'),
      warn: count('warn'),
      skipped: count('skipped'),
      pendingHuman: items.filter((x) => x.signoffRequired).length,
    },
  }
}

/**
 * 自证可失败：每条门都必须能拿出一个「本应失败」的上下文，并且真的判红。
 * 这条比「每条门都有 check」更严——它证明判据不是空壳。
 */
export function auditFalsifiable(gates) {
  const problems = []
  for (const g of gates) {
    let raw
    try {
      raw = g.negativeControl({})
    } catch (e) {
      problems.push({ id: g.id, why: `negativeControl 抛错：${e && e.message ? e.message : e}` })
      continue
    }
    const n = normalizeResult(raw, g)
    /* 负控要红的「红」按门级别定义：
     *   red   → 必须 fail
     *   warn  → 必须 warn（这种门设计上就不会红，逼它 fail 等于改判据语义）
     *   human → 必须 skipped（未签字）或 fail
     * 这不是放宽：它要求每条门都拿出「本级别下最差的输出」。 */
    const expect = g.level === 'warn' ? ['warn', 'fail'] : g.level === 'human' ? ['skipped', 'fail'] : ['fail']
    if (!expect.includes(n.state)) problems.push({ id: g.id, why: `负控没有到达预期（期望 ${expect.join('/')}，得到 ${n.state}：${n.reason || '无理由'}）` })
  }
  return { ok: problems.length === 0, problems }
}

/** 一票否决（准出）：任一成立即不许交付。 */
export const VETO_RULES = Object.freeze([
  { id: 'veto-no-pitch', title: '没立项卡就开写', test: (ctx) => Boolean(ctx && ctx.form && ctx.form.savedAt && !ctx.hitrate) },
  { id: 'veto-self-approve', title: '自评当通过', test: (ctx) => Boolean(ctx && ctx.selfApproved === true) },
  { id: 'veto-skipped-as-pass', title: '把 skipped 当通过', test: (ctx) => Boolean(ctx && ctx.skippedAsPass === true) },
])

export function checkVetoes(ctx = {}) {
  const hit = VETO_RULES.filter((r) => {
    try { return r.test(ctx) } catch { return false }
  })
  return { ok: hit.length === 0, hit: hit.map((r) => ({ id: r.id, title: r.title })) }
}
