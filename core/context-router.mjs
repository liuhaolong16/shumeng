/**
 * 书梦 · 小说线 v2 · 上下文路由器
 * ============================================================
 * 解决什么问题：写正文时「把整本书塞进去」——注意力被摊薄、上一章的注入还在、
 * 换卷了还带着上一卷的卷纲。本模块只做一件事：**按任务装配一份最小注入包**，
 * 并显式说明「这一批该丢什么、什么只给指针」。
 *
 * 🔴 三条纪律：
 *   ① 只读不写：不修任何产物文件；标签索引由 buildTagIndex() 现算。
 *   ② 不猜内容：缺件进 missing[]，不拿别的章节顶替。
 *   ③ 超预算先砍场景卡、再砍指针，**不砍章纲与上一章末段**（那是接缝，砍了就断）。
 *
 * 用户口径（写正文时）：
 *   只注入 本章章纲 + 前/后两章章纲（第一章无第0章）+ 本卷卷纲简介 + 故事简介 +
 *   本章章纲标注的人物及其关系边与场景卡 + 上一章正文最后 1000 字；
 *   其余（世界书分模块/细纲/线索明细/其他卷卷纲/更早正文）只给指针，由 AI 按需调取。
 */

import path from 'node:path'
import { readBookArtifacts, bookScale, budgetFor, countText, SHORT_STORY_LIMIT } from './pipeline9.mjs'
import { autonomyChars, renderAutonomyBlock, AUTONOMY_SCOPE } from './autonomy.mjs'
import { readState, renderStateLine } from './pipeline-state.mjs'

/** 「要写东西」的任务集：只有这些任务才给自由度块与进度提醒（别在别处重复写字符串） */
const WRITE_TASKS = new Set(['write-chapter', 'plan-chapter'])

/** 默认预算（字符数）：正文 3000 字的 2 倍，够读也够专注。 */
export const PACK_BUDGET = Object.freeze({
  'write-chapter': 6000,
  'plan-chapter': 4500,
  'plan-volume': 5000,
  'volume-review': 5000,
  'full-review': 5000,
  reader: 20000,
})

/** 每个槽位的取用规则（写死在这里，不散落到提示词里）。 */
export const SLOT_RULES = Object.freeze({
  synopsis: { mode: 'excerpt', chars: 300, why: '全书坐标：类型/受众/文风/结局方向，防跑偏' },
  volumeSynopsis: { mode: 'excerpt', chars: 400, why: '本卷简介：这一段要完成什么' },
  chapterplanSelf: { mode: 'full', chars: 0, why: '本章施工图，一字不改' },
  chapterplanPrev: { mode: 'tail', chars: 200, why: '上一章章纲尾部：接住它的钩子' },
  chapterplanNext: { mode: 'head', chars: 200, why: '下一章章纲开头：别把它的料提前用掉' },
  cast: { mode: 'compress', per: 120, why: '本章出场人物的动机与口吻锚点' },
  relations: { mode: 'edges', why: '只给 cast 之间的关系边' },
  scenes: { mode: 'card', per: 150, max: 3, why: '本章场景的规则与质感' },
  prevTail: { mode: 'tail', chars: 1000, why: '上一章最后 1000 字：语感与动作的接缝' },
})

const clip = (s, n) => {
  const t = String(s || '').replace(/\s+/g, ' ').trim()
  return t.length > n ? t.slice(0, n) + '…' : t
}
const take = (arr) => (Array.isArray(arr) ? arr : [])

function findVolumeFor(volumes, no) {
  return take(volumes).find((v) => Number(no) >= Number(v.from) && Number(no) <= Number(v.to)) || null
}
function findPlan(plans, no) {
  return take(plans).find((c) => Number(c.no) === Number(no)) || null
}

function cardBlock(card) {
  const bits = [
    card.name,
    card.roleType ? `（${card.roleType}）` : '',
    card.goal ? `要：${clip(card.goal, 40)}` : '',
    card.drive ? `驱：${clip(card.drive, 30)}` : '',
    card.style ? `口吻：${clip(card.style, 30)}` : '',
    card.anchor || card.look ? `锚：${clip(card.anchor || card.look, 30)}` : '',
  ].filter(Boolean)
  return clip(bits.join('｜'), SLOT_RULES.cast.per)
}

function sceneCard(wb, name) {
  const scenes = (wb && (wb.scenes || (wb.modules && wb.modules.scenes))) || {}
  const hit = Object.entries(scenes).find(([k]) => k === name || k.startsWith(name) || name.startsWith(k))
  if (!hit) return null
  const [k, v] = hit
  const body = typeof v === 'string' ? v : Object.values(v || {}).join('；')
  return `【${k}】${clip(body, SLOT_RULES.scenes.per)}`
}

/**
 * 装配注入包（只读）。
 * @param {string} dir 书目录
 * @param {{task?:string, no?:number, maxChars?:number, volumeNo?:number, chapters?:Array}} opts
 */
export function buildPack(dir, opts = {}) {
  const task = String(opts.task || 'write-chapter')
  const no = Number(opts.no) || 0
  const art = readBookArtifacts(dir)
  const scale = bookScale(art)
  const plans = (art.chapterPlans && art.chapterPlans.chapters) || []
  const plan = findPlan(plans, no)
  const volume = findVolumeFor(art.volumes || [], no) ||
    (opts.volumeNo ? take(art.volumes).find((v) => Number(v.no) === Number(opts.volumeNo)) : null)

  const missing = []
  const warnings = []
  const inject = []
  const pointers = []

  /* 换章/换卷必须重置的东西——显式列出，防止"上一章的注入还在"。 */
  const reset = [
    '上一批注入留下的章纲（只保留本章这一份）',
    '上一卷的卷纲与卷简介（换卷时必须替换，不许叠加）',
    '更早章节的正文（超过「上一章末 1000 字」的全部丢掉）',
  ]
  const drop = ['outline（全书大纲）', 'detail（全书细纲）', 'volume.others（其他卷卷纲）', 'worldbook.full（世界书全文）']

  /* 读者：只给正文，不给任何设定、大纲、技能、作者意图。 */
  if (task === 'reader') {
    const chapters = take(opts.chapters).length ? opts.chapters : art.chapters
    const text = chapters.map((c) => c.text).join('\n\n')
    return {
      ok: true, task, no, mode: 'reader',
      inject: [{ slot: 'manuscript', chars: countText(text), text }],
      pointers: [], reset: [], drop: ['一切设定/大纲/技能（读者不许看答案）'],
      missing: [], budget: { max: PACK_BUDGET.reader, used: countText(text), over: false, trimmed: [] },
      notes: ['读者只说读感，不评价设定是否自洽——他没看过设定'],
    }
  }

  /* ① 故事简介摘段（全书坐标） */
  if (art.synopsis) {
    const body = [
      art.synopsis.type ? `类型：${art.synopsis.type}` : '',
      art.synopsis.audience ? `受众：${art.synopsis.audience}` : '',
      art.synopsis.style ? `文风：${art.synopsis.style}` : '',
    ].filter(Boolean).join('｜')
    inject.push({
      slot: 'synopsis', chars: SLOT_RULES.synopsis.chars, why: SLOT_RULES.synopsis.why,
      text: `【故事简介】${body}\n${clip(art.synopsis.synopsis || art.synopsis.logline, SLOT_RULES.synopsis.chars)}`,
    })
  } else {
    missing.push('synopsis.json（故事简介缺，正文会失去全书坐标）')
  }

  /* ② 本卷简介（按所属卷注入，短篇由细纲顶上时不强求） */
  if (volume) {
    inject.push({
      slot: 'volumeSynopsis', chars: Math.min(SLOT_RULES.volumeSynopsis.chars, countText(volume.synopsis || '')),
      why: SLOT_RULES.volumeSynopsis.why,
      text: `【第${volume.no || '?'}卷·${volume.title || ''}】${clip(volume.synopsis, SLOT_RULES.volumeSynopsis.chars)}`,
    })
  } else if (scale.total > 0 && scale.total < SHORT_STORY_LIMIT && (art.volumes || []).length <= 1) {
    /* v3：短篇/短故事——卷纲整段跳过，用「细纲·本段」顶上，并显形 volumeMode=skipped（不计 pass） */
    const dn = art.detail && (art.detail[`ch${no}`] || (art.detail.chapters || []).find((c) => Number(c.no) === no))
    inject.push({
      slot: 'volumeSynopsis', chars: 300, why: '短篇无卷：用细纲本段代替卷简介（volumeMode=skipped）',
      text: `【短篇·本段（卷纲已跳过）】${clip((dn && (dn.summary || dn.goal)) || '（细纲本段缺，按章纲写）', 300)}`,
    })
  } else {
    missing.push(`第 ${no} 章所属卷纲（volumes/*.json 未覆盖该章）`)
  }

  /* ③ 章纲：本章全文 + 相邻两章首尾（第一章无第 0 章 → prev 自然缺失） */
  if (plan) {
    const self = [
      `第${plan.no}章 ${plan.title || ''}`,
      plan.summary ? `概要：${plan.summary}` : '',
      plan.goal ? `目标：${plan.goal}` : '',
      plan.conflict ? `冲突：${plan.conflict}` : '',
      plan.turn ? `转折：${plan.turn}` : '',
      plan.hook ? `章末钩子（${plan.hookKind || '未定型'}）：${plan.hook}` : '',
      plan.beats ? `节拍：${plan.beats}` : '',
      plan.spaceTime ? `时空：${plan.spaceTime}` : '',
      plan.intensity ? `强度：${plan.intensity}/10` : '',
      plan.words ? `目标字数：${plan.words}` : '',
      take(plan.scenes).length ? `场景：${plan.scenes.join('、')}` : '',
      take(plan.cast).length ? `出场：${plan.cast.join('、')}` : '',
    ].filter(Boolean).join('\n')
    inject.push({ slot: 'chapterplanSelf', chars: countText(self), why: SLOT_RULES.chapterplanSelf.why, text: self })

    const prev = findPlan(plans, no - 1)
    const next = findPlan(plans, no + 1)
    if (prev) inject.push({
      slot: 'chapterplanPrev', chars: SLOT_RULES.chapterplanPrev.chars, why: SLOT_RULES.chapterplanPrev.why,
      text: `【上一章章纲尾】${clip(prev.summary || prev.hook, SLOT_RULES.chapterplanPrev.chars)}`,
    })
    if (next) inject.push({
      slot: 'chapterplanNext', chars: SLOT_RULES.chapterplanNext.chars, why: SLOT_RULES.chapterplanNext.why,
      text: `【下一章章纲头】${clip(next.summary || next.goal, SLOT_RULES.chapterplanNext.chars)}`,
    })
  } else if (task !== 'plan-chapter') {
    missing.push(`第 ${no} 章的章纲（chapter_plans.json 里没有）`)
  }

  /* ④ 人物卡：只取本章 cast */
  const castNames = take(plan && plan.cast)
  if (castNames.length) {
    const blocks = (art.cards || []).filter((c) => castNames.includes(c.name)).slice(0, 6).map(cardBlock)
    if (blocks.length) inject.push({
      slot: 'cast', chars: blocks.join('').length, why: SLOT_RULES.cast.why,
      text: blocks.map((b) => `· ${b}`).join('\n'),
    })
    const missCast = castNames.filter((n) => !(art.cards || []).some((c) => c.name === n))
    if (missCast.length) missing.push(`人物卡缺：${missCast.join('、')}`)
  } else if (task !== 'plan-chapter') {
    missing.push('本章 cast 标签为空（章纲没标人物，取不到卡）')
  }

  /* ⑤ 关系边：只在本章 cast 之间（不整张关系图） */
  const edges = take(art.relation && art.relation.edges)
    .filter((e) => castNames.includes(e.from_id) && castNames.includes(e.to_id))
    .slice(0, 8)
  if (edges.length) inject.push({
    slot: 'relations', chars: edges.reduce((s, e) => s + String(e.from_id || '').length + String(e.to_id || '').length, 0),
    why: SLOT_RULES.relations.why,
    text: edges.map((e) => `· ${e.from_id} —${e.type || '关系'}→ ${e.to_id}${e.note ? `（${clip(e.note, 40)}）` : ''}`).join('\n'),
  })

  /* ⑥ 场景卡：只取章纲 scenes，最多 3 张 */
  const sceneNames = take(plan && plan.scenes)
  if (sceneNames.length && art.worldbook) {
    const cards = sceneNames.map((n) => sceneCard(art.worldbook, n)).filter(Boolean).slice(0, SLOT_RULES.scenes.max)
    if (cards.length) inject.push({ slot: 'scenes', chars: cards.join('').length, why: SLOT_RULES.scenes.why, text: cards.join('\n') })
    const miss = sceneNames.filter((n) => !sceneCard(art.worldbook, n))
    if (miss.length) missing.push(`世界书没有场景卡：${miss.join('、')}`)
  }

  /* ⑦ 上一章末 1000 字（接缝，第一章自然没有） */
  const prevChapter = take(art.chapters).find((c) => Number(c.no) === no - 1)
  if (prevChapter) {
    const tail = String(prevChapter.text || '').replace(/^#{1,6}\s*.*$/gm, '').trim().slice(-SLOT_RULES.prevTail.chars)
    inject.push({ slot: 'prevTail', chars: countText(tail), why: SLOT_RULES.prevTail.why, text: `【上一章末段】…${tail}` })
  }

  /* ⑧ 指针：只给"去哪找"，不给正文（这是"按需调取"的落点） */
  const wbModules = Object.keys((art.worldbook && art.worldbook.modules) || (art.worldbook && art.worldbook) || {})
  if (wbModules.length) pointers.push({
    label: '世界书·分模块', path: 'worldbook.json#modules', how: '按需取本场景相关的 1 个模块，不整本读',
    keys: wbModules.slice(0, 12),
  })
  if (art.detail) pointers.push({ label: '细纲·本节', path: `detail.json#ch${no}`, how: '要校准强度/时空时取本节' })
  const clueIds = take(art.clues && art.clues.foreshadows)
    .filter((f) => Number(f.plantedAt) === no || Number(f.plannedPayoffAt) === no)
  if (clueIds.length) pointers.push({
    label: '线索链·本章相关', path: 'clues_foreshadow.json', how: '写埋/收时取对应条目', keys: clueIds.map((f) => f.id),
  })

  /* ⑧b v3：技能路由——把「可调取的自家资产」摆成目录，内容一律不注入 */
  const genre = String((art.form && (art.form.genre || art.form.type)) || (art.synopsis && art.synopsis.type) || '')
  const skills = [
    { id: 'style-profile', label: '文风档案（16 档）', pick: genre || '按题材挑', when: '句长/口语密度要校准时' },
    { id: 'style-pack', label: '六套写作法则包', pick: '去AI味/番茄快节奏/起点细腻/战斗高燃/活人对话/反派压迫', when: '要打脸/压迫/活人对话时' },
    { id: 'opening-card', label: '开篇四窗口 100 分卡', pick: no <= 3 ? '本章适用' : '不适用', when: '前三章才用' },
    { id: 'foreshadow', label: '伏笔台账', pick: clueIds.length ? clueIds.map((f) => f.id).join('/') : '本章无直接相关', when: '埋/收时' },
    { id: 'review-arena', label: '红蓝对抗审稿', pick: '卷末/全书用', when: '自审时' },
  ]
  pointers.push({ label: '技能·按需调取', path: 'skills/shumeng（本技能自带）', how: '按 pack.skills 挑 1–2 个用，别整本读', keys: skills.map((s) => s.id) })

  /* ⑧c v3：唯一常驻记忆「我做到哪了」+ 自由度块（写正文/章纲才给） */
  const st = readState(dir)
  const stateLine = renderStateLine(st)
  if (stateLine) inject.push({ slot: 'state', chars: countText(stateLine), why: '唯一常驻记忆：做到哪了（别的每章清空）', text: stateLine })
  else if (WRITE_TASKS.has(task)) warnings.push('进度未写入（.pipeline-state.json 缺）：建议写之前先记「做到哪」')

  const max = Number(opts.maxChars) || PACK_BUDGET[task] || 6000
  let autonomy = null
  if (WRITE_TASKS.has(task)) {
    const reserve = autonomyChars(max)
    const draft = renderAutonomyBlock({ chars: 0, reserve, scope: AUTONOMY_SCOPE })
    const text = renderAutonomyBlock({ chars: countText(draft), reserve, scope: AUTONOMY_SCOPE })
    inject.push({ slot: 'autonomy', chars: countText(text), why: '自由度预算：未注入≠不许写', text })
    autonomy = { chars: countText(text), reserve, ratio: 0.15 }
  }

  /* ⑨ 预算：超了先砍场景卡 → 再砍指针 → 最后才动自由度；章纲与 prevTail 永不裁。 */
  let cur = inject.reduce((s, x) => s + x.chars, 0)
  const trimmed = []
  const dropSlot = (slot, tag) => {
    const i = inject.findIndex((x) => x.slot === slot)
    if (i >= 0) { cur -= inject[i].chars; inject.splice(i, 1); trimmed.push(tag || slot) }
  }
  if (cur > max) dropSlot('scenes')
  if (cur > max && pointers.length > 3) { pointers.splice(3); trimmed.push('pointers>3') }
  if (cur > max) dropSlot('autonomy', 'autonomy（自由度已让位：记 warn，别把章纲挤了）')

  const usedNow = inject.reduce((s, x) => s + x.chars, 0)
  const volumeMode = volume ? 'ok' : scale.total > 0 && scale.total < SHORT_STORY_LIMIT && (art.volumes || []).length <= 1 ? 'skipped' : 'missing'
  return {
    ok: true, task, no, volume: volume ? (volume.id || volume.no) : null, volumeMode,
    inject, pointers, reset, drop, missing, warnings, skills, state: stateLine, autonomy,
    budget: { max, used: usedNow, over: usedNow > max, trimmed },
    notes: [
      '只注入本包；上一章以前的正文不续（除 prevTail 1000 字）',
      '世界书其余模块/细纲/线索明细只给指针，由 AI 自己 Read',
      '唯一持续持有的记忆：自己做到哪一步（进度），其余上一批上下文全部清空',
      'autonomy 只约束硬设定，不约束怎么写；未注入≠不许写',
    ],
  }
}

/** 渲染成人读的注入包（可直接贴进提示词）。 */
export function renderPack(pack) {
  if (pack.mode === 'reader') return pack.inject[0].text
  const out = [`# 第 ${pack.no} 章 · 注入包（${pack.task}）`]
  out.push(`预算 ${pack.budget.used}/${pack.budget.max} 字符${pack.budget.over ? '（已裁剪：' + pack.budget.trimmed.join('、') + '）' : ''}`)
  for (const s of pack.inject) out.push(`\n## ${s.slot}｜${s.why}\n${s.text}`)
  if (pack.pointers.length) {
    out.push('\n## 只给指针（要就自己取，不要整本读）')
    for (const p of pack.pointers) {
      out.push(`· ${p.label} → \`${p.path}\`${p.keys ? '（' + p.keys.join('/') + '）' : ''}：${p.how}`)
    }
  }
  if (Array.isArray(pack.skills) && pack.skills.length) {
    out.push('\n## 技能·按需调取（挑 1–2 个，别整本读）')
    for (const s of pack.skills) out.push(`· ${s.label}｜${s.pick}｜${s.when}`)
  }
  if (pack.volumeMode === 'skipped') out.push('\n> 短篇无卷：卷简介由「细纲·本段」代替（volumeMode=skipped，不计 pass）')
  out.push('\n## 本批必须丢弃')
  for (const d of pack.drop) out.push(`· ${d}`)
  out.push('\n## 换章/换卷时重置')
  for (const r of pack.reset) out.push(`· ${r}`)
  if (pack.missing.length) {
    out.push('\n## 缺件（不许编，先用占位符或回上游补）')
    for (const m of pack.missing) out.push(`· ${m}`)
  }
  return out.join('\n')
}

/** 按标签建索引（scene / cast / thread → 章号），供 tags 命令与按需调取。 */
export function buildTagIndex(dir) {
  const art = readBookArtifacts(dir)
  const plans = (art.chapterPlans && art.chapterPlans.chapters) || []
  const idx = { scenes: {}, cast: {}, threads: {}, volumes: {} }
  const push = (map, key, no) => {
    if (!key) return
    ;(map[key] = map[key] || [])
    if (!map[key].includes(no)) map[key].push(no)
  }
  for (const c of plans) {
    for (const s of take(c.scenes)) push(idx.scenes, s, c.no)
    for (const p of take(c.cast)) push(idx.cast, p, c.no)
    for (const t of take(c.threads)) push(idx.threads, t, c.no)
  }
  for (const v of art.volumes || []) idx.volumes[v.id || `vol${v.no}`] = { from: v.from, to: v.to }
  const count = Object.fromEntries(Object.entries(idx).map(([k, v]) => [k, Object.keys(v).length]))
  return { ok: true, dir: path.resolve(dir), chapters: plans.length, count, index: idx }
}
