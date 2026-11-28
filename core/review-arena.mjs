/**
 * 书梦 · 红蓝对抗审稿（review arena）
 * ============================================================
 * 吸收自 fiction-polish-distill 的「红蓝对抗审稿」**方法**（未收录其原文；付费网关与示范正文一律不收）。
 * 原方法的骨架是：红队挑刺 → 蓝队逐条辩护 → 裁决。这里把它做成**可机械判定**的三件事：
 *
 *   ① **红队条目必须带 evidence**（出处/引文/章节位置），否则这条不算数（不许凭印象定罪）；
 *   ② **蓝队必须真反驳到点上**：`rebutted` 需要 evidence；空辩护（「我觉得没问题」）一律记 unresolved；
 *   ③ **裁决只认三种**：`confirmed`（有问题）/ `rebutted`（驳倒了）/ `unresolved`（谁也没证据）。
 *      只要还有 unresolved，结论**不能**是 accept —— 必须 `escalate` 并且 `pass:null`（交人判）。
 *
 * 为什么要 pass:null：对抗审稿的价值在于「宁可挂起也不自评通过」。把 unresolved 当通过，
 * 等于把红蓝双方的空话洗成绿灯，这是这类工具最常见的假绿。
 */

export const REVIEW_KINDS = Object.freeze(['poison', 'logic', 'character', 'pace'])

const norm = (s) => String(s || '').trim()
const hasEvidence = (x) => norm(x).length >= 4

/**
 * @param {{red?:Array, blue?:Array}} input
 *   red:  [{ id, kind: poison|logic|character|pace, claim, evidence }]
 *   blue: [{ id, rebuttal, evidence }]   // id 指向被反驳的红队条目
 */
export function runReview(input = {}) {
  const red = Array.isArray(input.red) ? input.red : []
  const blue = Array.isArray(input.blue) ? input.blue : []
  if (!red.length && !blue.length) {
    return { applicable: false, reason: '没有对抗条目（红队与蓝队都空）：无从裁决', items: [], verdict: 'skipped', pass: null }
  }

  const byRed = new Map()
  for (const b of blue) {
    const id = norm(b && b.id)
    if (!id) continue
    if (!byRed.has(id)) byRed.set(id, [])
    byRed.get(id).push(b)
  }

  const items = []
  for (const r of red) {
    const id = norm(r && r.id) || `r${items.length + 1}`
    const kind = REVIEW_KINDS.includes(r && r.kind) ? r.kind : 'poison'
    const claim = norm(r && r.claim)
    const rev = byRed.get(id) || []
    /* 蓝队有效反驳 = 有 evidence 且不是空话 */
    const validRebuttal = rev.filter((b) => hasEvidence(b && b.evidence) && norm(b && b.rebuttal).length >= 2)
    let verdict
    let why
    if (!hasEvidence(r && r.evidence)) {
      verdict = 'unresolved'
      why = '红队条目没有 evidence：凭印象定罪，不算数'
    } else if (validRebuttal.length) {
      verdict = 'rebutted'
      why = `蓝队给了 ${validRebuttal.length} 条带证据的反驳`
    } else if (rev.length) {
      verdict = 'unresolved'
      why = '蓝队只有空辩护（缺 evidence），不算驳回'
    } else {
      verdict = 'confirmed'
      why = '红队有证据、蓝队未回应'
    }
    items.push({ id, kind, claim, verdict, why, rebuttals: rev.length, hasEvidence: hasEvidence(r && r.evidence) })
  }

  const confirmed = items.filter((i) => i.verdict === 'confirmed')
  const unresolved = items.filter((i) => i.verdict === 'unresolved')
  const rebutted = items.filter((i) => i.verdict === 'rebutted')
  const verdict = unresolved.length ? 'escalate' : confirmed.length ? 'revise' : 'accept'
  return {
    applicable: true,
    items,
    confirmed: confirmed.map((i) => i.id),
    unresolved: unresolved.map((i) => i.id),
    rebutted: rebutted.map((i) => i.id),
    verdict,
    /* accept 才 pass:true；revise 是「有问题」pass:false；escalate 判不了 → null，绝不当通过 */
    pass: verdict === 'accept' ? true : verdict === 'revise' ? false : null,
  }
}

/** 一行结论，给 CLI / 门复述用 */
export function reviewSummary(r) {
  if (!r || r.applicable === false) return '不适用：没有对抗条目'
  const n = (k) => r.items.filter((i) => i.verdict === k).length
  const base = `${r.items.length} 条对抗：成立 ${n('confirmed')} / 驳回 ${n('rebutted')} / 悬置 ${n('unresolved')}`
  if (r.verdict === 'accept') return `${base} → 通过（全部驳回或无可证条目）`
  if (r.verdict === 'revise') return `${base} → 要改（${r.confirmed.join(', ')}）`
  return `${base} → 交人判（${r.unresolved.join(', ')} 缺证据）`
}
