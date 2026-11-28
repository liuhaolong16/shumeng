/**
 * 书梦 · 立项命中率（15 维加权 + 否决/天花板 + 势能）
 * ============================================================
 * 出处：novel-engine `references/27-hit-rate-model.md` §二/§三（已逐字实读）。
 * 权重与门槛在 `data/hitrate.json`，本文件不写死任何分数。
 *
 * 三条防自欺规则（原文照搬，不改语义）：
 *   ① 单维满分超过 3 项 → 全部下调一档（人是会给自己放水的）；
 *   ② 否决项任一为 0 → 总分封顶 59；
 *   ③ 天花板项 ≤2 → 总分封顶 74。
 *
 * 本文件**不替人打分**：`check: 'human'` 的维度只记录「待人工」，
 * 没填就是 pendingHuman，不会按 0 分算进总分冒充结论。
 */

import fs from 'node:fs'

let _model = null

/** 读模型（data/hitrate.json）。允许传自定义 model 做 A/B。 */
export function loadHitrateModel(model = null) {
  if (model) return model
  if (!_model) _model = JSON.parse(fs.readFileSync(new URL('../data/hitrate.json', import.meta.url), 'utf8').replace(/^\uFEFF/, ''))
  return _model
}

/** 模型自检：权重必须合计 100，否则总分不可比。 */
export function validateModel(model = loadHitrateModel()) {
  const errors = []
  const sum = model.dims.reduce((n, d) => n + d.weight, 0)
  if (sum !== 100) errors.push(`权重合计 ${sum}，必须为 100`)
  const ids = new Set()
  for (const d of model.dims) {
    if (ids.has(d.id)) errors.push(`维度 id 重复：${d.id}`)
    ids.add(d.id)
    if (!Number.isFinite(d.weight) || d.weight <= 0) errors.push(`${d.id} 权重非法`)
    if (!['auto', 'human'].includes(d.check)) errors.push(`${d.id} check 只能是 auto/human`)
  }
  for (const id of model.vetoDims || []) if (!ids.has(id)) errors.push(`否决项 ${id} 不在维度里`)
  for (const id of model.ceilingDims || []) if (!ids.has(id)) errors.push(`天花板项 ${id} 不在维度里`)
  return { ok: errors.length === 0, errors, weightSum: sum }
}

/** 适用性：原文明确写了「什么时候不该用这套」。不适用要显形，不是判死。 */
export function assessApplicability(input = {}, model = loadHitrateModel()) {
  const na = model.notApplicable || {}
  const words = Number(input.words || 0)
  if (na.minWords && words > na.minWords) return { applicable: false, reason: `已写 ${words} 字（>${na.minWords}）：命中率是用来进场的，不是用来返工的，改用数据诊断` }
  const genre = String(input.genre || input.typeId || '')
  if ((na.genres || []).some((g) => genre.includes(g))) return { applicable: false, reason: `题材「${genre}」属文学/实验向：这套模型会把它判死，且不该被判` }
  if ((na.ipTypes || []).includes(String(input.ipType || ''))) return { applicable: false, reason: '单一 IP 同人：D1 与 D14 天然低分，不适用' }
  return { applicable: true, reason: '' }
}

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n))

/** 打分。card 形如 { dims: { D1: 8 | { score, reason } }, words, genre, ipType } */
export function scoreHitrate(card = {}, model = loadHitrateModel()) {
  const scale = Number(model.scale || 10)
  const applicability = assessApplicability(card, model)
  if (!applicability.applicable) {
    return { ok: true, applicable: false, reason: applicability.reason, status: 'not-applicable', total: null, dims: [], pendingHuman: [], weakest: [] }
  }

  const input = card.dims || {}
  const rows = model.dims.map((d) => {
    const raw = input[d.id]
    const obj = typeof raw === 'number' ? { score: raw } : raw && typeof raw === 'object' ? raw : {}
    const has = Number.isFinite(Number(obj.score))
    return {
      id: d.id,
      name: d.name,
      weight: d.weight,
      check: d.check,
      score: has ? clamp(Math.round(Number(obj.score)), 0, scale) : null,
      reason: String(obj.reason || '').trim(),
      provided: has,
      zero: d.zero,
      full: d.full,
    }
  })

  const provided = rows.filter((r) => r.provided)
  const pendingHuman = rows.filter((r) => r.check === 'human' && !r.provided).map((r) => r.id)
  const missingAuto = rows.filter((r) => r.check === 'auto' && !r.provided).map((r) => r.id)
  const missingReasons = provided.filter((r) => r.score < scale && !r.reason).map((r) => r.id)

  /* ① 防自欺：满分项超过阈值 → 全部下调一档 */
  const fullCount = provided.filter((r) => r.score === scale).length
  const penalize = fullCount > Number((model.selfDeception || {}).fullScoreCountMax || 3)
  const penalty = Number((model.selfDeception || {}).penaltyPerDim || 1)
  const adj = (r) => (r.score == null ? 0 : penalize ? clamp(r.score - penalty, 0, scale) : r.score)

  const rawTotal = rows.reduce((n, r) => n + (adj(r) / scale) * r.weight, 0)
  let total = rawTotal
  const caps = { veto: false, ceiling: false, applied: null }
  /* ② 否决项为 0 → 封顶 */
  for (const id of model.vetoDims || []) {
    const r = rows.find((x) => x.id === id)
    if (r && r.provided && adj(r) === 0) {
      caps.veto = true
      total = Math.min(total, Number(model.caps.veto))
    }
  }
  /* ③ 天花板项 ≤2 → 封顶 */
  for (const id of model.ceilingDims || []) {
    const r = rows.find((x) => x.id === id)
    if (r && r.provided && adj(r) <= 2) {
      caps.ceiling = true
      total = Math.min(total, Number(model.caps.ceiling))
    }
  }
  if (caps.veto) caps.applied = 'veto'
  else if (caps.ceiling) caps.applied = 'ceiling'

  const t = model.thresholds
  let status = 'incomplete'
  let statusText = ''
  if (missingAuto.length || provided.length === 0) {
    status = 'incomplete'
    statusText = `还有维度没打分（auto 缺：${missingAuto.join(', ') || '无'}；human 待填：${pendingHuman.join(', ') || '无'}）`
  } else if (total >= t.go) {
    status = 'go'
    statusText = `${total.toFixed(1)} ≥ ${t.go}：可开工`
  } else if (total >= t.fix) {
    status = 'fix'
    statusText = `${total.toFixed(1)}：补最弱两维再开工`
  } else if (total >= t.restructure) {
    status = 'restructure'
    statusText = `${total.toFixed(1)}：重构选题，不进正文`
  } else {
    status = 'change'
    statusText = `${total.toFixed(1)} < ${t.restructure}：换题`
  }
  if (caps.applied) statusText += `（已被${caps.veto ? '否决项' : '天花板项'}封顶）`

  /* 最弱两维：按「缺口 × 权重」排，不是按裸分排 */
  const weakest = provided
    .slice()
    .sort((a, b) => (scale - adj(b)) * b.weight - (scale - adj(a)) * a.weight)
    .slice(0, 2)
    .map((r) => ({
      id: r.id,
      name: r.name,
      score: adj(r),
      action: `目标：${r.full}；当前：${r.zero}`,
    }))

  const notes = []
  if (penalize) notes.push(`单维满分 ${fullCount} 项（>${(model.selfDeception || {}).fullScoreCountMax || 3}）：已全部下调 ${penalty} 档（防自欺）`)
  if (missingReasons.length) notes.push(`这些维度没写扣分理由，按纪律要补：${missingReasons.join(', ')}`)
  if (pendingHuman.length) notes.push(`人工维度未填：${pendingHuman.join(', ')}（不计入 auto 分，也不算通过）`)

  return {
    ok: true,
    applicable: true,
    complete: missingAuto.length === 0,
    total: Number(total.toFixed(1)),
    rawTotal: Number(rawTotal.toFixed(1)),
    status,
    statusText,
    caps,
    penalize,
    dims: rows.map((r) => ({ ...r, effective: r.provided ? adj(r) : null, contribution: r.provided ? Number(((adj(r) / scale) * r.weight).toFixed(2)) : 0 })),
    pendingHuman,
    missingAuto,
    missingReasons,
    weakest,
    notes,
  }
}

/* ─────────────────────────── 势能曲线 ─────────────────────────── */

/** 三个跃升点：第 3 章末 / 第 1 卷末 / 第 2 卷末。缺卷信息就显形 skipped。 */
export function checkMomentum(outline = {}) {
  const chapters = Array.isArray(outline.chapters) ? outline.chapters : []
  const acts = Array.isArray(outline.acts) ? outline.acts : []
  const items = []
  if (!chapters.length) return { ok: false, items: [{ id: 'momentum-no-outline', state: 'skipped', reason: '还没有大纲' }] }

  const ch3 = chapters.find((c) => Number(c.no) === 3)
  if (!ch3) {
    items.push({ id: 'momentum-leap1', state: 'skipped', reason: '还没有第 3 章：第一跃升点无法判定' })
  } else {
    const paid = (ch3.payoffForeshadowIds || []).length > 0
    const strong = Number(ch3.intensity || 0) >= 8
    const text = /兑现|反转|打脸|摊牌|翻盘/.test(String(ch3.summary || ''))
    if (paid || strong || text) items.push({ id: 'momentum-leap1', state: 'pass', reason: '第 3 章末有完整兑现' })
    else items.push({ id: 'momentum-leap1', state: 'warn', reason: '第 3 章末看不出完整兑现：前 3 章无兑现 → 完读断崖' })
  }

  const leap = (idx, id, label) => {
    const act = acts[idx]
    if (!act) return items.push({ id, state: 'skipped', reason: `没有第 ${idx + 1} 卷：${label}无法判定` })
    const end = Number(act.to)
    const ch = chapters.find((c) => Number(c.no) === end)
    if (!ch) return items.push({ id, state: 'skipped', reason: `第 ${idx + 1} 卷末（第 ${end} 章）还没写` })
    const strong = Number(ch.intensity || 0) >= 8 || /质变|规则|旧秩序|改写/.test(String(ch.summary || ''))
    items.push(strong
      ? { id, state: 'pass', reason: `${label}有质变信号` }
      : { id, state: 'warn', reason: `${label}只有「打赢一场」而没有质变：追更会掉一半` })
  }
  leap(0, 'momentum-leap2', '第 1 卷末')
  leap(1, 'momentum-leap3', '第 2 卷末')

  /* 反模式判不了机器：给可照做的判法，不冒充通过 */
  items.push({
    id: 'momentum-spin',
    state: 'manual',
    reason: '原地打转三种（换地图不换矛盾 / 换敌人不换层级 / 换能力不换处境）：把最近 10 章主角处境写一句话，与 30 章前那句比，几乎一样就是在打转',
  })
  return { ok: items.every((i) => i.state !== 'warn'), items }
}
