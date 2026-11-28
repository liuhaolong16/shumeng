/**
 * 钩子公式库（hook formulas）
 * ------------------------------------------------------------
 * 来源与边界
 * - 上游机制吸收：`mengxiujie/ManjuForge`（MIT-0）的 `references/hook_formula_library.md`。
 *   我们只蒸馏**类型、公式、选型与可失败判据**，示例全部重写，上游原文一句未复制。
 * - 本模块是纯函数，不读写文件，便于单测与工具复用。
 *
 * 三条判据（都能机械判红）
 * 1. 第 1 集开篇必须是「冲突型或世界建立型」——观众需要同时知道"这是什么故事"和"为什么好看"。
 * 2. 相邻两集不得连用同一开篇型——同一型连用 = 观众疲劳。
 * 3. 每集必须有开篇型与结尾型；全剧结尾型不得只有一种。
 */

/** 开篇六型 */
export const HOOK_TYPES = [
  {
    id: 'conflict',
    name: '冲突型',
    gap: '这件事的结果是什么',
    formula: 'A 盯着 B + 具体筹码 + 一句引爆台词',
    bestFor: ['第1集', '冲突升级集', '反转集'],
    risk: '筹码被写成抽象情绪（"她很生气"），没有可拍的具体物件或动作',
  },
  {
    id: 'suspense',
    name: '悬念型',
    gap: '反常现象的原因是什么',
    formula: '反常识陈述 + 停顿 / 异常行为 + 不给解释 / 结果前置 + 倒叙',
    bestFor: ['新线索集', '伏笔铺设集', '转折前奏'],
    risk: '为了反常而反常；拖三集不给交代',
  },
  {
    id: 'emotion',
    name: '情绪型',
    gap: '这个情绪从何而来、接下来会怎样',
    formula: '特写情绪 + 环境反衬 / 独白自述 / 关系破裂或联结',
    bestFor: ['情感转折集', '人物深度集', '关系变化集'],
    risk: '干嚎，没有账本、婚书、半袋米这类情绪载体',
  },
  {
    id: 'visual',
    name: '视觉锤型',
    gap: '这个画面是什么意思',
    formula: '大特写 + 未知物体 / 极端对比 / 高速或慢速动作 / 全画面唯一颜色',
    bestFor: ['每集至少 1 个', '新人物第一次出场'],
    risk: '与叙事无关，观众截图但不转发',
  },
  {
    id: 'question',
    name: '提问型',
    gap: '问题的答案是什么',
    formula: '假设性处境 / 两难选择 / 认知挑战',
    bestFor: ['新人物出场集', '关键选择集', '认知反转集'],
    risk: '问题观众代入不了；只有字幕没有画面',
  },
  {
    id: 'world',
    name: '世界建立型',
    gap: '这个世界里会发生什么',
    formula: '时代+地点+一句特殊规则 / 人物+身份+一句最特别处 / 规则+主角偏偏违反',
    bestFor: ['第1集必用', '新场景/新势力引入集'],
    risk: '用旁白建世界；5 秒内没说完',
  },
]

/** 结尾截断：原四型 + 2026-11-19 从 MZX 交付补的 teaser（预告截断） */
export const END_HOOK_TYPES = [
  {
    id: 'suspense',
    name: '悬念截断',
    formula: '冲突最高点截断，不给结果',
    example: '他说了一句让所有人都愣住的话——',
  },
  {
    id: 'twist',
    name: '反转型截断',
    formula: '最后 3 秒推翻一个看似确定的事实',
    example: '门一关，笑消失了——那本账，是假的。',
  },
  {
    id: 'emotion',
    name: '情绪截断',
    formula: '在高情绪密度画面结束',
    example: '她张了张嘴，什么也没说。',
  },
  {
    id: 'interactive',
    name: '互动截断',
    formula: '开放式问题收尾，必须叠在悬念/反转/情绪之后',
    example: '——如果是你，你会怎么做？',
  },
  {
    /* 2026-11-19（N-1038）：从 MZX 交付的 74 章里补的第 5 型。
     * 他们的章末钩子实测有四类前缀：反转型/情感型/预告型/悬念型，
     * 前三类能对上我们的 twist/emotion/suspense，**「预告型」我们没有**——
     * 它不是"截断"，是"给下一章报一个具体节目单"（空表格/还没到的日子/要填的格子）。 */
    id: 'teaser',
    name: '预告截断',
    formula: '把下一章要发生的事摆成一个看得见的"空格"，不解释、不预告结果',
    example: '本子最后一页是一张空表格，两个名字并排写在最上面，格子全是空的。',
  },
]

/** 平台差异（钩子速度 / 首选类型 / 结尾强度） */
export const PLATFORM_HOOKS = {
  douyin: {
    name: '抖音',
    speed: '前 1 秒',
    openingPrefer: ['conflict', 'visual', 'suspense'],
    endingStrength: '强悬念',
  },
  xiaohongshu: {
    name: '小红书',
    speed: '前 3 秒建氛围',
    openingPrefer: ['emotion', 'question', 'suspense'],
    endingStrength: '中悬念（可留白）',
  },
  shipinhao: {
    name: '视频号',
    speed: '前 2 秒告知价值',
    openingPrefer: ['world', 'conflict'],
    endingStrength: '弱悬念（完整感）',
  },
}

const OPENING_IDS = new Set(HOOK_TYPES.map((t) => t.id))
const ENDING_IDS = new Set(END_HOOK_TYPES.map((t) => t.id))

/** 列出全部类型（给工具/契约用，只给索引不给长文） */
export function listHookTypes() {
  return {
    opening: HOOK_TYPES.map(({ id, name, gap, formula, bestFor, risk }) => ({ id, name, gap, formula, bestFor, risk })),
    ending: END_HOOK_TYPES.map(({ id, name, formula, example }) => ({ id, name, formula, example })),
    platforms: Object.entries(PLATFORM_HOOKS).map(([id, p]) => ({ id, ...p })),
  }
}

/** 按段 beat 推默认型 */
function openingForBeat(beat = '') {
  const b = String(beat)
  if (/钩子|开场|开篇/.test(b)) return ['conflict', 'question', 'visual']
  if (/蓄势|压抑|对抗/.test(b)) return ['suspense', 'emotion']
  if (/释放|爆发|高潮/.test(b)) return ['emotion', 'question']
  if (/悬念|收束|结尾/.test(b)) return ['suspense', 'emotion']
  return ['conflict', 'suspense']
}

function endingForBeat(beat = '') {
  const b = String(beat)
  if (/蓄势|压抑|对抗/.test(b)) return 'twist'
  if (/释放|爆发|高潮/.test(b)) return 'emotion'
  return 'suspense'
}

/**
 * 给一集推荐开篇/结尾钩子。
 * @param {object} o
 * @param {number} o.episodeNo 集号（1 起）
 * @param {string} o.beat 本集主段（钩子/蓄势/释放/悬念）
 * @param {string} o.platform douyin | xiaohongshu | shipinhao
 * @param {string[]} o.usedTypes 最近几集已用过的开篇型（用于避开连用）
 */
export function pickHookTypes({ episodeNo = 1, beat = '', platform = 'douyin', usedTypes = [] } = {}) {
  const p = PLATFORM_HOOKS[platform] || PLATFORM_HOOKS.douyin
  const ep = Number(episodeNo) || 1
  const recent = new Set((Array.isArray(usedTypes) ? usedTypes : []).slice(-2))

  let opening = ep <= 1 ? ['conflict', 'world'] : openingForBeat(beat)
  // 平台偏好只影响"非第 1 集"的排序；第 1 集必须保住冲突/世界建立
  if (ep > 1) {
    opening = [...opening, ...p.openingPrefer].filter((v, i, a) => a.indexOf(v) === i)
  }
  const filtered = opening.filter((t) => !recent.has(t))
  const picked = (filtered.length ? filtered : opening).slice(0, 2)

  let ending = endingForBeat(beat)
  // 互动截断必须叠在其它型之后；这里只作备选提示
  return {
    episodeNo: ep,
    platform,
    opening: picked,
    ending,
    alternatives: { opening: HOOK_TYPES.map((t) => t.id), ending: END_HOOK_TYPES.map((t) => t.id) },
    reason: ep <= 1
      ? '第 1 集：冲突型负责"为什么好看"，世界建立型负责"这是什么故事"'
      : `按 beat「${beat || '未标'}」与平台「${p.name}」选型，已避开最近用过的 ${[...recent].join('/') || '（无）'}`,
  }
}

/**
 * 校验一份分集钩子计划（可失败）。
 * @param {Array<{episode:number|string, opening?:string, ending?:string, visualHammer?:boolean}>} episodes
 */
export function checkHookPlan(episodes) {
  const list = Array.isArray(episodes) ? episodes : []
  const issues = []
  if (!list.length) {
    return { ok: false, issues: [{ code: 'empty_plan', level: 'P0', detail: '钩子计划为空' }], stats: null }
  }

  let prevOpening = null
  let sameRun = 0
  const endingCount = new Map()

  for (const e of list) {
    const ep = e?.episode ?? '?'
    const opening = String(e?.opening ?? '').trim()
    const ending = String(e?.ending ?? '').trim()

    if (!opening) issues.push({ episode: ep, code: 'missing_opening', level: 'P0', detail: '缺开篇型' })
    else if (!OPENING_IDS.has(opening)) issues.push({ episode: ep, code: 'unknown_opening', level: 'P0', detail: `未知开篇型「${opening}」` })

    if (!ending) issues.push({ episode: ep, code: 'missing_ending', level: 'P0', detail: '缺结尾型' })
    else if (!ENDING_IDS.has(ending)) issues.push({ episode: ep, code: 'unknown_ending', level: 'P0', detail: `未知结尾型「${ending}」` })
    else endingCount.set(ending, (endingCount.get(ending) || 0) + 1)

    if (opening && opening === prevOpening) {
      sameRun += 1
      if (sameRun >= 1) {
        issues.push({ episode: ep, code: 'opening_repeat', level: 'P1', detail: `与上一集连用同一开篇型「${opening}」` })
      }
    } else {
      sameRun = 0
    }
    prevOpening = opening || prevOpening
  }

  const first = list[0]
  const firstOpening = String(first?.opening ?? '')
  if (firstOpening && !['conflict', 'world'].includes(firstOpening)) {
    issues.push({ episode: first?.episode ?? 1, code: 'first_ep_weak', level: 'P1', detail: '第 1 集开篇建议用冲突型或世界建立型' })
  }

  if (endingCount.size === 1 && list.length >= 3) {
    issues.push({ code: 'ending_monotone', level: 'P1', detail: `全剧结尾型只有一种「${[...endingCount.keys()][0]}」，需要轮换` })
  }

  const withHammer = list.filter((e) => e?.visualHammer === true).length
  if (withHammer === 0 && list.length >= 3) {
    issues.push({ code: 'no_visual_hammer', level: 'P1', detail: '没有任何一集标了视觉锤（每集至少 1 个）' })
  }

  return {
    ok: issues.length === 0,
    issues,
    stats: { episodes: list.length, endingTypes: [...endingCount.entries()].map(([type, n]) => ({ type, n })), visualHammerEpisodes: withHammer },
  }
}
