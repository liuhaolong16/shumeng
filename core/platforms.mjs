/**
 * 网文平台写法差异（2026-11-09 · 阶段二批次 3）
 *
 * 来源：
 *   · 番茄课 32/33/34 的内部矛盾（男频主张"剧情切入" vs 女频主张"场景渲染"）
 *   · 外部交叉验证后判定：**不是对错题，是「平台 × 频道」的适配题**
 *     （依据 `docs/internal/tomato-courses/reconcile-04-conflicts.md` 第四节）
 *
 * 🔴 **与 `platform-guard.mjs` 的关系：完全独立，不要合并。**
 *   `platform-guard` 管**短视频平台**（B站 / 抖音 / 小红书）的标题/封面/首帧；
 *   本模块管**网文平台**（番茄 / 起点 / 晋江 / 七猫）的开局与节奏。
 *   两者键名不重叠、互不引用——合并会打断现有短视频链路。
 *
 * 与 `audience.mjs` 的关系：**正交**。
 *   audience = 频道（男频/女频/不分）；novel-platform = 平台（番茄/起点/晋江/七猫）。
 *   开局类型由「平台 × 频道」共同决定，见 `pickOpening()`。
 */

/** 四种开局类型（对应外部分析里的"开局三分"+ 一个兜底） */
export const OPENINGS = {
  conflict: {
    name: '冲突开局',
    how: '第一场就是危机、反常或反转；主角一上来就处在压力里',
    fit: '番茄 / 七猫；都市、系统、重生复仇、追妻、宅斗',
  },
  scene: {
    name: '环境开局',
    how: '从主角低位处境的小压力写起，信息顺着行动带出（**不等于写风景**）',
    fit: '起点慢热向；低位起步的玄幻、西幻、种田',
  },
  character: {
    name: '人设开局',
    how: '先用一场选择立住主角的魅力与处境',
    fit: '晋江、女频细腻向',
  },
}

/**
 * 平台表。`pace` 与 `slowBurn` 直接决定"能不能慢热"。
 * ⚠️ 所有数字只作参考线，判定时用 `TOLERANCE`（见下）。
 */
export const NOVEL_PLATFORMS = {
  fanqie: {
    name: '番茄',
    pace: '极快',
    slowBurn: false,
    openingByAudience: { m: 'conflict', f: 'conflict', any: 'conflict' },
    titleMax: 15,               // 「番茄长篇书名不超过 15 字，符号也算字」
    firstHookByChars: 1000,     // 第 1 章 1000 字内要有一个想往下看的点
    note: '强情绪、噱头、爽感直给；**需要慢热铺垫的题材不适配**；第 1 章就立钩子',
  },
  qimao: {
    name: '七猫',
    pace: '快',
    slowBurn: false,
    openingByAudience: { m: 'conflict', f: 'conflict', any: 'conflict' },
    titleMax: 15,
    firstHookByChars: 1000,
    note: '免费阅读；男频先按番茄写法起步；女频甜虐交替、极限推拉，章末情绪钩子密',
  },
  qidian: {
    name: '起点',
    pace: '中',
    slowBurn: true,             // 「代入感优先于节奏：可以先铺人物、慢热，但不能散」
    openingByAudience: { m: 'scene', f: 'character', any: 'scene' },
    titleMax: 30,
    firstHookByChars: 3000,     // 起点读者更耐心，1 万字内有伏笔即可（见 craft-rules-kit）
    note: '代入感优先于节奏：可以先铺人物、慢热，但不能散；读者更耐心',
  },
  jj: {
    name: '晋江',
    pace: '中慢',
    slowBurn: true,
    openingByAudience: { m: 'character', f: 'character', any: 'character' },
    titleMax: 40,
    firstHookByChars: 2500,
    note: '人设优先于情节：角色魅力先立；节奏细但不能水；对女主主体性要求最高',
  },
}

export const PLATFORM_IDS = Object.keys(NOVEL_PLATFORMS)

/** 平台 × 频道 → 该用哪种开局 */
export function pickOpening(platformId, audienceId) {
  const p = NOVEL_PLATFORMS[String(platformId || '').trim()]
  if (!p) return null
  const a = String(audienceId || 'any').trim()
  const pick = p.openingByAudience[a] || p.openingByAudience.any
  return { platform: platformId, audience: a, opening: pick, ...OPENINGS[pick] }
}

/* ────────── 开局类型识别（近似）────────── */

const CONFLICT_WORDS = ['打', '摔', '骂', '抢', '追', '血', '死', '报警', '拦', '逼', '砸', '踹', '踹开', '捅', '掐', '扯', '夺', '闯', '吼', '吵', '撕', '泼']
const SCENE_WORDS = ['光', '色', '影', '风', '雨', '雪', '雾', '灯', '窗', '墙', '街', '巷', '树', '云', '月', '夜', '天空', '地面', '空气', '气味']
/** 人设开局：主角做一个"能看出性格的选择" */
const CHOICE_WORDS = ['决定', '拒绝', '答应', '不肯', '偏要', '宁肯', '宁可', '选择', '没答应', '不应', '不认']

/**
 * 识别一章的开局类型（看**前 300 字**，与 `craft-rules-kit.intro-300` 同口径）。
 * 返回 { type, scores }；分数并列时按 conflict > character > scene 取（冲突最容易被读者感知）。
 * ⚠️ 这是**近似**判定：给 warn 用，靠回测控误报。
 */
export function detectOpening(text) {
  const head = String(text || '').replace(/\s+/g, '').slice(0, 300)
  const count = (words) => words.filter((w) => head.includes(w)).length
  const scores = {
    conflict: count(CONFLICT_WORDS),
    character: count(CHOICE_WORDS),
    scene: count(SCENE_WORDS),
  }
  const hasDialogue = /[「“"『]/.test(head)
  // 环境开局的特征是"有景但没对话、没冲突"
  if (scores.scene >= 2 && !hasDialogue && scores.conflict === 0) return { type: 'scene', scores, hasDialogue }
  const worst = Math.max(scores.conflict, scores.character)
  if (scores.conflict > 0 && worst === scores.conflict) return { type: 'conflict', scores, hasDialogue }
  if (scores.character > 0) return { type: 'character', scores, hasDialogue }
  if (scores.scene >= 2) return { type: 'scene', scores, hasDialogue }
  return { type: null, scores, hasDialogue }   // 判不出就不判（不猜）
}

/* ────────── 平台适配检查 ────────── */

/** 判据清单（每条带出处） */
export const RULES = [
  {
    id: 'title-length',
    claim: '书名长度符合目标平台上限',
    evidence: '「番茄长篇书名不超过 15 字，符号也算字」「三四个字看不出亮点是大忌」',
    source: '外部资料 genre-readers.md（oh-story-claudecode）',
    level: 'warn',
    reliable: true,
  },
  {
    id: 'slow-burn-mismatch',
    claim: '不支持慢热的平台（番茄/七猫）上不要用环境开局当第一章',
    evidence: '「番茄：强情绪、噱头、爽感直给，**需要慢热铺垫的题材不适配**」+「需要铺陈的题材不宜在番茄开」',
    source: '外部资料 genre-readers.md；番茄课 32（「新人尽可能以剧情为切入点」）',
    level: 'warn',
    reliable: true,
  },
  {
    id: 'opening-not-detected',
    claim: '第一章开局类型要能识别出来（冲突 / 环境 / 人设三选一）',
    evidence: '外部资料 opening-design.md 的「开局三分」；番茄课 32 与 33/34 的矛盾由此消解',
    source: 'docs/internal/tomato-courses/reconcile-04-conflicts.md 第四节',
    level: 'info',
    reliable: false,
  },
]

const RULE = new Map(RULES.map((r) => [r.id, r]))

/**
 * 按平台体检一本书的开局。
 * @param {{platform?:string, audience?:string, title?:string, firstChapterText?:string}} o
 * @returns {{ok:boolean, platform:object|null, expected:object|null, findings:Array, detected:object}}
 */
export function checkNovelPlatform(o = {}) {
  const findings = []
  const add = (id, detail, level) => {
    const r = RULE.get(id)
    if (r) findings.push({ id, level: level || r.level, claim: r.claim, detail, reliable: r.reliable })
  }
  const pid = String(o.platform || '').trim()
  const p = NOVEL_PLATFORMS[pid]
  const expected = pid ? pickOpening(pid, o.audience) : null
  const detected = o.firstChapterText ? detectOpening(o.firstChapterText) : { type: null, scores: {}, hasDialogue: false }

  // 没给平台 → 不判（不猜它属哪家）
  if (!p) return { ok: true, platform: null, expected: null, findings: [], detected, note: '没指定平台，不判' }

  // ① 书名长度
  if (o.title) {
    const n = [...String(o.title)].length
    if (n > p.titleMax) add('title-length', `书名 ${n} 字，超过 ${p.name} 上限 ${p.titleMax} 字`)
  }

  // ② 慢热平台错配
  if (detected.type === 'scene' && p.slowBurn === false) {
    add('slow-burn-mismatch', `${p.name} 不支持慢热，但第 1 章被识别为「环境开局」（scene 分 ${detected.scores.scene}、无冲突无对话）`)
  }

  // ③ 识别不出（只提示）
  if (o.firstChapterText && detected.type === null) {
    add('opening-not-detected', `第 1 章开局类型识别不出（冲突 ${detected.scores.conflict || 0} / 人设 ${detected.scores.character || 0} / 环境 ${detected.scores.scene || 0}）`, 'info')
  }

  return {
    ok: findings.filter((f) => f.level === 'warn').length === 0,
    platform: p,
    expected,
    detected,
    findings,
  }
}

/** 进 prompt 的平台块（平台 + 频道一起给，因为开局由两者共同决定） */
export function buildNovelPlatformBlock(platformId, audienceId) {
  const p = NOVEL_PLATFORMS[String(platformId || '').trim()]
  if (!p) return ''
  const o = pickOpening(platformId, audienceId)
  return [
    `【平台：${p.name}（节奏 ${p.pace}｜${p.slowBurn ? '可以慢热' : '不允许慢热'}）】`,
    `· ${p.note}`,
    o ? `· 开局用「${o.name}」：${o.how}` : '',
    `· 第 1 章 ${p.firstHookByChars} 字内要有一个让人想往下看的点。`,
    `· 书名不超过 ${p.titleMax} 字。`,
  ].filter(Boolean).join('\n')
}
