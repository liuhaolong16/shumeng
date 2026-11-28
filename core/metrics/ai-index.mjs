/**
 * AI 味指数（C2）—— 0–10 分 + 12 项量化
 * ==================================================================
 * 为什么要有：现有 `prose-qc` 只给「命中几条规则」，作者不知道「我这章到底多像 AI」，
 * 也不知道**是哪几项把它拉高的**。竞品（网文工坊 aidetect）给 0–10 指数 + 分项定位，
 * 这是我们在"写得像人"这件事上最明显的一处落后。
 *
 * 设计纪律：
 *   · **纯确定性**，不调模型，可复现；
 *   · 12 项各自给「原始值（每千字或比例）」与「对总分的贡献」，作者能看出改哪里；
 *   · 分数有上下界 0–10，且**不把"短文本"判成高分**（样本不足只给区间提示）；
 *   · 这不是判决，是体温计——文风档要求长句时，句长波动高不一定是坏事，所以分项都可解释。
 */

/** 12 项指标定义：id / 说明 / 抽取函数 / 折算权重 */
export const AI_METRICS = [
  { id: 'simile', label: '比喻堆砌', hint: '像/仿佛/宛如/如同 每千字', per: 1000, re: /像|仿佛|宛如|好比|如同/g, weight: 0.9 },
  { id: 'degree', label: '程度副词', hint: '非常/十分/极其 每千字', per: 1000, re: /非常|十分|极其|格外|异常|特别|相当|颇为|极为|分外/g, weight: 1.0 },
  { id: 'cliche', label: '套话开场', hint: '说白了/不得不说/值得一提 每千字', per: 1000, re: /说白了|不得不说|事实上|总而言之|换句话说|与此同时|值得一提的是|不难看出|众所周知/g, weight: 1.2 },
  { id: 'abstract', label: '抽象名词', hint: '感觉/气息/意味/存在 每千字', per: 1000, re: /感觉|意识|情绪|氛围|气息|意味|存在|灵魂|命运|宿命/g, weight: 1.0 },
  { id: 'connector', label: '连接词链', hint: '于是/然后/接着/随后 每千字', per: 1000, re: /于是|然后|接着|随后|紧接着|与此同时|随即/g, weight: 0.8 },
  { id: 'dash', label: '破折省略号', hint: '—— 与 …… 每千字', per: 1000, re: /——|……|--/g, weight: 0.5 },
  { id: 'fourChar', label: '四字格密度', hint: '四字成语式词组占句尾比例', per: 0, special: 'fourChar', weight: 0.6 },
  { id: 'repeatOpener', label: '句首重复', hint: '同一两字句首的占比', per: 0, special: 'repeatOpener', weight: 0.9 },
  { id: 'sentLenCV', label: '句长波动', hint: '句长变异系数（越小越像 AI）', per: 0, special: 'sentLenCV', weight: 1.1 },
  { id: 'paraLenCV', label: '段长波动', hint: '段长变异系数', per: 0, special: 'paraLenCV', weight: 0.8 },
  { id: 'dialogueRatio', label: '对白占比', hint: '对白字数 / 全文字数（太低偏叙述腔）', per: 0, special: 'dialogueRatio', weight: 0.7 },
  { id: 'summaryTail', label: '总结句收尾', hint: '段末以 于是/从此/就这样 收束', per: 0, special: 'summaryTail', weight: 0.9 },
]

const cjk = (s) => (String(s).match(/[\u4e00-\u9fa5]/g) || []).length
const per1k = (n, chars) => (chars > 0 ? (n / chars) * 1000 : 0)

const splitSentences = (t) => String(t).split(/[。！？!?…]+/).map((s) => s.trim()).filter(Boolean)
const splitParas = (t) => String(t).split(/\n{2,}/).map((s) => s.trim()).filter(Boolean)
const cv = (arr) => {
  if (!arr.length) return 0
  const mean = arr.reduce((a, b) => a + b, 0) / arr.length
  if (!mean) return 0
  const sd = Math.sqrt(arr.reduce((a, b) => a + (b - mean) ** 2, 0) / arr.length)
  return sd / mean
}

/**
 * 算 12 项原始值
 * @returns {{chars:number, raw:Record<string,number>, sentences:number, paragraphs:number}}
 */
export function measureAiMetrics(text) {
  const src = String(text || '')
  const body = src.replace(/^#.*$/gm, '').replace(/<!--[\s\S]*?-->/g, '')
  const chars = cjk(body)
  const sentences = splitSentences(body)
  const paras = splitParas(body)
  const raw = {}

  for (const m of AI_METRICS) {
    if (m.per) {
      const n = (body.match(m.re) || []).length
      raw[m.id] = Math.round(per1k(n, chars) * 100) / 100
    }
  }

  /* 四字格：句尾前四个汉字为一组且整句无标点中断（近似成语/套语） */
  {
    let n = 0
    for (const s of sentences) if (/[\u4e00-\u9fa5]{4}$/.test(s.replace(/[」』”"]$/, ''))) n++
    raw.fourChar = sentences.length ? Math.round((n / sentences.length) * 1000) / 10 : 0
  }

  /* 句首重复：取每句前两字，最高频占比 */
  {
    const heads = sentences.map((s) => s.replace(/^[「『“"]/, '').slice(0, 2)).filter((x) => cjk(x) === 2)
    const cnt = new Map()
    for (const h of heads) cnt.set(h, (cnt.get(h) || 0) + 1)
    const top = Math.max(0, ...cnt.values())
    raw.repeatOpener = heads.length ? Math.round((top / heads.length) * 1000) / 10 : 0
  }

  raw.sentLenCV = Math.round(cv(sentences.map((s) => cjk(s))) * 100) / 100
  raw.paraLenCV = Math.round(cv(paras.map((p) => cjk(p))) * 100) / 100

  {
    const dlg = (body.match(/[「『“"][^」』”"]{1,400}[」』”"]/g) || []).join('')
    raw.dialogueRatio = chars ? Math.round((cjk(dlg) / chars) * 1000) / 10 : 0 // 千分比
  }

  {
    let n = 0
    for (const p of paras) {
      const last = splitSentences(p).pop() || ''
      if (/^(于是|所以|因此|从此|就这样|最终|最后)/.test(last)) n++
    }
    raw.summaryTail = paras.length ? Math.round((n / paras.length) * 1000) / 10 : 0
  }

  return { chars, raw, sentences: sentences.length, paragraphs: paras.length }
}

/** 每项「多少算多」的参考线：超过 start 开始计分，到 full 拿满该权重 */
const THRESHOLDS = {
  simile: { start: 2, full: 12 },
  degree: { start: 1.5, full: 10 },
  cliche: { start: 0.3, full: 4 },
  abstract: { start: 2, full: 14 },
  connector: { start: 2, full: 12 },
  dash: { start: 2, full: 12 },
  fourChar: { start: 80, full: 400 },
  repeatOpener: { start: 120, full: 400 },
  sentLenCV: { start: 0.55, full: 0.15, invert: true }, // CV 越小越像 AI
  paraLenCV: { start: 0.55, full: 0.15, invert: true },
  dialogueRatio: { start: 60, full: 0, invert: true },   // 对白千分比越低越像 AI
  summaryTail: { start: 100, full: 600 },
}

const amount = (v, th) => {
  const { start, full } = th
  if (th.invert) {
    if (v >= start) return 0
    if (v <= full) return 1
    return (start - v) / (start - full)
  }
  if (v <= start) return 0
  if (v >= full) return 1
  return (v - start) / (full - start)
}

/**
 * 0–10 指数
 * @param {string} text
 * @returns {{score:number, band:string, chars:number, metrics:Array, top:Array, note:string, insufficient:boolean}}
 */
export function aiIndex(text) {
  const m = measureAiMetrics(text)
  const items = AI_METRICS.map((def) => {
    const value = m.raw[def.id] ?? 0
    const a = amount(value, THRESHOLDS[def.id])
    return {
      id: def.id,
      label: def.label,
      hint: def.hint,
      value,
      weight: def.weight,
      amount: Math.round(a * 100) / 100,
      contribution: Math.round(a * def.weight * 100) / 100,
    }
  })
  const totalWeight = AI_METRICS.reduce((s, x) => s + x.weight, 0)
  const sum = items.reduce((s, x) => s + x.contribution, 0)
  const score = Math.max(0, Math.min(10, Math.round((sum / totalWeight) * 10 * 10) / 10))
  const top = [...items].sort((a, b) => b.contribution - a.contribution).filter((x) => x.contribution > 0).slice(0, 4)

  /* 样本不足：<600 字时指数不稳定，必须显形，不许拿 200 字判「很 AI」 */
  const insufficient = m.chars < 600
  const band = insufficient ? '样本不足' : score <= 2.5 ? '很低' : score <= 4.5 ? '偏低' : score <= 6.5 ? '中等' : score <= 8 ? '偏高' : '很高'

  return {
    score,
    band,
    chars: m.chars,
    sentences: m.sentences,
    paragraphs: m.paragraphs,
    metrics: items,
    top,
    insufficient,
    note: insufficient
      ? `只有 ${m.chars} 字，指数不稳定：只当参考，别据此改稿（建议 ≥600 字再看）`
      : top.length
        ? '拉高指数的主要是：' + top.map((x) => `${x.label}（${x.value}）`).join('、')
        : '没有明显拉高项',
  }
}
