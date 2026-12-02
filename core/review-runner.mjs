/**
 * 审查执行器（v3 · 0.6.0）
 * ==================================================================
 * v2 只有 `review-contract`（写提示词）。真正跑起来缺三件：
 *   ① 下一步该派谁（顺序 + 前置）
 *   ② 子 agent 回执怎么解析成结构化（自由文本 → verdict / issues / reworkChapters）
 *   ③ 打回之后**必须从卷审重跑**，这条得被状态机记住，不能靠人记
 *
 * 边界（这是设计，不是偷懒）：书梦**不 spawn 任何 agent**——零依赖、断网可用的包不越权起进程。
 * 它只产「派发指令 + 回执契约 + 状态迁移」，`spawn_teammate` 由宿主执行。
 *
 * 判据：
 *   · 解析不出 verdict → `skipped`（**绝不默认 pass**）
 *   · 打回却没给 reworkChapters → `fail`（不知道改哪章等于没打回）
 *   · 读者连续 5 轮仍有 P0 → 硬闸 `blocked`
 *   · 同卷回改 ≥3 次 → 硬闸 `blocked`
 */

export const REVIEW_SCHEMA = 1
export const REVIEW_KINDS_P9 = ['volume', 'full', 'reader', 'regression']
export const REVIEW_LOOP_LIMITS = { maxReaderRounds: 5, maxReworkPerVolume: 3 }

export const KIND_META = {
  volume: { role: '写作专家（旁观者）', noteBooks: ['书梦', '本卷卷纲', '故事简介', '路由器'], judge: '衔接/连贯/完整/吸引力/主题兑现/伏笔回收/人物成长/文面' },
  full: { role: '写作专家（全书）', noteBooks: ['书梦', '细纲', '路由器'], judge: '全书质量/完成度/线索与伏笔回收/是否返工' },
  reader: { role: '读者', noteBooks: ['只投正文', '不投设定与技能'], judge: '读起来怎样：感想与建议（不看答案）' },
  regression: { role: '写作专家（回归）', noteBooks: ['书梦', '改动章节的原章纲', '路由器'], judge: '改坏没改坏：已通过项是否被破坏' },
}

/** verdict 三态 + 一个显形的 skipped */
export const VERDICTS = ['pass', 'rework', 'skipped']

/**
 * 下一步该做什么。读 state（pipeline-state），返回派发指令或硬闸。
 * @param {{state:object, volumeNo?:number, chapterNo?:number}} o
 */
export function nextReviewAction({ state = {}, volumeNo, chapterNo } = {}) {
  const s = state || {}
  const rework = Number(s.reworkCount) || 0
  const rounds = Number(s.readerRound) || 0
  if (rework >= REVIEW_LOOP_LIMITS.maxReworkPerVolume) {
    return { blocked: true, code: 'rework-limit', reason: `同一卷已回改 ${rework} 次（上限 ${REVIEW_LOOP_LIMITS.maxReworkPerVolume}），停下交人` }
  }
  if (rounds >= REVIEW_LOOP_LIMITS.maxReaderRounds && Number(s.readerP0) > 0) {
    return { blocked: true, code: 'reader-limit', reason: `读者已 ${rounds} 轮仍有 P0，停下交人` }
  }

  let kind
  if (s.stage === 'chapter' || s.stage === 'volume') kind = 'volume'
  else if (s.stage === 'full' || s.stage === 'deliver') kind = 'reader'
  else if (s.stage === 'reader-changed') kind = 'regression'
  else if (s.stage === 'regression-pass') kind = 'reader'
  else kind = 'volume'

  const meta = KIND_META[kind]
  return {
    blocked: false,
    kind,
    role: meta.role,
    inject: meta.noteBooks,
    judge: meta.judge,
    volumeNo: volumeNo ?? s.volumeNo ?? null,
    chapterNo: chapterNo ?? s.chapterNo ?? null,
    /* 宿主照抄这段去 spawn；书梦只负责把它拼对 */
    dispatch: [
      `角色：${meta.role}`,
      `只注入：${meta.noteBooks.join(' / ')}`,
      `要判：${meta.judge}`,
      `返回格式：verdict=pass|rework|skipped；issues=[{where,what,fix,level:P0|P1|P2}]；reworkChapters=[章号]`,
      kind === 'reader' ? '注意：读者不给设定，不许提示"应该怎么写"' : '注意：不许自评通过（审查者与写作者不是同一个 agent）',
    ].join('\n'),
  }
}

/**
 * 解析子 agent 的自由文本回执。
 * @returns {{ok:boolean, status:'parsed'|'skipped', verdict?:string, issues?:Array, reworkChapters?:number[], reason?:string}}
 */
export function parseReviewReply(kind, text = '') {
  const raw = String(text || '')
  if (!raw.trim()) return { ok: false, status: 'skipped', reason: '回执为空（空输出按失败处理，不许当通过）', issues: [], reworkChapters: [] }
  if (!REVIEW_KINDS_P9.includes(kind)) return { ok: false, status: 'skipped', reason: `未知 kind：${kind}`, issues: [], reworkChapters: [] }

  const m = raw.match(/verdict\s*[:=：]\s*(pass|rework|skipped)/i) || raw.match(/\b(pass|rework)\b/i)
  if (!m) return { ok: false, status: 'skipped', reason: '解析不出 verdict（回执没按契约写）', issues: [], reworkChapters: [] }
  const verdict = m[1].toLowerCase()

  const reworkChapters = []
  const rc = raw.match(/reworkChapters\s*[:=：]\s*\[?([\d,\s、]+)\]?/i)
  if (rc) for (const n of rc[1].split(/[,\s、]+/)) if (n && !Number.isNaN(Number(n))) reworkChapters.push(Number(n))

  const issues = []
  const re = /[-*]\s*(P[0-2])?\s*([^：:\n]{2,40})[：:]\s*([^\n]{2,240})/g
  let x
  while ((x = re.exec(raw)) !== null) {
    if (issues.length >= 20) break
    issues.push({ level: x[1] || 'P2', where: x[2].trim(), what: x[3].trim() })
  }

  const p0 = issues.filter((i) => i.level === 'P0').length
  const p1 = issues.filter((i) => i.level === 'P1').length
  if (verdict === 'rework' && reworkChapters.length === 0) {
    return { ok: false, status: 'skipped', verdict, reason: '判 rework 却没给 reworkChapters：不知道改哪章等于没打回', issues, reworkChapters, p0, p1 }
  }
  return { ok: true, status: 'parsed', verdict, issues, reworkChapters, p0, p1 }
}

/**
 * 回执 → 新状态 + 「必须从哪重跑」。
 * @returns {{state:object, mustRestartFrom:string|null, blocked?:object}}
 */
export function applyReviewResult(state = {}, kind, receipt = {}) {
  const s = { ...state }
  const v = receipt.verdict

  if (kind === 'reader') {
    s.stage = 'full'
    s.readerRound = (Number(s.readerRound) || 0) + 1
    s.readerP0 = Number(receipt.p0) || 0
    if (v === 'pass' && !s.readerP0) {
      s.stage = 'deliver'
      return { state: s, mustRestartFrom: null }
    }
    return { state: s, mustRestartFrom: 'reader', note: '主 agent 改稿后先跑 regression，再交给读者' }
  }

  if (kind === 'regression') {
    s.stage = v === 'pass' ? 'regression-pass' : 'chapter'
    s.reworkCount = v === 'pass' ? s.reworkCount : (Number(s.reworkCount) || 0) + 1
    return { state: s, mustRestartFrom: v === 'pass' ? null : 'volume' }
  }

  if (v === 'pass') {
    if (kind === 'volume') { s.stage = 'chapter'; s.reworkCount = 0; s.lastDone = `第 ${s.volumeNo || '?'} 卷卷审通过` }
    else { s.stage = 'reader'; s.lastDone = '全文审通过' }
    return { state: s, mustRestartFrom: null }
  }

  /* rework：改写指定章 → **从卷审重跑**（这条最容易漏，所以写进状态） */
  s.stage = 'chapter'
  s.reworkCount = (Number(s.reworkCount) || 0) + 1
  s.reworkChapters = receipt.reworkChapters || []
  s.lastDone = `被打回：第 ${(s.reworkChapters || []).join('/')} 章`
  const blocked = s.reworkCount >= REVIEW_LOOP_LIMITS.maxReworkPerVolume
    ? { code: 'rework-limit', reason: `同卷回改已达 ${s.reworkCount} 次，停下交人` }
    : undefined
  return { state: s, mustRestartFrom: 'volume', blocked }
}

/** 人读：把派发指令渲染成可直接贴给 spawn 的一段 */
export function renderDispatch(action = {}) {
  if (action.blocked) return `⛔ 硬闸（${action.code}）：${action.reason}`
  const L = [`【派发 ${action.kind} 审查】`, `角色：${action.role}`, `只注入：${(action.inject || []).join(' / ')}`, `要判：${action.judge}`, '返回契约：']
  L.push('  verdict: pass|rework|skipped')
  L.push('  issues: [{level:P0|P1|P2, where, what, fix}]')
  L.push('  reworkChapters: [章号]（verdict=rework 时**必填**）')
  L.push('')
  L.push(action.dispatch || '')
  return L.join('\n')
}
