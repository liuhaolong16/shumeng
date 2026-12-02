/**
 * 书梦 · 小说线 v2 · 编排层（半自动 / 全自动）
 * ============================================================
 * 为什么单独一层：用户要两个模式——
 *   半自动：每写完一部分给用户看、给审查，确认后再走下一步；
 *   全自动：自己建目标任务一路做到整本交付，中途只在"打回"时内部循环。
 * 两者的差别**只在暂停策略**，流程本身是同一张图。这里把图与暂停点写死，
 * 主 agent 逐轮问 nextAction()，拿到的是确定性指令，不靠临场记忆。
 *
 * 🔴 纪律：本文件只产**编排状态与指令文本**，不写产物、不派 agent、不联网。
 *   实际的写盘 / 派子 agent 由宿主（CLI / WorkBuddy 主 agent）执行。
 */

import { STAGES9, NINE, pickWorkflow } from './pipeline9.mjs'

/** 两个模式。半自动在每个 pause 点停；全自动只在「打回」与「最终交付」停。 */
export const MODES = Object.freeze(['half', 'full'])

/** 一轮审查的类型顺序（与 review-contract 的 REVIEW_KINDS 对齐）。 */
const REVIEW_SEQUENCE = Object.freeze(['volume-review', 'full-review', 'reader', 'regression'])

/**
 * 生成完整的执行步骤序列（按工作流分派）。
 * @param {{total?:number, volumes?:number, chapters?:number, mode?:'half'|'full'}} scale
 * @returns {Array<{step:number, phase:string, id:string, label:string, pause:boolean}>}
 */
export function buildRunbook(scale = {}) {
  const mode = MODES.includes(scale.mode) ? scale.mode : 'half'
  const wf = pickWorkflow(scale)
  const steps = []
  let n = 0
  const push = (phase, id, label, pause) => { steps.push({ step: ++n, phase, id, label, pause: Boolean(pause) }) }

  /* 0. 前置拆解：两模式都停（理解度不够不能开写，这是原则性问题） */
  push('plan', 'plan', '任务拆解与项目计划（覆盖率≥95% 才放行）', true)

  /* 1. 五步走 + 大纲 + 细纲：半自动每步停；全自动不停 */
  const baseStages = NINE.filter((s) => s.id !== 'volume' && s.id !== 'chapterplan')
  for (const s of baseStages) {
    push('blueprint', s.id, s.name, mode === 'half')
  }

  /* 2. 分卷：短篇跳过；中长/超长走卷纲 → 章纲 */
  if (!wf.skip.includes('volume')) {
    const vols = Math.max(1, Number(scale.volumes) || 1)
    for (let v = 1; v <= vols; v++) {
      push('blueprint', `volume:${v}`, `第${v}卷卷纲（含卷简介 500–1000 字）`, mode === 'half')
      push('blueprint', `chapterplan:${v}`, `第${v}卷章纲（按所属卷注入，不注入大纲/细纲）`, mode === 'half')
      /* 每写完一卷：卷审查（全自动也停，用于内部打回循环） */
      push('review', `volume-review:${v}`, `第${v}卷写完 → 卷审查（写作专家 + 书梦 + 卷纲 + 故事简介 + 路由器）`, true)
      push('gate', `volume-gate:${v}`, `第${v}卷审查结论：pass 才进下一卷；rework 改完重审`, true)
    }
  } else {
    push('blueprint', 'chapterplan', '章纲（短篇：卷纲位由细纲顶上）', mode === 'half')
  }

  /* 3. 全文写完后：首次全文审查 */
  push('review', 'full-review', '全书写完 → 全文审查（写作专家 + 书梦 + 细纲 + 路由器）', true)
  push('gate', 'full-gate', '全文审查结论：rework 则改完重审，pass 才进读者轮', true)

  /* 4. 读者循环：读者挑不出毛病才收尾；每次改完都要 regression + 再审 + 再读 */
  push('review', 'reader:1', '读者阅读（不注入任何技能/设定，只读正文）', true)
  push('gate', 'reader-gate:1', '读者结论：mustFix 非空 → 主 agent 修改 → regression → 全文审 → 再读', true)

  /* 5. 收尾 */
  push('deliver', 'deliver', '收尾提交（整本交付）', true)

  return { mode, workflow: wf, steps }
}

/**
 * 给定已完成步骤 id 列表，算下一步该做什么。
 * @param {{total?:number, volumes?:number, chapters?:number, mode?:'half'|'full'}} scale
 * @param {string[]} done 已完成的 step.id
 * @param {{verdict?:string, mustFix?:Array}} lastResult 上一步审查结果
 */
export function nextAction(scale = {}, done = [], lastResult = null) {
  const runbook = buildRunbook(scale)
  const doneSet = new Set(Array.isArray(done) ? done : [])
  const idx = runbook.steps.findIndex((s) => !doneSet.has(s.id))
  if (idx < 0) return { ok: true, finished: true, next: null, runbook, note: '全部步骤完成，可以交付。' }

  const cur = runbook.steps[idx]
  const verdict = lastResult && lastResult.verdict
  const mustFix = (lastResult && Array.isArray(lastResult.mustFix) && lastResult.mustFix.length) || 0

  /* 打回：当前步骤是 gate 且 verdict=rework → 回到对应审查重来（不往前走） */
  if (cur.phase === 'gate' && verdict === 'rework') {
    const reviewStep = runbook.steps.slice(0, idx).reverse().find((s) => s.phase === 'review')
    return {
      ok: true, finished: false, next: reviewStep || cur, loopBack: true, runbook,
      note: '打回：先按 mustFix 修改，然后从本轮审查类型重新过一遍（改完→审查→再判），不得直接往下走。',
    }
  }
  /* 读者挑不出毛病：跳过 reader-gate，直接收尾 */
  if (cur.id && cur.id.startsWith('reader-gate') && verdict === 'pass' && mustFix === 0) {
    const deliver = runbook.steps.find((s) => s.phase === 'deliver')
    return { ok: true, finished: false, next: deliver, skipGate: true, runbook, note: '读者已挑不出毛病，进入收尾。' }
  }

  return {
    ok: true, finished: false, next: cur, runbook,
    note: cur.pause
      ? (scale.mode === 'full' ? '全自动：内部执行此步，完成后继续。' : '半自动：执行完此步后停下来给用户看并等确认。')
      : '继续执行此步。',
  }
}

/** 渲染 runbook 成人读清单。 */
export function renderRunbook(run) {
  const lines = [
    `执行清单（${run.mode === 'half' ? '半自动' : '全自动'} · ${run.workflow.name || run.workflow.id}）`,
    `工作流：${run.workflow.why}`,
    '',
  ]
  for (const s of run.steps) {
    lines.push(`${String(s.step).padStart(2)}. [${s.phase}] ${s.label}${s.pause ? '  ⏸' : ''}`)
  }
  lines.push('', '⏸ = 需要停下确认（半自动每步停；全自动只在审查打回/收尾停）')
  return lines.join('\n')
}

/**
 * 当前轮该派哪个子 agent（给主 agent 的派发指令）。
 * @param {string} phaseOrId review step id 或 phase
 */
export function dispatchHint(stepId) {
  const s = String(stepId || '')
  if (s.startsWith('volume-review')) return {
    agent: '写作专家（旁观者）', inject: '书梦技能 + 本卷卷纲 + 故事简介 + 路由器 pack（本卷）',
    contract: 'volume-review', forbid: '其他卷卷纲 / 全书大纲原文 / 作者自评',
  }
  if (s === 'full-review') return {
    agent: '写作专家（全书结构）', inject: '书梦技能 + 细纲 + 路由器 pack（全书）',
    contract: 'full-review', forbid: '草稿过程文件 / 作者自评',
  }
  if (s.startsWith('reader')) return {
    agent: '普通读者', inject: '正文（按卷投喂）',
    contract: 'reader', forbid: '任何设定 / 大纲 / 技能 / 作者意图',
  }
  if (s.startsWith('regression')) return {
    agent: '写作专家（回归）', inject: '书梦技能 + 细纲 + 路由器 pack + 新旧差异',
    contract: 'regression', forbid: '读者意见原文',
  }
  return null
}
