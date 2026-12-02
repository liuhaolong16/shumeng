/**
 * 书梦 · 小说线 v2 · 前置拆解（plan 阶段）
 * ============================================================
 * 为什么要有：用户常带着「想法 / 计划书 / 一句设定」来，直接开写世界书
 * = 按自己的想象替他写了另一本书。所以先做九项拆解，逐项标
 * explicit（他说的）/ inferred（我推的）/ missing（不知道），
 * 覆盖率 ≥0.95 且 missing=0 才放行；否则先问人（最多 4 问）。
 *
 * 🔴 纪律：本文件只做**抽取与记账**，不替用户补设定。
 *   inferred 必须能在原文里指出依据；没有依据的一律 missing。
 *   本文件不联网、不 import 宿主、不写业务文件。
 */

/** 九项。权重大致按「缺了会写歪的程度」给，和为 1.00。 */
export const PLAN_ITEMS = Object.freeze([
  { id: 'genre', label: '题材类型', weight: 0.14, probe: '玄幻/都市/悬疑/科幻/言情/无限流…以及子类' },
  { id: 'audience', label: '目标读者', weight: 0.12, probe: '男频/女频、年龄、阅读场景（通勤/睡前）' },
  { id: 'platform', label: '投放平台', weight: 0.08, probe: '番茄/起点/晋江/知乎/红果短剧…决定节奏与审核红线' },
  { id: 'scale', label: '篇幅规模', weight: 0.15, probe: '总字数、章数、单章字数、卷数（<8 万且不分卷=短篇）' },
  { id: 'spine', label: '主线与结局', weight: 0.20, probe: '主角要什么、谁挡着、最后变成什么' },
  { id: 'taboo', label: '禁区与红线', weight: 0.10, probe: '不能写的题材/尺度/设定、必须回避的现实映射' },
  { id: 'refs', label: '参考作品', weight: 0.06, probe: '想借谁的骨、学谁的语感' },
  { id: 'tone', label: '文风', weight: 0.08, probe: '冷硬/绵密/爽感/文艺；人称与时态' },
  { id: 'deliver', label: '交付形式', weight: 0.07, probe: 'md/txt/docx/飞书文档/分卷包' },
])

/** 放行阈值（用户口径：95% 以上理解度）。 */
export const PLAN_COVERAGE = 0.95
export const PLAN_MAX_QUESTIONS = 4

const RE = {
  scale: [/(\d+(?:\.\d+)?)\s*万\s*字/, /(\d+(?:\.\d+)?)\s*千\s*字/, /(\d+)\s*字/],
  volumes: [/(\d+)\s*卷/, /分\s*(\d+)\s*部/],
  chapterChars: [/(?:每章|单章|一章)\s*(\d+(?:\.\d+)?)\s*(?:千字|k)/i, /(?:每章|单章)\s*(\d+)\s*字/],
  genre: [/玄幻/, /仙侠/, /都市/, /悬疑/, /推理/, /科幻/, /末世/, /无限流/, /言情/, /宫斗/, /历史/, /军事/, /竞技/, /游戏/, /灵异/, /克苏鲁/, /赛博/, /废土/],
  audience: [/男频/, /女频/, /男生/, /女生/, /学生/, /上班族/, /通勤/, /睡前/, /青少年/, /成人/],
  platform: [/番茄/, /起点/, /晋江/, /知乎/, /红果/, /七猫/, /纵横/, /刺猬猫/],
  tone: [/冷硬/, /绵密/, /爽文/, /爽感/, /文艺/, /克制/, /黑色幽默/, /第一人称/, /第三人称/, /群像/, /日常/, /慢热/],
  deliver: [/(md|markdown)/i, /txt/, /docx|word/i, /飞书/, /分卷/, /打包/],
}

function grab(text, list) {
  return list.map((r) => { const m = String(text).match(r); return m ? m[0] : null }).filter(Boolean)
}

/**
 * 从用户原文抽取九项（只读，不补设定）。
 * @param {string} brief 用户原话 / 计划书正文
 * @returns {{items:Array, coverage:number, questions:string[], ready:boolean}}
 */
export function extractPlan(brief = '') {
  const t = String(brief || '')
  const items = []
  const add = (id, value, status, evidence) => {
    const meta = PLAN_ITEMS.find((x) => x.id === id)
    items.push({ id, label: meta.label, value: value || null, status, evidence: evidence || null, weight: meta.weight })
  }

  /* genre */
  const g = grab(t, RE.genre)
  add('genre', g.length ? g.join('/') : null, g.length ? 'explicit' : 'missing', g.join('、') || null)

  /* audience */
  const a = grab(t, RE.audience)
  add('audience', a.length ? a.join('/') : null, a.length ? 'explicit' : 'missing', a.join('、') || null)

  /* platform */
  const p = grab(t, RE.platform)
  add('platform', p.length ? p.join('/') : null, p.length ? 'explicit' : 'missing', p.join('、') || null)

  /* scale：字数 + 卷数 + 单章 */
  let total = 0
  if (RE.scale[0].test(t)) total = parseFloat(t.match(RE.scale[0])[1]) * 10000
  else if (RE.scale[1].test(t)) total = parseFloat(t.match(RE.scale[1])[1]) * 1000
  else if (RE.scale[2].test(t)) total = parseFloat(t.match(RE.scale[2])[1])
  const vols = RE.volumes[0].test(t) ? Number(t.match(RE.volumes[0])[1])
    : (RE.volumes[1].test(t) ? Number(t.match(RE.volumes[1])[1]) : 0)
  const cch = RE.chapterChars[0].test(t) ? parseFloat(t.match(RE.chapterChars[0])[1]) * 1000
    : (RE.chapterChars[1].test(t) ? parseFloat(t.match(RE.chapterChars[1])[1]) : 0)
  const scaleVal = total || vols || cch ? { total: total || null, volumes: vols || null, chapterChars: cch || null } : null
  add('scale', scaleVal, total ? 'explicit' : vols ? 'inferred' : 'missing', total ? `${total} 字` : vols ? `${vols} 卷` : null)

  /* spine：找「主角/最后/结局/为了」句 */
  const spineRE = /(?:主角|主人公)[^，。！？；\n]{2,40}(?:要|为了|想|必须)[^，。！？；\n]{2,40}/.exec(t)
  const endRE = /(?:结局|最后|最终|收尾)[^，。！？；\n]{2,40}/.exec(t)
  const spine = [spineRE && spineRE[0], endRE && endRE[0]].filter(Boolean).join('；')
  add('spine', spine || null, spine ? 'explicit' : 'missing', spine || null)

  /* taboo */
  const tabRE = /(?:不要|不能|避免|禁止|别写|不许)[^。！？\n]{2,40}/g
  const tab = (t.match(tabRE) || []).slice(0, 3).join('；')
  add('taboo', tab || null, tab ? 'explicit' : 'missing', tab || null)

  /* refs */
  const refRE = /(?:像|参考|类似|对标|学)\s?《[^》]{1,30}》/g
  const refs = (t.match(refRE) || []).join('；')
  add('refs', refs || null, refs ? 'explicit' : 'missing', refs || null)

  /* tone */
  const tone = grab(t, RE.tone)
  add('tone', tone.length ? tone.join('/') : null, tone.length ? 'explicit' : 'missing', tone.join('、') || null)

  /* deliver：默认 md 属 inferred（用户没说，但这是最保守默认） */
  const d = grab(t, RE.deliver)
  add('deliver', d.length ? d.join('/') : 'md', d.length ? 'explicit' : 'inferred', d.join('、') || null)

  const coverage = Number(items.reduce((s, it) => s + (it.status === 'missing' ? 0 : it.weight), 0).toFixed(2))
  const missing = items.filter((it) => it.status === 'missing')
  const ready = coverage >= PLAN_COVERAGE && missing.length === 0
  return {
    items,
    coverage,
    missing: missing.map((m) => m.id),
    questions: missing.slice(0, PLAN_MAX_QUESTIONS).map((m) => `${m.label}：${PLAN_ITEMS.find((x) => x.id === m.id).probe}`),
    ready,
    verdict: ready ? 'pass' : (missing.length >= 2 ? 'ask' : 'infer-ok'),
  }
}

/** 把 extract 结果 + 用户回答合成 plan 对象（回答一律 explicit）。 */
export function mergePlan(extracted, answers = {}) {
  const items = extracted.items.map((it) => {
    const v = answers[it.id]
    if (!v) return it
    return { ...it, value: v, status: 'explicit', evidence: '用户回答' }
  })
  const coverage = Number(items.reduce((s, it) => s + (it.status === 'missing' ? 0 : it.weight), 0).toFixed(2))
  const missing = items.filter((it) => it.status === 'missing')
  return {
    items, coverage,
    missing: missing.map((m) => m.id),
    questions: missing.slice(0, PLAN_MAX_QUESTIONS).map((m) => `${m.label}：${PLAN_ITEMS.find((x) => x.id === m.id).probe}`),
    ready: coverage >= PLAN_COVERAGE && missing.length === 0,
  }
}

const val = (plan, id) => {
  const it = plan.items.find((x) => x.id === id)
  if (!it || !it.value) return '（待定）'
  if (typeof it.value !== 'object') return String(it.value)
  const v = it.value
  return [v.total ? `${v.total} 字` : '', v.volumes ? `${v.volumes} 卷` : '', v.chapterChars ? `单章 ${v.chapterChars} 字` : ''].filter(Boolean).join(' / ') || '（待定）'
}

/** 渲染 project_plan.md（写盘由调用方做，本函数只产文本）。 */
export function renderProjectPlan(plan, brief = '') {
  const lines = [
    '# 项目计划书（前置拆解产物）',
    '',
    `> 理解覆盖率：**${(plan.coverage * 100).toFixed(0)}%**　｜　放行：**${plan.ready ? '是' : '否'}**　｜　阈值 ≥${(PLAN_COVERAGE * 100).toFixed(0)}% 且 missing=0`,
    '',
    '## 用户原始想法',
    '',
    String(brief || '').trim() || '（空）',
    '',
    '## 九项拆解',
    '',
    '| 项 | 状态 | 内容 | 依据 |',
    '|---|---|---|---|',
    ...plan.items.map((it) => {
      const mark = { explicit: '用户明说', inferred: '推断', missing: '未知' }[it.status]
      return `| ${it.label} | ${mark} | ${val(plan, it.id)} | ${it.evidence || '—'} |`
    }),
    '',
    '## 放行判定',
    '',
    plan.ready
      ? '覆盖率达标且无 missing，可以进入世界书。'
      : `未达标：缺 ${plan.missing.join('、') || '（覆盖率不足）'}。先问用户补齐（最多 ${PLAN_MAX_QUESTIONS} 问），补齐后再写世界书。`,
    '',
    '## 待问（若未放行）',
    '',
    ...(plan.questions.length ? plan.questions.map((q, i) => `${i + 1}. ${q}`) : ['无']),
    '',
  ]
  return lines.join('\n')
}

/** 纯判定：这个 plan 能不能放行写世界书。 */
export function checkPlanGate(plan) {
  const coverage = Number(plan && plan.coverage) || 0
  const missing = Array.isArray(plan && plan.missing) ? plan.missing : []
  return {
    ok: coverage >= PLAN_COVERAGE && missing.length === 0,
    coverage, threshold: PLAN_COVERAGE, missing,
    reason: coverage < PLAN_COVERAGE
      ? `理解度 ${(coverage * 100).toFixed(0)}% < ${(PLAN_COVERAGE * 100).toFixed(0)}%`
      : missing.length ? `仍有未知项：${missing.join('、')}` : '',
  }
}
