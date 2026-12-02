/**
 * 书梦 · 小说线 v2 · 审查角色契约（四类）
 * ============================================================
 * 为什么单独一层：审查最容易变成「再读一遍夸两句」。这里把
 * **注入面 / 必答问题 / 返回结构**写死，主 agent 直接拿去派子 agent；
 * 不给自由度的地方就不给，该让 AI 发挥的地方（评分与文风判断）留给 AI。
 *
 * 四类：
 *   volume-review  每写完一卷：衔接 / 连贯 / 完整 / 吸引力 / 主题 / 伏笔 / 成长 / 返工
 *   full-review    全书写完：完成度 / 质量 / 线索回收 / 结构 / 返工判定
 *   reader         普通读者：只读正文，无任何设定 / 技能 / 作者意图
 *   regression     返工之后：有没有改坏（只查回归，不重新提创作意见）
 *
 * 🔴 纪律：本文件只产**契约与骨架文本**，不产评价、不判分——评分由子 agent 填。
 *   循环规则（打回→改→重审→再读→直到读者挑不出毛病）由 orchestrator 执行，
 *   本文件只提供每一轮的契约。
 */

export const REVIEW_KINDS = Object.freeze(['volume-review', 'full-review', 'reader', 'regression'])

/** 注入面：写死，防止主 agent 一股脑把整本书塞给审查者。 */
export const REVIEW_INJECT = Object.freeze({
  'volume-review': ['shumeng 技能', '本卷卷纲（含卷简介）', '故事简介', '路由器 pack（本卷）'],
  'full-review': ['shumeng 技能', '细纲', '故事简介', '路由器 pack（全书）'],
  reader: ['正文（按卷投喂）'],
  regression: ['shumeng 技能', '细纲', '路由器 pack', '上一版与新版差异'],
})

/** 明确不给：防止审查者拿作者自评当依据、拿答案去圆。 */
export const REVIEW_FORBID = Object.freeze({
  'volume-review': ['其他卷的卷纲', '全书大纲原文', '作者自评'],
  'full-review': ['草稿过程文件', '作者自评'],
  reader: ['任何设定、大纲、技能、作者意图'],
  regression: ['读者意见原文（避免照着意见自我辩护）'],
})

/** 必答问题：逐条答，不合并。每条都指向用户明确提出的审查点。 */
export const REVIEW_QUESTIONS = Object.freeze({
  'volume-review': [
    '章与章之间的衔接：上一章怎么收、下一章怎么接，有没有断口？',
    '本卷作为一条完整弧线：起、承、转、合是不是齐的？',
    '本卷要表达的（卷纲里的 goal / 主题）有没有真的落在情节上？',
    '吸引力：本卷有没有至少两处「非看下去不可」的推动？',
    '要回收的伏笔与线索：埋的还在不在、收的有没有兑现？',
    '人物成长与关系推进：本卷结束时，主角和关键关系与卷初相比变了什么？',
    '写作质量：语感、节奏、对话、场景，哪几段必须返工？',
    '返工判定：本卷要不要打回重写（重写哪几章），还是只修文面？',
  ],
  'full-review': [
    '完成度：细纲列的每一章是否都写到了，漏了什么？',
    '全书结构：三到五处最明显的塌陷在哪（哪几章水、哪几章挤）？',
    '线索链与伏笔：全部收口了吗？有没有埋了不认账的？',
    '主线与副线：副线有没有吃掉主线篇幅？',
    '写作质量：如果只能改五处，改哪五处收益最大？',
    '返工判定：整本重写 / 局部重写 / 只修文面，三选一并给依据。',
  ],
  reader: [
    '读到哪里最想往下翻？读到哪里想退出？（给章号）',
    '有没有看不懂的地方：谁在说话、为什么这么做、时间线跳了吗？',
    '最喜欢 / 最讨厌的角色是谁，为什么？',
    '故事有没有打动你？哪一段让你停下来重读了一遍？',
    '如果只能提一条建议，改哪里？',
  ],
  regression: [
    '这一版改动，有没有引入与设定 / 人物卡 / 关系图冲突的地方？',
    '有没有把上一版已经成立的因果改断？',
    '节奏有没有因为加内容而塌？',
    '改动是否解决了上一轮意见，且没有顺手删掉别的伏笔？',
  ],
})

const CLOSE = Object.freeze({
  'volume-review': '只判本卷，不越界评下一卷；返工结论必须落到「重写哪几章」。',
  'full-review': '给结论不要给情绪；每条结论必须指到章号或段落。',
  reader: '你只是一个读者，不知道任何设定；看不懂就说看不懂，不要替作者圆。',
  regression: '只查「改坏没改坏」，不许重新提创作意见。',
})

const ROLE = Object.freeze({
  'volume-review': '写作专家（旁观者视角，只审这一卷）',
  'full-review': '写作专家（全书结构视角）',
  reader: '普通读者（无任何背景信息）',
  regression: '写作专家（只做回归检查）',
})

/**
 * 组装一个审查子 agent 的契约。
 * @param {string} kind volume-review|full-review|reader|regression
 * @param {{book?:string, volume?:number, mode?:'half'|'full'}} opts
 */
export function buildReviewContract(kind, opts = {}) {
  if (!REVIEW_KINDS.includes(kind)) throw new Error(`未知审查角色：${kind}`)
  const book = String(opts.book || '<书>')
  const volume = opts.volume ? Number(opts.volume) : null
  const target = kind === 'volume-review' ? `${book} 第 ${volume || '?'} 卷` : book
  return {
    ok: true,
    kind,
    target,
    role: ROLE[kind],
    inject: [...REVIEW_INJECT[kind]],
    forbid: [...REVIEW_FORBID[kind]],
    questions: [...REVIEW_QUESTIONS[kind]],
    outputSchema: {
      verdict: 'pass | rework | blocked',
      scores: kind === 'reader' ? null : {
        衔接: '0-10', 连贯: '0-10', 完整: '0-10', 吸引力: '0-10',
        主题兑现: '0-10', 伏笔回收: '0-10', 人物成长: '0-10', 文面: '0-10',
      },
      mustFix: [{ where: '章号/段落', what: '问题', why: '依据', how: '改法' }],
      keep: ['这一版做对了、改的时候不许动的'],
      next: '下一步给主 agent 的一句话指令',
    },
    close: CLOSE[kind],
    note: '子 agent 不再向用户提问；判不了写 skipped 并说明缺什么。',
  }
}

/** 渲染成可直接派发的提示词骨架。 */
export function renderReviewPrompt(kind, opts = {}) {
  const c = buildReviewContract(kind, opts)
  const lines = [
    `# 角色：${c.role}`,
    `# 任务：审 ${c.target}`,
    '',
    '## 只给你这些（别去要别的）',
    ...c.inject.map((x) => `· ${x}`),
    '',
    '## 明确不给你',
    ...c.forbid.map((x) => `· ${x}`),
    '',
    '## 必答（逐条答，不合并）',
    ...c.questions.map((q, i) => `${i + 1}. ${q}`),
    '',
    '## 返回结构（JSON）',
    '```json',
    JSON.stringify(c.outputSchema, null, 2),
    '```',
    '',
    `## 纪律：${c.close}`,
    '',
    `> ${c.note}`,
  ]
  return { ...c, prompt: lines.join('\n') }
}

/**
 * 审查循环规则（orchestrator 用；本函数只算状态，不执行）。
 * 用户口径：卷审/首次全文审若打回，改完必须重审才能往下走；
 * 读者挑不出毛病（verdict=pass 且 mustFix 为空）才收尾。
 */
export function reviewLoopState(history = []) {
  const rounds = Array.isArray(history) ? history : []
  const last = rounds.at(-1) || null
  const lastReader = rounds.filter((r) => r.kind === 'reader').at(-1) || null
  const readerClean = Boolean(lastReader && lastReader.verdict === 'pass' && !(lastReader.mustFix || []).length)
  const blocked = Boolean(last && last.verdict === 'blocked')
  return {
    ok: readerClean && !blocked,
    rounds: rounds.length,
    lastKind: last ? last.kind : null,
    lastVerdict: last ? last.verdict : null,
    readerClean,
    needRework: Boolean(last && last.verdict === 'rework'),
    next: blocked ? '终止：审查被阻断，交人判'
      : readerClean ? '收尾：读者已挑不出毛病'
        : last && last.verdict === 'rework' ? '打回：改完后从该轮审查类型重新过一遍'
          : '继续下一轮审查',
  }
}
