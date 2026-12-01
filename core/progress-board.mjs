/**
 * 进度看板（0.4.1）
 * ==================================================================
 * 补的是「长期跟进」这一段：书梦原来是 stateless 的判据机，能判一章、判一本书，
 * 但没有「这本书写到哪了、下次该先干什么、这一轮复盘要复查什么」的产物。
 *
 * 定位：
 *   · 书梦**只产文件**（PROGRESS.md + 机读 board）。定时与跨会话记忆归宿主（goal / handoff 账本），
 *     不把持久状态塞进零依赖包——这是分工，不是省事。
 *   · 字数口径**不是新的一套**：与插件 `lib/contracts.mjs` 的 `stripMarkup` + `pureCount` 逐字符一致，
 *     由 `test/progress-board.test.mjs` 与插件侧对拍（跨仓一致性由门守，不靠人记）。
 *
 * 判据（每条都能红）：
 *   · 无 chapters/ 或无 outline.json → status='skipped'（不是 pass）
 *   · 章号跳号 → 缺的章进 chapters[].status='missing' 与 nextSteps
 *   · 大纲有、正文没有 → 'pending'
 *   · 伏笔逾期（plannedPayoffAt < 最新章）与临近到期（≤ 最新章+lookahead）分开列
 */
import fs from 'node:fs'
import path from 'node:path'

export const PROGRESS_SCHEMA = 1
export const REVIEW_ITEMS = ['伏笔逾期', '线索未收', '角色缺席', '缺章跳号']
export const ABSENT_SPAN_DEFAULT = 5

/** 与插件 lib/contracts.mjs 的 stripMarkup 同规则（去注释 / 代码块 / 标题行 / 「本章完」） */
export function stripMarkup(s) {
  return String(s ?? '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/```[\s\S]*?```/g, '')
    .replace(/^#{1,6}\s.*$/gm, '')
    .replace(/^[ \t]*第\s*\d+\s*章\s*完[。.．!！]?[ \t]*$/gm, '')
    .replace(/^[ \t]*[（(]?本章完[)）]?[。.．!！]?[ \t]*$/gm, '')
}

/** 纯字数：只数汉字 / 字母 / 数字（去标点空白）。插件侧口径，逐字符一致 */
export function pureCount(s) {
  return stripMarkup(s).replace(/[^\u4e00-\u9fa5a-zA-Z0-9]/g, '').length
}

const readJson = (p) => {
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, ''))
  } catch {
    return null
  }
}

const listChapters = (dir) => {
  const d = path.join(dir, 'chapters')
  let files = []
  try {
    files = fs.readdirSync(d).filter((f) => /^ch\d+\.md$/.test(f))
  } catch {
    return []
  }
  return files
    .map((f) => ({ no: Number((f.match(/\d+/) || [0])[0]), file: path.join(d, f) }))
    .sort((a, b) => a.no - b.no)
}

const readCharNames = (dir) => {
  const d = path.join(dir, 'characters')
  let files = []
  try {
    files = fs.readdirSync(d).filter((f) => f.endsWith('.json'))
  } catch {
    return []
  }
  const out = []
  for (const f of files) {
    const c = readJson(path.join(d, f))
    const name = String(c?.name || path.basename(f, '.json')).trim()
    if (!name) continue
    out.push({ name, aliases: Array.isArray(c?.aliases) ? c.aliases.map(String) : [] })
  }
  return out
}

/**
 * @param {object} o
 * @param {string} o.dir 书目录
 * @param {number} [o.lookahead] 临近到期提前几章（默认 2）
 * @param {number} [o.absentSpan] 角色连续几章没出现算缺席（默认 5）
 */
export function buildProgressBoard({ dir, lookahead = 2, absentSpan = ABSENT_SPAN_DEFAULT } = {}) {
  const root = String(dir || '')
  const outline = readJson(path.join(root, 'outline.json'))
  const chapters = listChapters(root)
  if (!outline) return { schema: PROGRESS_SCHEMA, status: 'skipped', reason: '没有 outline.json：无从判断规划章数与进度' }
  if (!chapters.length) return { schema: PROGRESS_SCHEMA, status: 'skipped', reason: '没有 chapters/chNNN.md：没有正文可比' }

  const planned = Array.isArray(outline.chapters) ? outline.chapters : []
  const plannedByNo = new Map(planned.map((c) => [Number(c.no), c]))
  const maxNo = Math.max(...chapters.map((c) => c.no))
  const written = new Map()

  for (const ch of chapters) {
    let text = ''
    try {
      text = fs.readFileSync(ch.file, 'utf8').replace(/^\uFEFF/, '')
    } catch {
      continue
    }
    const rows = text.split(/\r?\n/).filter((l) => l.trim() && !/^#{1,6}\s/.test(l) && !/^<!--/.test(l))
    written.set(ch.no, {
      no: ch.no,
      title: String(plannedByNo.get(ch.no)?.title || ''),
      chars: stripMarkup(text).replace(/\s/g, '').length,
      pureChars: pureCount(text),
      paragraphs: rows.length,
      status: 'ok',
    })
  }

  /* 章状态：ok / missing（1..maxNo 里缺）/ pending（大纲有、正文没有） */
  const chapterRows = []
  for (let no = 1; no <= maxNo; no++) {
    if (written.has(no)) chapterRows.push(written.get(no))
    else chapterRows.push({ no, title: String(plannedByNo.get(no)?.title || ''), chars: 0, pureChars: 0, paragraphs: 0, status: 'missing' })
  }
  for (const c of planned) {
    const no = Number(c.no)
    if (no > maxNo) chapterRows.push({ no, title: String(c.title || ''), chars: 0, pureChars: 0, paragraphs: 0, status: 'pending' })
  }
  chapterRows.sort((a, b) => a.no - b.no)

  const okRows = chapterRows.filter((r) => r.status === 'ok')
  const totals = {
    written: okRows.length,
    missing: chapterRows.filter((r) => r.status === 'missing').length,
    pending: chapterRows.filter((r) => r.status === 'pending').length,
    targetChapters: planned.length || maxNo,
    chars: okRows.reduce((s, r) => s + r.chars, 0),
    pureChars: okRows.reduce((s, r) => s + r.pureChars, 0),
    avgPurePerChapter: okRows.length ? Math.round(okRows.reduce((s, r) => s + r.pureChars, 0) / okRows.length) : 0,
    latest: maxNo,
  }

  /* 伏笔：逾期 / 临期（与插件 chapter-foreshadow 同口径） */
  const clues = readJson(path.join(root, 'clues_foreshadow.json'))
  const fsList = Array.isArray(clues?.foreshadows) ? clues.foreshadows : []
  const openF = fsList.filter((f) => f && String(f.state || '') !== '已回收' && Number(f.plannedPayoffAt) > 0)
  const overdue = openF.filter((f) => Number(f.plannedPayoffAt) < maxNo)
  const nearDue = openF.filter((f) => Number(f.plannedPayoffAt) >= maxNo && Number(f.plannedPayoffAt) <= maxNo + lookahead)
  const clueRows = Array.isArray(clues?.clues) ? clues.clues : []
  const openClues = clueRows.filter((c) => c && String(c.state || '') !== '已收回' && String(c.state || '') !== '已收')

  /* 角色缺席：卡里有，最近 absentSpan 章正文里一次没出现 */
  const names = readCharNames(root)
  const recentFrom = Math.max(1, maxNo - absentSpan + 1)
  const recentText = [...written.entries()]
    .filter(([no]) => no >= recentFrom)
    .map(([, r]) => {
      try {
        return fs.readFileSync(path.join(root, 'chapters', `ch${String(r.no).padStart(3, '0')}.md`), 'utf8')
      } catch {
        return ''
      }
    })
    .join('\n')
  const absent = names
    .filter((c) => !recentText.includes(c.name) && !c.aliases.some((a) => a && recentText.includes(a)))
    .map((c) => c.name)

  /* 下一步：可执行的第一步，不是愿望 */
  const nextSteps = []
  const firstMissing = chapterRows.find((r) => r.status === 'missing')
  if (firstMissing) nextSteps.push({ order: nextSteps.length + 1, what: `补第 ${firstMissing.no} 章（正文缺，大纲有）`, why: '章号跳号会让后续台账与对账全部错位' })
  if (overdue.length) nextSteps.push({ order: nextSteps.length + 1, what: `处理逾期伏笔：${overdue.map((f) => f.id).join('、')}`, why: '已过预定回收章仍未收，越拖越难圆' })
  const nextPending = chapterRows.find((r) => r.status === 'pending' && r.no === maxNo + 1)
  if (nextPending) nextSteps.push({ order: nextSteps.length + 1, what: `写第 ${nextPending.no} 章${nextPending.title ? `「${nextPending.title}」` : ''}`, why: '紧接最新章，保持更新节奏' })
  if (absent.length) nextSteps.push({ order: nextSteps.length + 1, what: `让 ${absent.slice(0, 3).join('、')} 出现在最近几章`, why: `连续 ${absentSpan} 章没露面，读者会忘记他们` })
  if (!nextSteps.length) nextSteps.push({ order: 1, what: '按大纲继续写下一章', why: '没有缺章、没有逾期伏笔、没有缺席角色' })

  /* 复盘清单：四项固定，每项带结论（0 也显形） */
  const reviewChecklist = [
    { item: REVIEW_ITEMS[0], count: overdue.length, hint: overdue.length ? overdue.map((f) => `${f.id}（预定第 ${f.plannedPayoffAt} 章）`).join('、') : '无逾期' },
    { item: REVIEW_ITEMS[1], count: openClues.length, hint: openClues.length ? openClues.slice(0, 5).map((c) => `${c.name || c.id}（${c.kind || '未标'}）`).join('、') : '无线索未收' },
    { item: REVIEW_ITEMS[2], count: absent.length, hint: absent.length ? absent.slice(0, 5).join('、') : '无缺席' },
    { item: REVIEW_ITEMS[3], count: totals.missing, hint: totals.missing ? `缺 ${chapterRows.filter((r) => r.status === 'missing').map((r) => r.no).join('、')} 章` : '无缺章' },
  ]

  return {
    schema: PROGRESS_SCHEMA,
    status: 'ok',
    book: path.basename(root),
    mainline: String(outline.mainline || ''),
    totals,
    chapters: chapterRows,
    foreshadows: {
      open: openF.length,
      overdue: overdue.map((f) => ({ id: f.id, plannedPayoffAt: Number(f.plannedPayoffAt) })),
      nearDue: nearDue.map((f) => ({ id: f.id, plannedPayoffAt: Number(f.plannedPayoffAt) })),
    },
    threads: { open: openClues.length, closed: Math.max(0, clueRows.length - openClues.length) },
    absentChars: absent,
    nextSteps,
    reviewChecklist,
  }
}

/** 人读看板（写进 PROGRESS.md） */
export function renderProgressMarkdown(board = {}) {
  if (board.status !== 'ok') return `# 进度看板\n\n⚠ SKIPPED：${board.reason || '判不了'}（不算通过）\n`
  const t = board.totals
  const L = []
  L.push(`# 进度看板 · ${board.book || ''}`)
  L.push('')
  L.push(`- 已写 **${t.written}** 章 / 规划 ${t.targetChapters} 章（缺 ${t.missing}、待写 ${t.pending}）`)
  L.push(`- 累计纯字 **${t.pureChars}**（去标点口径）｜章均 ${t.avgPurePerChapter} 字`)
  L.push(`- 最新章：第 ${t.latest} 章`)
  if (board.mainline) L.push(`- 主线：${board.mainline}`)
  L.push('')
  L.push('## 下一步（按顺序，做掉第一条再往下）')
  for (const s of board.nextSteps) L.push(`${s.order}. **${s.what}** —— ${s.why}`)
  L.push('')
  L.push('## 这一轮复盘要复查的')
  L.push('| 项 | 数量 | 明细 |')
  L.push('|---|---|---|')
  for (const r of board.reviewChecklist) L.push(`| ${r.item} | ${r.count} | ${r.hint} |`)
  L.push('')
  L.push('## 章节')
  L.push('| 章 | 标题 | 状态 | 纯字 |')
  L.push('|---|---|---|---|')
  const mark = { ok: '✅', missing: '❌ 缺', pending: '· 待写' }
  for (const c of board.chapters.slice(-20)) L.push(`| ${c.no} | ${c.title || '—'} | ${mark[c.status]} | ${c.pureChars} |`)
  L.push('')
  L.push('> 字数口径：去标点净字数（与宿主 `chapterStats` 同规则）。本文件由 `shumeng progress --write` 生成，可反复重生成。')
  return L.join('\n') + '\n'
}
