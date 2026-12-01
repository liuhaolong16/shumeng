/**
 * 开篇 5 维摘要（D15）
 * ==================================================================
 * 为什么要有：`opening.mjs` 的 100 分卡有 8 个分项，对外沟通时没人愿意读 8 行。
 * 竞品普遍给「5 维小卡」，我们就补一个**投影**——把 8 个分项折成 5 个对外口径。
 *
 * 纪律（这条最重要）：
 *   · 本模块**不新造分**。每一维都是既有分项的加权求和，权重写在 DIMS 里，可复算。
 *   · 任一所需分项缺失 → 该维记 `null` + 整卡 `partial:true`，**不给 0 分冒充**。
 *   · 折算后仍保留 `source` 指回分项 id，方便用户追问"这 72 分怎么来的"。
 */
import { OPENING_MODULES } from './opening.mjs'

/**
 * 五维定义：`from` 是分项 id 与权重，权重之和必须等于该维满分。
 * 折算公式：得分 = Σ(分项得分 × 权重) / Σ(分项满分 × 权重) × 100
 */
export const BRIEF_DIMS = [
  {
    id: 'grab',
    name: '开篇 300 字抓人度',
    from: [['A', 3], ['F', 1]],
    why: '第一屏要先立类型卖点，再留一个信息缺口；两者都没有，读者不会翻到第二章。',
  },
  {
    id: 'follow',
    name: '主角人设与代入感',
    from: [['B', 1]],
    why: '主角必须"可跟随"：有眼前目标、有能被理解的反应，读者才愿意把注意力交给他。',
  },
  {
    id: 'conflict',
    name: '冲突密度与爽点节奏',
    from: [['C', 2], ['D', 1]],
    why: '冲突要带代价（输了会失去什么），局面要真的变化；只有情绪波动没有局面变化，读者会觉得空转。',
  },
  {
    id: 'hook',
    name: '悬念与断章追读欲',
    from: [['G', 2], ['F', 1]],
    why: '章尾钩负责让人点下一章；信息控制负责让人愿意猜。两者缺一，追读就断。',
  },
  {
    id: 'prose',
    name: '文笔自然度与去 AI 味',
    from: [['H', 1]],
    why: '只判能被机检的那部分：AI 词堆叠与对话占比。文学性不设门（判不了）。',
  },
]

const round1 = (n) => Math.round(n * 10) / 10

/**
 * @param {object} scored `scoreOpening()` 的返回值
 * @returns {{score:number|null, partial:boolean, dims:Array, missing:string[], note:string}}
 */
export function briefOpening(scored = {}) {
  const mods = Array.isArray(scored.modules) ? scored.modules : []
  const byId = new Map(mods.map((m) => [m.id, m]))
  const known = new Set(OPENING_MODULES.map((m) => m.id))

  const dims = BRIEF_DIMS.map((d) => {
    const parts = d.from.map(([id, w]) => {
      const m = byId.get(id)
      return { id, weight: w, got: m ? m.got : null, max: m ? m.max : null, name: m ? m.name : null }
    })
    const missing = parts.filter((p) => p.got === null).map((p) => p.id)
    if (missing.length) {
      return { id: d.id, name: d.name, score: null, partial: true, missing, source: parts, why: d.why }
    }
    const gotW = parts.reduce((s, p) => s + p.got * p.weight, 0)
    const maxW = parts.reduce((s, p) => s + p.max * p.weight, 0)
    return {
      id: d.id,
      name: d.name,
      score: maxW ? round1((gotW / maxW) * 100) : null,
      partial: false,
      missing: [],
      source: parts,
      why: d.why,
    }
  })

  const missingAll = [...new Set(dims.flatMap((d) => d.missing).concat(mods.length ? [] : [''].map(() => '全部')))].filter(Boolean)
  const unknownIds = d_safe(mods, known)

  return {
    score: scored.score ?? null,
    partial: dims.some((d) => d.partial),
    dims,
    missing: missingAll,
    unknownModules: unknownIds,
    note: dims.some((d) => d.partial)
      ? '有分项缺失：缺失维记 null，不是 0 分；不要把它当"这项做得很差"。'
      : '五维均由既有分项折算，未新造分；总分仍以 scoreOpening 的 100 分卡为准。',
  }
}

function d_safe(mods, known) {
  return mods.filter((m) => !known.has(m.id)).map((m) => m.id)
}

/** 渲染成两列小卡（人读） */
export function renderBrief(brief = {}) {
  const L = []
  const head = brief.score === null ? '未评分' : `${brief.score} 分${brief.partial ? '（部分维度缺失）' : ''}`
  L.push(`开篇五维：${head}`)
  for (const d of brief.dims) {
    const v = d.score === null ? 'null（判不了）' : `${d.score}`
    L.push(`- ${d.name}：${v}`)
  }
  if (brief.partial) L.push(`注：${brief.note}`)
  return L.join('\n')
}
