/**
 * 书梦 · AI 痕迹分层定位（trace layers）
 * ============================================================
 * 为什么单独做一层：单点「AI 味密度」告诉你有多少，但不告诉你**在哪一层**。
 * 词层能一键替换、句层要重组、段层要调结构、章层要重写开头——四层的修法完全不同。
 *
 * 纪律：
 *   ① 只判**机械可证**的形态（regex / 长度 / 重复），不判文笔好坏；
 *   ② 每层给 `evidence`（原文片段）与 `fix`（怎么改），不给分数；
 *   ③ 引号内的人物台词**不计入词层/句层**（台词是人物语气，不是叙述者的 AI 味）；
 *   ④ 判不了就 skipped（样本 < 200 字），绝不当通过。
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const DATA = path.resolve(HERE, '..', 'data', 'trace-layers.json')

let cache = null
export function loadTraceLayers(file = DATA) {
  if (cache && file === DATA) return cache
  const j = JSON.parse(fs.readFileSync(file, 'utf8'))
  if (file === DATA) cache = j
  return j
}

/** 去掉引号内台词（只留叙述文本）；返回 {narrative, dialogueChars} */
export function splitDialogue(text) {
  let dialogueChars = 0
  const narrative = String(text || '').replace(/[“"「『]([^”"」』]{0,400})[”"」』]/g, (_m, inner) => {
    dialogueChars += inner.length
    return '　'
  })
  return { narrative, dialogueChars }
}

const count = (s, re) => (re ? (s.match(new RegExp(re.source, 'g')) || []).length : 0)

/**
 * 分层定位。
 * @param {string} text 一章正文
 * @returns {{applicable:boolean, reason?:string, layers:Array, total:number, verdict:string}}
 */
export function traceLayers(text, opts = {}) {
  const model = opts.model || loadTraceLayers(opts.file)
  const raw = String(text || '').replace(/<!--[\s\S]*?-->/g, '')
  const chars = raw.replace(/\s/g, '').length
  if (chars < (opts.minChars || 200)) {
    return { applicable: false, reason: `样本 ${chars} 字 < 200：分层定位不适用`, layers: [], total: 0, verdict: 'skipped' }
  }
  const { narrative, dialogueChars } = splitDialogue(raw)
  const rules = model.rules || {}
  const layers = []

  /* ── 词层 ── */
  {
    const hits = []
    for (const r of rules.word || []) {
      const re = new RegExp(r.re, 'g')
      let m
      while ((m = re.exec(narrative))) {
        hits.push({ rule: r.id, evidence: m[1] || m[0], at: m.index, fix: r.fix })
      }
    }
    const per1000 = hits.length / (chars / 1000)
    const t = (model.layers.find((l) => l.id === 'word') || {}).threshold || {}
    const state = per1000 >= (t.per1000Fail || 16) ? 'fail' : per1000 >= (t.per1000Warn || 8) ? 'warn' : 'pass'
    layers.push({ id: 'word', name: '词层', state, hits: hits.slice(0, 12), count: hits.length, per1000: Number(per1000.toFixed(1)) })
  }

  /* ── 句层 ── */
  {
    const hits = []
    const sentences = narrative.split(/[。！？!?]/).map((s) => s.trim()).filter(Boolean)
    for (const r of rules.sentence || []) {
      if (!r.re) continue
      const re = new RegExp(r.re, 'g')
      let m
      while ((m = re.exec(narrative))) hits.push({ rule: r.id, evidence: m[1] || m[0], at: m.index, fix: r.fix })
    }
    const t = (model.layers.find((l) => l.id === 'sentence') || {}).threshold || {}
    const longOnes = sentences.filter((s) => s.length > (t.longSentenceChars || 60))
    for (const s of longOnes.slice(0, 6)) hits.push({ rule: 'long-sentence', evidence: `${s.slice(0, 24)}…（${s.length} 字）`, at: -1, fix: '拆句' })
    const state = hits.length >= (t.longSentenceWarn || 5) ? 'warn' : 'pass'
    layers.push({ id: 'sentence', name: '句层', state, hits: hits.slice(0, 12), count: hits.length, sentences: sentences.length })
  }

  /* ── 段层 ── */
  {
    const paras = narrative.split(/\n+/).map((p) => p.trim()).filter(Boolean)
    const hits = []
    const t = (model.layers.find((l) => l.id === 'paragraph') || {}).threshold || {}
    const openings = paras.map((p) => p.slice(0, 1))
    let run = 1
    for (let i = 1; i < openings.length; i += 1) {
      if (openings[i] && openings[i] === openings[i - 1]) {
        run += 1
        if (run >= (t.sameOpeningWarn || 3)) hits.push({ rule: 'same-opening', evidence: `连续 ${run} 段以「${openings[i]}」开头`, at: i, fix: '换语序/换起点' })
      } else run = 1
    }
    const oneSentence = paras.filter((p) => (p.match(/[。！？]/g) || []).length <= 1)
    const ratio = paras.length ? oneSentence.length / paras.length : 0
    if (ratio >= (t.oneSentenceParaRatioWarn || 0.35)) {
      hits.push({ rule: 'one-sentence-para', evidence: `单句段 ${oneSentence.length}/${paras.length}（${(ratio * 100).toFixed(0)}%）`, at: -1, fix: '合并或补细节' })
    }
    layers.push({ id: 'paragraph', name: '段层', state: hits.length ? 'warn' : 'pass', hits, count: hits.length, paragraphs: paras.length })
  }

  /* ── 章层 ── */
  {
    const hits = []
    const head = narrative.trim().slice(0, 40)
    const tail = narrative.trim().slice(-80)
    for (const r of rules.chapter || []) {
      const re = new RegExp(r.re)
      const target = r.id === 'weather-opening' ? head : tail
      const m = target.match(re)
      if (m) hits.push({ rule: r.id, evidence: String(m[1] || m[0]).slice(0, 40), at: -1, fix: r.fix })
    }
    layers.push({ id: 'chapter', name: '章层', state: hits.length ? 'warn' : 'pass', hits, count: hits.length })
  }

  const total = layers.reduce((n, l) => n + l.count, 0)
  const verdict = layers.some((l) => l.state === 'fail') ? 'fail' : layers.some((l) => l.state === 'warn') ? 'warn' : 'pass'
  return { applicable: true, layers, total, chars, dialogueChars, verdict }
}

/** 只取要改的前 N 条（按层序：词 → 句 → 段 → 章），给「先改哪」提供顺序 */
export function topFixes(result, n = 5) {
  const out = []
  for (const l of (result && result.layers) || []) {
    for (const h of l.hits || []) {
      out.push({ layer: l.id, layerName: l.name, rule: h.rule, evidence: h.evidence, fix: h.fix })
      if (out.length >= n) return out
    }
  }
  return out
}
