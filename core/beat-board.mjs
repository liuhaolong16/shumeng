/**
 * 爽点导演板（D14）
 * ==================================================================
 * 为什么要有：beats.mjs 只能**事后**检查四拍有没有成形；写之前没有一张可填空的板子，
 * 作者仍然不知道这一章第一幕该干到哪、第四幕该怎么收。本模块补的是「写前」这一侧。
 *
 * 纪律：
 *   · 只生成**骨架与信号**，不生成文句（书梦不调模型）。
 *   · 四幕字数占比是**建议值**，不是判据；判据只有四条结构项（见 SELF_CHECK）。
 *   · 钩子从 hook-library 的 5 类里按章号轮换取 3 个，**不新增模板**，避免两处钩子库。
 *   · 过渡章 / 情感章可以只有 2 幕——但那时必须显式传 `form: 'transition'`，
 *     否则按 4 幕判**失败**（不许默认放水）。
 */
import { ENDING_HOOKS } from './hook-library.mjs'

const CJK = /[\u4e00-\u9fa5]/g
const cjkCount = (s) => (String(s).match(CJK) || []).length

/** 四幕：每幕给出「要发生什么 / 必含信号 / 本章禁止」 */
export const ACTS = [
  {
    id: 'suppress',
    name: '压抑·立局',
    ratio: 0.25,
    signals: ['setup'],
    must: '先把主角的处境压到读者不舒服：当众被质疑、被挡在门外、被当空气。',
    forbid: '这一幕不许亮底牌，也不许出现「其实他早有准备」的暗示。',
  },
  {
    id: 'probe',
    name: '试探·冲突',
    ratio: 0.3,
    signals: ['provoke', 'despise'],
    must: '让对手把话说到最难看：挑衅要具体到一句话或一个动作，轻视要落到旁人反应上。',
    forbid: '不许只写心理活动代替对峙；对手不能是纸糊的。',
  },
  {
    id: 'reverse',
    name: '反转·打脸',
    ratio: 0.3,
    signals: ['prove', 'collapse'],
    must: '当众亮出证据或实力，让塌台发生在**别人脸上**（脸色/动作/沉默），不是主角自夸。',
    forbid: '不许靠旁白宣布「他赢了」；不许让对手无缘无故认输。',
  },
  {
    id: 'residue',
    name: '余韵·断章',
    ratio: 0.15,
    signals: ['after'],
    must: '收势（旁人反应/名声传开）+ 留钩子（把读者的下一个问题吊起来）。',
    forbid: '不许在本幕把钩子解释完——解释完就没下一章了。',
  },
]

/** 六种章型积木：按大纲摘要里的词命中，决定本章用哪块板 */
export const BOARD_BLOCKS = {
  先抑后扬打脸章: { when: /(打脸|反转|亮牌|摊牌|翻盘|揭穿|打赌|羞辱)/, note: '压抑要压足，反转要当众' },
  信息差装逼章: { when: /(身份|马甲|隐藏|知情|误会|认错人|其实)/, note: '读者与主角的信息差是爽点来源，别让人物知道得太多' },
  升级突破章: { when: /(突破|晋级|升级|觉醒|进化|考核|渡劫)/, note: '升级必须有代价与失败风险，否则读者无紧张感' },
  危机反转章: { when: /(危险|绝境|被围|追杀|崩|失败|失去)/, note: '危机要真到濒死，反转要来自前文埋的东西' },
  情绪拉扯章: { when: /(误会|吃醋|表白|决裂|重逢|心软|愧疚)/, note: '情绪章允许不安排爽点，但每场都要有一处反转' },
  伏笔过渡章: { when: /(铺垫|过渡|埋|线索|线索|准备|赶路|日常)/, note: '过渡章只做一件事：让后文的爆发有依据' },
}

/** 四条结构判据（这是唯一会被判红的部分） */
export const SELF_CHECK = {
  actCount: '幕数必须等于 4（过渡章须显式声明，按 2 幕放行）',
  ratioSum: '四幕字数占比之和必须是 1（容差 0.02）',
  hookCandidates: '断章钩子候选必须是 3 个，且类型互不重复',
  actSignals: '每一幕至少要有一个必含信号',
}

const round2 = (n) => Math.round(n * 100) / 100

/** 按章号与钩子类型挑 3 个互不重复的断章钩子候选（确定性，不随机） */
export function pickHookCandidates({ chapter = 1, prefer = '', pool = ENDING_HOOKS, count = 3 } = {}) {
  const types = Object.keys(pool || {})
  if (!types.length) return []
  const start = types.indexOf(prefer)
  const ordered = start >= 0 ? [types[start], ...types.filter((t) => t !== prefer)] : types
  const rotated = [...ordered.slice((chapter - 1) % ordered.length), ...ordered.slice(0, (chapter - 1) % ordered.length)]
  const picked = rotated.slice(0, Math.min(count, types.length))
  return picked.map((type, i) => ({
    type,
    tpl: pool[type][(chapter + i) % pool[type].length],
    why: type === prefer ? '与大纲章型一致' : '换一种断法，用来对照',
  }))
}

/**
 * 构建导演板
 * @param {object} o
 * @param {number} [o.chapter] 章号
 * @param {string} [o.title] 章名
 * @param {string} [o.summary] 大纲本章要点（用来匹配积木）
 * @param {string} [o.hookKind] 大纲里写的章型（反转/危机/信息缺口/期待/情绪悬置）
 * @param {number} [o.wordTarget] 本章目标字数
 * @param {'full'|'transition'} [o.form] full=4 幕（默认），transition=2 幕
 * @param {object} [o.pool] 钩子库（默认 ENDING_HOOKS，测试可注入小库）
 */
export function buildBeatBoard(o = {}) {
  const chapter = Number(o.chapter) || 1
  const wordTarget = Number(o.wordTarget) || 0
  const form = o.form === 'transition' ? 'transition' : 'full'
  const summary = String(o.summary || '')

  const blocks = Object.entries(BOARD_BLOCKS)
    .filter(([, v]) => v.when.test(summary))
    .map(([name, v]) => ({ name, note: v.note }))

  const base = form === 'transition' ? [ACTS[0], ACTS[3]] : ACTS
  const ratio = base.reduce((s, a) => s + a.ratio, 0)
  /* 过渡章按原占比归一：2 幕也要求占比和为 1 */
  const acts = base.map((a) => {
    const r = round2(a.ratio / ratio)
    return {
      ...a,
      ratio: r,
      chars: wordTarget ? Math.round(wordTarget * r) : null,
      beats: a.signals.length ? [...a.signals] : [],
    }
  })
  /* 归一后的舍入误差补到最后一幕，保证 Σ=1 */
  const drift = round2(1 - acts.reduce((s, a) => s + a.ratio, 0))
  if (drift) acts[acts.length - 1].ratio = round2(acts[acts.length - 1].ratio + drift)

  const hookCandidates = pickHookCandidates({ chapter, prefer: o.hookKind, pool: o.pool })

  const board = {
    chapter,
    title: String(o.title || ''),
    form,
    wordTarget: wordTarget || null,
    blocks,
    acts,
    hookCandidates,
    expectsPayoff: form === 'full',
    note: form === 'transition' ? '已按过渡章放行（2 幕）；若其实有爽点，改回 full 再排一次' : '',
  }
  board.check = checkBeatBoard(board, { form })
  return board
}

/** 四条结构判据；任何一条不成立即 fail（不是 warn） */
export function checkBeatBoard(board, { form = 'full' } = {}) {
  const fails = []
  const acts = Array.isArray(board?.acts) ? board.acts : []
  const expectActs = form === 'transition' ? 2 : 4
  if (acts.length !== expectActs) fails.push(`actCount=${acts.length}（期望 ${expectActs}）`)

  const ratioSum = round2(acts.reduce((s, a) => s + (Number(a.ratio) || 0), 0))
  if (Math.abs(ratioSum - 1) > 0.02) fails.push(`ratioSum=${ratioSum}（期望 1±0.02）`)

  const hooks = Array.isArray(board?.hookCandidates) ? board.hookCandidates : []
  const types = hooks.map((h) => h.type)
  if (hooks.length !== 3) fails.push(`hookCandidates=${hooks.length}（期望 3）`)
  if (new Set(types).size !== types.length) fails.push(`hookCandidates 类型重复：${types.join('/')}`)

  const noSignal = acts.filter((a) => !Array.isArray(a.beats) || !a.beats.length).map((a) => a.id)
  if (noSignal.length) fails.push(`actSignals 缺：${noSignal.join('/')}`)

  return {
    pass: fails.length === 0,
    status: fails.length === 0 ? 'pass' : 'fail',
    fails,
    ratioSum,
    actCount: acts.length,
    hookTypes: types,
    evidence: fails.length ? fails.join('；') : `${acts.length} 幕 / 占比和 ${ratioSum} / 钩子 ${types.join('+')}`,
  }
}

/** 渲染成人读的板子（Markdown），给 CLI 与面板共用 */
export function renderBeatBoard(board) {
  const L = []
  L.push(`# 第 ${board.chapter} 章 · 爽点导演板${board.title ? '：' + board.title : ''}`)
  L.push('')
  if (board.blocks.length) {
    L.push('**本章适用的板**：' + board.blocks.map((b) => `${b.name}（${b.note}）`).join('；'))
    L.push('')
  } else {
    L.push('**本章适用的板**：未匹配到章型积木——按四幕通用板排。')
    L.push('')
  }
  L.push('| 幕 | 占比 | 建议字数 | 必含信号 | 要发生什么 | 本幕禁止 |')
  L.push('|---|---|---|---|---|---|')
  for (const a of board.acts) {
    L.push(`| ${a.name} | ${a.ratio} | ${a.chars ?? '—'} | ${a.beats.join('/') || '—'} | ${a.must} | ${a.forbid} |`)
  }
  L.push('')
  L.push('**断章钩子（三选一，改造成自己的句子，别照抄）**')
  for (const h of board.hookCandidates) L.push(`- 【${h.type}】${h.tpl} —— ${h.why}`)
  L.push('')
  L.push(`**结构自检**：${board.check.status === 'pass' ? '通过' : '失败'} —— ${board.check.evidence}`)
  if (board.note) L.push('', `> ${board.note}`)
  return L.join('\n')
}
