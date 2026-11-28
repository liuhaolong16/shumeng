/**
 * 文风库运行时（style corpus runtime）
 * ============================================================================
 * 修的是什么：`lib/style-corpus.json` 与 `lib/style-profiles.json` 建好之后**没有任何代码读它**——
 * 只有 `tools/build-style-corpus.mjs` 自己写自己、`--compare` 没人调用。于是「文风库」
 * 是一份数据文件，不是一项能力：生成时不参考，写完后不对比，用户也没有入口。
 *
 * 本模块把它接成三层，全部纯本地、不联网、不调模型：
 *   1. `analyzeTextFeatures(text)` —— 量化特征（句长/段长/对话占比/口语词/AI 词/数字密度）
 *   2. `compareStyle(text, ref)`   —— 拿自己的稿子和「逐字样本」或「文风档案」比，给出逐维偏差
 *   3. `buildStylePromptBlock(...)` —— 把档案变成**可直接进提示词**的写作目标块
 *
 * 两个真源，分工写清（不许混）：
 *   · `lib/style-corpus.json`   逐字样本 + **实测**特征（可逐字对照）
 *   · `lib/style-profiles.json` 文风档案：目标区间 + 可执行手法 + 题材映射（2026-11-07 起 8 类）
 *
 * 口径（写死在代码里，避免下一个人重新发明）：
 *   · 对话占比 = **以引号开头的行** / 非空行（内联引号不计；样本 01/02 就是这个口径）
 *   · 口语词 / AI 词在**对比时换算成每千字**，因为样本 1173 字、章节 5000 字，绝对数不可比
 *     （这是原 `--compare` 的真实缺陷：拿 18 次口语 vs 5000 字稿子的 18 次，会判「一样」）
 */

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
/* 数据随包走（`skills/shumeng/data/`），不跟代码放一起：
 * 插件侧 `lib/style-corpus.mjs` 只是 re-export，若这里仍按 HERE 找 JSON，
 * 迁包后就会读不到 → novel-style-fit 变 skipped（本仓已实测踩过）。
 * 独立使用时数据在包内；宿主可用 SHUMENG_DATA_DIR 指向自己的数据目录。 */
export const DATA_DIR = process.env.SHUMENG_DATA_DIR || path.join(HERE, '..', '..', 'data')
export const CORPUS_DIR = path.join(DATA_DIR, 'style-corpus')
export const CORPUS_FILE = path.join(DATA_DIR, 'style-corpus.json')
export const PROFILES_FILE = path.join(DATA_DIR, 'style-profiles.json')

/** 口语杂质词（人写的会有，AI 很少） */
export const COLLOQUIAL = ['甭', '咋', '婆娘', '运道', '愣', '啥', '咱', '呗', '啊', '嘛', '得亏', '管他', '反正', '就那么', '谁知道', '罢了', '可不', '甭管']
/** AI 高频词（这些多 = AI 味重） */
export const AI_WORDS = ['仿佛', '似乎', '宛如', '一丝', '一抹', '一股', '不禁', '不由', '缓缓', '静静', '默默', '深深地', '渐渐', '愈发']

const readJson = (p) => {
  try {
    if (!fs.existsSync(p)) return { ok: false, reason: `文件不存在：${p}`, data: null }
    const raw = fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, '')
    const data = JSON.parse(raw)
    if (!data || typeof data !== 'object') return { ok: false, reason: `不是对象：${p}`, data: null }
    return { ok: true, data, reason: '' }
  } catch (e) {
    return { ok: false, reason: `解析失败：${String((e && e.message) || e)}`, data: null }
  }
}

/**
 * 去掉 Markdown 装饰后统计特征。
 * 与 `tools/build-style-corpus.mjs` 原实现同口径，只是搬到这里做**单一真源**。
 */
export function analyzeTextFeatures(text, { name = '' } = {}) {
  const raw = String(text || '').replace(/<!--[\s\S]*?-->/g, '')
  const body = raw
    .split('\n')
    .filter((l) => !l.startsWith('#') && !l.startsWith('>') && !l.trim().startsWith('---'))
    .join('\n')

  // 段落 = 连续非空行（中文小说里一段常跨多行）
  const paras = []
  {
    let cur = []
    for (const line of body.split('\n')) {
      if (line.trim()) cur.push(line.trim())
      else if (cur.length) { paras.push(cur.join('')); cur = [] }
    }
    if (cur.length) paras.push(cur.join(''))
  }
  /* 2026-11-17 记录一个**已确认但暂不改**的度量缺陷（不是忘了，是有前置条件）：
   * 断句只认 。！？…；，中文对白常用「你还站到什么时候」这种句末在引号外的写法，
   * 于是整段被算成一句长句（同一段实测：只认旧规则 48 字，认「」后 24 字），
   * 句均 / p90 会虚高，可能把明显偏短的稿子量成「落在区间内」。
   * 改它会重算全部 57 个逐字样本与 14 个档案区间 —— 实测直接改会让
   * style-corpus 运行时门红（12 个样本自比出现 1–2 维偏离、1 个档案越界），
   * 而 `tools/build-style-corpus.mjs` 重采后会把「逆赛博朋克（自产）」样本的档案归属写空。
   * 所以**先修重采链路，再改度量**；顺序反了就是把尺子改长还拿旧刻度比。
   * 待办：修 build-style-corpus 的自产样本归属 → 断句补「」』 → 全量重采 → 复跑门。 */
  const sentences = body.split(/(?<=[。！？…；])/).map((s) => s.trim()).filter((s) => s.length > 1 && s.length <= 200)
  const lens = sentences.map((s) => s.length)
  const avg = lens.length ? lens.reduce((a, b) => a + b, 0) / lens.length : 0
  const std = lens.length ? Math.sqrt(lens.reduce((a, b) => a + (b - avg) ** 2, 0) / lens.length) : 0
  const sorted = [...lens].sort((a, b) => a - b)
  const p50 = sorted[Math.floor(sorted.length * 0.5)] || 0
  const p90 = sorted[Math.floor(sorted.length * 0.9)] || 0

  const lines = body.split('\n').filter((l) => l.trim())
  /* 2026-11-17：只补上单书名号 『』（口述/内白对白），**判定口径保持"行首是引号"不动**——
   * 曾试过改成"行内含引号对就算对话行"，结果 12 个逐字样本自比出现 1–2 维偏离，
   * 把 style-corpus 的运行时门（自比 0 偏离）弄红了：**改度量口径必须连同全部基准一起重采**，
   * 否则就是把尺子改长再拿旧刻度比。本次只改断句（补「」』），不动对话行口径。 */
  const dialogueLines = lines.filter((l) => /^["“「]/.test(l.trim())).length
  // 引号内字符占比：比「对话行占比」稳（不受一句一段/换行习惯影响）
  let quoteChars = 0
  for (const m of body.matchAll(/[“"「]([^”"」]{1,400})[”"」]/g)) quoteChars += m[0].length

  const countWords = (list) => list.reduce((n, w) => n + (body.split(w).length - 1), 0)
  const digits = (body.match(/\d+(\.\d+)?%?/g) || []).length
  const chars = (body.match(/[\u4e00-\u9fa5]/g) || []).length

  return {
    name,
    chars,
    paras: paras.length,
    sentences: sentences.length,
    avgSentenceLen: +avg.toFixed(1),
    sentenceLenStd: +std.toFixed(1),
    p50SentenceLen: p50,
    p90SentenceLen: p90,
    maxSentenceLen: lens.length ? Math.max(...lens) : 0,
    minSentenceLen: lens.length ? Math.min(...lens) : 0,
    avgParaChars: paras.length ? +(chars / paras.length).toFixed(1) : 0,
    dialogueLineRatio: lines.length ? +(dialogueLines / lines.length).toFixed(2) : 0,
    dialogueCharRatio: (() => {
      // 分母用「去空白后的全文字符数」：引号内字本来就是字符数，拿汉字数当分母会 >100%
      const all = body.replace(/\s/g, '').length
      return all ? +(quoteChars / all).toFixed(2) : 0
    })(),
    colloquialCount: countWords(COLLOQUIAL),
    aiWordCount: countWords(AI_WORDS),
    digitDensity: chars ? +((digits / chars) * 1000).toFixed(1) : 0,
    exclaimCount: (body.match(/[！!]/g) || []).length,
    questCount: (body.match(/[？?]/g) || []).length,
    ellipsisCount: (body.match(/……/g) || []).length,
    dashCount: (body.match(/——/g) || []).length,
  }
}

/**
 * 文风度量 **v2：分层口径**（N-1055，2026-11-20）
 * ============================================================================
 * 为什么要有第二套：`analyzeTextFeatures` 是**混合口径**——它把旁白与对白混在一起断句、
 * 把「一句对白一行」也当成一个段落。实测代价（《你叫我努力？我早就躺平了》第 1 章，3810 汉字）：
 *   混合：句均 17.1 / p90 31 / 段均 23.7 / 对话行占比 0.47
 *   分层：叙述 20.5 / 32 / 37.1；对话 8.0 / p90 18 / 行均 9.9；对话字占比 0.16
 * 同一份稿子，混合口径把「叙述段偏短」量成 23.7（虚低 36%）、把「对话占比」量成 0.47（虚高 3 倍），
 * 结论方向都会错（写作指南 §10：段与句必须分开量，且段统计要排除对话行）。
 *
 * 口径写死在这里（三条，缺一条结论就会偏）：
 *   ① **断句补引号**：句末在 `」』` 后面的也算句末（中文对白常写成「……」整行）；
 *   ② **段落只算叙述段**：一句对白一行不算一段，另给 `dialogue.avgLineChars`；
 *   ③ **两层分别统计**：叙述层（旁白）/ 对话层，**不输出全书混合平均**。
 *
 * 兼容：`analyzeTextFeatures` 保持原样不动（旧字段语义不变），本函数是新出口。
 */
export const METRIC_VERSION = 2
/** 叙述层/对话层各自少于这么多句时，该层不判（不是通过） */
export const LAYER_MIN_SENTENCES = 20

/** v2 断句：句末补 `」』`（对白整行常见写法） */
const SPLIT_V2 = /(?<=[。！？…；」』])/
/** 行首是引号 = 对话行（与 legacy 的 dialogueLines 同口径，避免两套互相打架） */
const DLG_LINE_RE = /^["“「『]/

function splitSentencesV2(text) {
  /* 上限 800 而不是 200（N-1055）：实测 58 个真人样本里 >200 字的句子只有 3 句（最长 284），
   * 用 200 会把它们**静默丢掉**——极端情况下（整段没有标点）会让整章变成「0 句」→ 判 skipped，
   * 也就是「本该判红的超长句稿，被刻度尺吃掉了」。800 能兜住真实长句，又能挡住真·长块。 */
  return String(text || '')
    .split(SPLIT_V2)
    .map((s) => s.trim())
    .filter((s) => s.length > 1 && s.length <= 800)
}

const hanLen = (t) => (String(t || '').match(/[\u4e00-\u9fa5]/g) || []).length
const round1 = (x) => Math.round(Number(x) * 10) / 10

/**
 * 分层度量。纯函数、不读盘、不联网。
 * @returns {{ok:boolean, metricVersion:number, narration:object, dialogue:object, sentences:object, note:string, reason?:string}}
 */
export function analyzeLayered(text) {
  const raw = String(text || '').replace(/<!--[\s\S]*?-->/g, '')
  const body = raw
    .split('\n')
    .filter((l) => !l.startsWith('#') && !l.startsWith('>') && !l.trim().startsWith('---'))
    .join('\n')

  /* 拆两个通道：对话行 vs 叙述块（空行分段，叙述块内多行拼成一段） */
  const dlgLines = []
  const narBlocks = []
  {
    let cur = []
    const flush = () => { if (cur.length) { narBlocks.push(cur.join('')); cur = [] } }
    for (const line of body.split('\n')) {
      const t = line.trim()
      if (!t) { flush(); continue }
      if (DLG_LINE_RE.test(t)) { flush(); dlgLines.push(t); continue }
      cur.push(t)
    }
    flush()
  }
  const narText = narBlocks.join('\n')
  const dlgText = dlgLines.map((l) => l.replace(/^["“「『]+|["”」』]+$/g, '')).join('\n')

  const narSent = splitSentencesV2(narText)
  const dlgSent = splitSentencesV2(dlgText)
  const lensOf = (arr) => arr.map((s) => s.length).sort((a, b) => a - b)
  const stat = (arr) => {
    const lens = lensOf(arr)
    const n = lens.length
    const avg = n ? lens.reduce((a, b) => a + b, 0) / n : 0
    const p50 = n ? lens[Math.floor(n * 0.5)] : 0
    const p90 = n ? lens[Math.floor(n * 0.9)] : 0
    const short = lens.filter((x) => x <= 8).length
    const long = lens.filter((x) => x > 30).length
    return {
      sentences: n, avgSentenceLen: round1(avg), p50SentenceLen: p50, p90SentenceLen: p90,
      maxSentenceLen: n ? lens[n - 1] : 0, minSentenceLen: n ? lens[0] : 0,
      shortRatio: n ? +(short / n).toFixed(2) : 0, longRatio: n ? +(long / n).toFixed(2) : 0,
      /* 连续短句串：≥5 句且每句 <12 字算一阵（"碎"是分布问题，不是存在性问题） */
      shortRuns: (() => {
        let runs = 0; let cur2 = 0
        for (const s of arr) {
          if (s.length < 12) cur2++
          else { if (cur2 >= 5) runs++; cur2 = 0 }
        }
        if (cur2 >= 5) runs++
        return runs
      })(),
    }
  }

  const narHan = hanLen(narText)
  const dlgHan = hanLen(dlgText)
  const totalHan = narHan + dlgHan
  const nar = stat(narSent)
  const dlg = stat(dlgSent)

  const narration = {
    ...nar,
    chars: narHan,
    paras: narBlocks.length,
    avgParaChars: narBlocks.length ? round1(narHan / narBlocks.length) : 0,
  }
  const dialogue = {
    ...dlg,
    chars: dlgHan,
    lines: dlgLines.length,
    avgLineChars: dlgLines.length ? round1(dlgHan / dlgLines.length) : 0,
    lineRatio: (() => {
      const all = body.split('\n').filter((l) => l.trim()).length
      return all ? +(dlgLines.length / all).toFixed(2) : 0
    })(),
    charRatio: totalHan ? +(dlgHan / totalHan).toFixed(2) : 0,
  }
  const ok = totalHan > 0
  return {
    ok,
    metricVersion: METRIC_VERSION,
    narration,
    dialogue,
    sentences: { narration: nar.sentences, dialogue: dlg.sentences },
    layersJudgeable: { narration: nar.sentences >= LAYER_MIN_SENTENCES, dialogue: dlg.sentences >= LAYER_MIN_SENTENCES },
    reason: ok ? '' : '正文为空（去掉前端注释后没有汉字）',
    note: 'v2 分层口径：断句认 `。！？…；」』`；段落只算非对话段，对话另给行均；两层分别统计，**不提供全书混合平均**。',
  }
}

/**
 * 读样本库（进程内缓存，但按文件 mtime 自愈：构建产物变了就重读，不用重启）。
 * 2026-11-08 验证时发现：宿主进程里一直拿到旧的 6 档案 / 16 样本，就是这里只认第一次读。
 */
let _corpus = null
let _corpusStamp = 0
function stampOf(file) {
  try { return fs.statSync(file).mtimeMs } catch { return 0 }
}
export function loadCorpus() {
  const stamp = stampOf(CORPUS_FILE)
  if (_corpus && _corpusStamp === stamp) return _corpus
  const r = readJson(CORPUS_FILE)
  if (!r.ok) return { ok: false, data: null, reason: r.reason, path: CORPUS_FILE }
  if (!Array.isArray(r.data.items)) return { ok: false, data: null, reason: 'style-corpus.json 缺 items 数组', path: CORPUS_FILE }
  _corpus = { ok: true, data: r.data, reason: '', path: CORPUS_FILE }
  _corpusStamp = stamp
  return _corpus
}

/** 读文风档案（档案数随 style-profiles.json；同样按 mtime 自愈） */
let _profiles = null
let _profilesStamp = 0
export function loadProfiles() {
  const stamp = stampOf(PROFILES_FILE)
  if (_profiles && _profilesStamp === stamp) return _profiles
  const r = readJson(PROFILES_FILE)
  if (!r.ok) return { ok: false, profiles: [], reason: r.reason, path: PROFILES_FILE }
  if (!Array.isArray(r.data.profiles)) return { ok: false, profiles: [], reason: 'style-profiles.json 缺 profiles 数组', path: PROFILES_FILE }
  _profiles = { ok: true, profiles: r.data.profiles, reason: '', path: PROFILES_FILE }
  _profilesStamp = stamp
  return _profiles
}

/** 清缓存（测试用；生产不需要） */
export function resetStyleCache() { _corpus = null; _profiles = null }

/** 列样本（含实测特征）
 * 2026-11-29：`available` —— 索引是 62 条（实测特征），但**随包只有 4 篇公有领域样本**，
 * 其余 58 篇是第三方节选、留仓私有。缺文件时不许假装"能读"：标 available:false，
 * 需要原文的调用方据此判 skipped，而不是读到空串当成功。 */
export function listSamples() {
  const c = loadCorpus()
  if (!c.ok) return { ok: false, items: [], baseline: null, reason: c.reason }
  const dir = CORPUS_DIR
  return {
    ok: true,
    items: c.data.items.map((x) => ({
      file: x.file,
      title: x.title,
      source: x.source,
      profileId: x.profileId || '',
      genres: Array.isArray(x.genres) ? x.genres : [],
      chars: x.chars,
      avgSentenceLen: x.avgSentenceLen,
      p90SentenceLen: x.p90SentenceLen,
      avgParaChars: x.avgParaChars,
      dialogueLineRatio: x.dialogueLineRatio,
      dialogueCharRatio: x.dialogueCharRatio != null ? x.dialogueCharRatio : null,
      colloquialPer1k: x.chars ? +((x.colloquialCount / x.chars) * 1000).toFixed(1) : 0,
      aiWordPer1k: x.chars ? +((x.aiWordCount / x.chars) * 1000).toFixed(1) : 0,
      digitDensity: x.digitDensity,
      available: Boolean(x.file) && fs.existsSync(path.join(dir, x.file)),
    })),
    baseline: c.data.baseline || null,
    reason: `${c.data.items.length} 个逐字样本（随包 ${c.data.items.filter((x) => x.file && fs.existsSync(path.join(dir, x.file))).length} 篇）`,
  }
}

/** 列文风档案（8 类） */

/** 题材词表（闭集合）：样本只允许这五个题材标签 */
export const GENRES = ['校园', '恋爱', '异世界', '战斗', '青春']

/**
 * 按题材挑逐字样本（给 resolver 做 few-shot）。
 * - genres 里只取闭集合内的词；未知词忽略、不报错
 * - 命中「至少一个题材」即算匹配；返回命中数降序（同分按文件序）
 * - profileId 给了就只在该档案内挑
 * @returns {{sample:object, matched:string[]}[]}
 */
export function pickSamplesByGenre(genres = [], { profileId = '', limit = 3 } = {}) {
  const want = (Array.isArray(genres) ? genres : [genres])
    .map((x) => String(x || '').trim())
    .filter((x) => GENRES.includes(x))
  if (!want.length) return []
  const pool = (listSamples().items || []).filter((s) => (profileId ? s.profileId === profileId : true))
  const hit = []
  for (const s of pool) {
    const sg = Array.isArray(s.genres) ? s.genres : []
    const matched = sg.filter((g) => want.includes(g))
    if (matched.length) hit.push({ sample: s, matched })
  }
  hit.sort((a, b) => b.matched.length - a.matched.length)
  return hit.slice(0, Math.max(0, limit))
}

export function listProfiles() {
  const p = loadProfiles()
  if (!p.ok) return { ok: false, profiles: [], reason: p.reason }
  return {
    ok: true,
    profiles: p.profiles.map((x) => ({
      id: x.id,
      name: x.name,
      label: x.label,
      readerState: x.readerState,
      genreIds: x.genreIds || [],
      styleIds: x.styleIds || [],
      ranges: x.ranges || {},
      techniqueCount: (x.techniques || []).length,
      source: x.source,
    })),
    reason: `${p.profiles.length} 类档案`,
  }
}

export function getProfile(id) {
  const p = loadProfiles()
  if (!p.ok) return null
  const k = String(id || '').trim()
  if (!k) return null
  return p.profiles.find((x) => x.id === k || x.name === k) || null
}

export function getSample(key) {
  const c = loadCorpus()
  if (!c.ok) return null
  const k = String(key || '').trim()
  if (!k) return null
  return (c.data.items || []).find((x) => x.file === k || x.title === k || x.name === k
    || String(x.file).replace(/\.md$/, '') === k) || null
}

/** 读某个逐字样本的原文（返回正文与来源，供 Agent 当 few-shot 参考） */
export function readSampleText(key) {
  const item = getSample(key)
  if (!item) {
    const c = loadCorpus()
    return { ok: false, text: '', item: null, reason: c.ok ? `没有这个样本：${key}` : c.reason }
  }
  const p = path.join(CORPUS_DIR, item.file)
  try {
    if (!fs.existsSync(p)) return { ok: false, text: '', item, reason: `样本文件不存在：${p}` }
    return { ok: true, text: fs.readFileSync(p, 'utf8'), item, reason: '' }
  } catch (e) {
    return { ok: false, text: '', item, reason: `读样本失败：${String((e && e.message) || e)}` }
  }
}

/**
 * 按题材选文风档案。
 * 优先级：显式 profileId > 写作风格（cnweb/jplight）> 题材 id；**都不命中就返回 null 并说明**
 * ——不猜。因为把「红楼梦式古典」按网文快规则写，是比不设风格更坏的结果。
 */
export function pickProfile({ profileId = '', genreIds = [], styleIds = [] } = {}) {
  const p = loadProfiles()
  if (!p.ok) return { ok: false, profile: null, reason: p.reason, matchedBy: '' }
  if (profileId) {
    const hit = p.profiles.find((x) => x.id === profileId || x.name === profileId)
    return hit
      ? { ok: true, profile: hit, reason: `显式指定 ${hit.id}`, matchedBy: 'explicit' }
      : { ok: false, profile: null, reason: `没有这个文风档案：${profileId}（可用：${p.profiles.map((x) => x.id).join(' / ')}）`, matchedBy: '' }
  }
  const styleKeys = (Array.isArray(styleIds) ? styleIds : []).map(String)
  if (styleKeys.length) {
    const hit = p.profiles.find((x) => (x.styleIds || []).some((s) => styleKeys.includes(String(s))))
    if (hit) return { ok: true, profile: hit, reason: `写作风格 ${styleKeys.join('/')} → ${hit.id}`, matchedBy: 'style' }
  }
  const genres = (Array.isArray(genreIds) ? genreIds : []).map(String)
  if (genres.length) {
    const scored = p.profiles
      .map((x) => ({ x, score: (x.genreIds || []).filter((g) => genres.includes(String(g))).length }))
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score)
    if (scored.length) {
      return { ok: true, profile: scored[0].x, reason: `题材 ${genres.join('/')} → ${scored[0].x.id}（命中 ${scored[0].score} 个）`, matchedBy: 'genre' }
    }
  }
  const unrouted = genres.filter((g) => NO_STYLE_ROUTE.includes(g))
  return {
    ok: false,
    profile: null,
    reason: '没有匹配到文风档案（题材/写作风格都不在映射表里）。请显式传 profileId，或先用 aigc_style_corpus action=profiles 看可用档案；**不会替你猜一个**。'
      + (unrouted.length ? ` 其中 ${unrouted.join('、')} 本来就**不路由**（${unrouted.map((g) => ({ chouxiang: '实验写法', diyirencheng: '叙事人称', screenplay: '交付形态' }[g] || '特殊 id')).join('、')}），必须显式指定档案。` : ''),
    matchedBy: '',
  }
}

const rate = (count, chars) => (chars ? +((count / chars) * 1000).toFixed(1) : 0)

/**
 * 显式不路由的题材/叙事/写作风格 id。
 * 为什么要有这张表（2026-11-07 17K 采集时补的）：此前 novel-form 有 26 个 id
 * 没有任何档案接住，`pickProfile` 只会回一句「没有匹配到」，用户看不出是**这条题材没路由**
 * 还是**自己拼错了 id**。把它们列出来，失败回执才能说清。
 * 只列「本来就不该映射到某一种文风」的三个：
 *   · chouxiang（抽象/意识流）：不是文风档，是实验写法，必须显式指定 profileId
 *   · diyirencheng（第一人称）：叙事人称，跨所有文风，映射到任一档案都会误导
 *   · screenplay（剧本化）：交付形态，不是叙述文风
 */
export const NO_STYLE_ROUTE = ['chouxiang', 'diyirencheng', 'screenplay']

/** 题材/风格 → 档案的覆盖自检：返回没被任何档案接住的 id（NO_STYLE_ROUTE 除外） */
export function auditGenreRouting(allIds = []) {
  const p = loadProfiles()
  if (!p.ok) return { ok: false, routed: 0, missing: [], reason: p.reason }
  const routed = new Set()
  for (const prof of p.profiles) {
    for (const id of prof.genreIds || []) routed.add(String(id))
    for (const id of prof.styleIds || []) routed.add(String(id))
  }
  const missing = allIds.map(String).filter((id) => !routed.has(id) && !NO_STYLE_ROUTE.includes(id))
  return {
    ok: missing.length === 0,
    routed: routed.size,
    missing,
    reason: missing.length ? `${missing.length} 个题材/风格没有文风路由：${missing.join(',')}` : `${routed.size} 个 id 都有档案接住（${NO_STYLE_ROUTE.length} 个显式不路由）`,
  }
}

/**
 * 拿一段稿子和「逐字样本」或「文风档案」比。
 *
 * @param {string} text 待比较正文
 * @param {{sampleId?:string, profileId?:string}} [ref]
 * @returns {{ok:boolean, mine:object, reference:object, dims:Array, flags:number, reason:string}}
 *
 * 判定口径（每条都能被测试复现）：
 *   · 长度类（句均/p90/段均）：样本 ±30%，档案看区间
 *   · 对话占比：绝对差 ≤0.08 算接近
 *   · 口语每千字：**少于参考的 50%** 才判「偏少」（多不是缺点）
 *   · AI 词每千字：**超过参考的 1.5 倍** 判「偏多」
 *   · 数字密度：样本 ±40%，档案看区间
 */
export function compareStyle(text, ref = {}) {
  const mine = analyzeTextFeatures(text)
  if (!mine.chars) return { ok: false, mine, reference: null, dims: [], flags: 0, reason: '正文为空，无法比较' }

  let reference = null
  let kind = ''
  if (ref.sampleId) {
    const s = getSample(ref.sampleId)
    if (!s) return { ok: false, mine, reference: null, dims: [], flags: 0, reason: `没有这个样本：${ref.sampleId}` }
    reference = {
      id: s.file, title: s.title, kind: 'sample', source: s.source,
      avgSentenceLen: s.avgSentenceLen, p90SentenceLen: s.p90SentenceLen,
      avgParaChars: s.avgParaChars, dialogueLineRatio: s.dialogueLineRatio,
      dialogueCharRatio: s.dialogueCharRatio != null ? s.dialogueCharRatio : null,
      colloquialPer1k: rate(s.colloquialCount, s.chars),
      aiWordPer1k: rate(s.aiWordCount, s.chars),
      digitDensity: s.digitDensity,
    }
    kind = 'sample'
  } else if (ref.profileId) {
    const p = getProfile(ref.profileId)
    if (!p) return { ok: false, mine, reference: null, dims: [], flags: 0, reason: `没有这个文风档案：${ref.profileId}` }
    reference = { id: p.id, title: p.name, kind: 'profile', source: p.source, ranges: p.ranges || {} }
    kind = 'profile'
  } else {
    const c = loadCorpus()
    if (!c.ok || !c.data.baseline) {
      return { ok: false, mine, reference: null, dims: [], flags: 0, reason: '既没给 sampleId/profileId，样本库也没有基线可退' }
    }
    const b = c.data.baseline
    reference = { id: 'baseline', title: '样本均值基线', kind: 'baseline', ...b }
    kind = 'baseline'
  }

  const mineRates = {
    colloquialPer1k: rate(mine.colloquialCount, mine.chars),
    aiWordPer1k: rate(mine.aiWordCount, mine.chars),
  }

  const dims = []
  const push = (key, label, mineVal, refVal, verdict, hint) => dims.push({ key, label, mine: mineVal, ref: refVal, verdict, hint })

  const inRange = (v, r) => Array.isArray(r) && r.length === 2 && v >= r[0] && v <= r[1]
  const rangeVerdict = (v, r) => {
    if (!Array.isArray(r) || r.length !== 2) return '未知'
    if (v < r[0]) return '偏低'
    if (v > r[1]) return '偏高'
    return '接近'
  }
  const refVal = (key) => {
    if (kind === 'profile') {
      const r = (reference.ranges || {})[key]
      return Array.isArray(r) ? `${r[0]}–${r[1]}` : '—'
    }
    const n = Number(reference[key])
    return Number.isFinite(n) ? n : '—'
  }

  // 句长
  if (kind === 'profile') {
    const r = (reference.ranges || {}).avgSentenceLen
    push('avgSentenceLen', '句均长度', mine.avgSentenceLen, refVal('avgSentenceLen'), rangeVerdict(mine.avgSentenceLen, r), '太长像翻译腔，太短像流水账')
  } else {
    const rv = Number(reference.avgSentenceLen)
    const d = mine.avgSentenceLen - rv
    const ok = Math.abs(d) <= Math.max(1, rv * 0.3)
    push('avgSentenceLen', '句均长度', mine.avgSentenceLen, rv, ok ? '接近' : (d > 0 ? '偏长' : '偏短'), '太长像翻译腔，太短像流水账')
  }

  // p90 句长
  if (kind === 'profile') {
    const r = (reference.ranges || {}).p90SentenceLen
    push('p90SentenceLen', 'p90 句长', mine.p90SentenceLen, refVal('p90SentenceLen'), rangeVerdict(mine.p90SentenceLen, r), '缺长句=平')
  } else {
    const rv = Number(reference.p90SentenceLen)
    const d = mine.p90SentenceLen - rv
    const ok = Math.abs(d) <= Math.max(3, rv * 0.3)
    push('p90SentenceLen', 'p90 句长', mine.p90SentenceLen, rv, ok ? '接近' : (d > 0 ? '偏长' : '偏短'), '缺长句=平')
  }

  // 段均
  if (kind === 'profile') {
    const r = (reference.ranges || {}).avgParaChars
    push('avgParaChars', '段均字数', mine.avgParaChars, refVal('avgParaChars'), rangeVerdict(mine.avgParaChars, r), '太小=一句一段，太大=手机读不下去')
  } else {
    const rv = Number(reference.avgParaChars)
    const d = mine.avgParaChars - rv
    const ok = Math.abs(d) <= Math.max(8, rv * 0.3)
    push('avgParaChars', '段均字数', mine.avgParaChars, rv, ok ? '接近' : (d > 0 ? '偏长' : '偏短'), '太小=一句一段，太大=手机读不下去')
  }

  // 对话行占比
  if (kind === 'profile') {
    const r = (reference.ranges || {}).dialogueLineRatio
    push('dialogueLineRatio', '对话行占比', mine.dialogueLineRatio, refVal('dialogueLineRatio'), rangeVerdict(mine.dialogueLineRatio, r), '太低=全是叙述')
  } else {
    const rv = Number(reference.dialogueLineRatio)
    const d = mine.dialogueLineRatio - rv
    push('dialogueLineRatio', '对话行占比', mine.dialogueLineRatio, rv, Math.abs(d) <= 0.08 ? '接近' : (d > 0 ? '偏高' : '偏低'), '太低=全是叙述')
  }

  // 引号内字占比（只在有实测样本时可比；档案里没这个目标值，不拿假数充）
  if (reference.dialogueCharRatio != null) {
    const rv = Number(reference.dialogueCharRatio)
    const d = mine.dialogueCharRatio - rv
    push('dialogueCharRatio', '引号内字占比', mine.dialogueCharRatio, rv, Math.abs(d) <= 0.12 ? '接近' : (d > 0 ? '偏高' : '偏低'), '太低=对白少，太高=像剧本')
  } else if (kind === 'profile' && Array.isArray((reference.ranges || {}).dialogueCharRatio)) {
    // 2026-11-07：有逐字样本的档案把「引号字占比」也纳入目标（按实测校准），
    // 避免只按「对话行数」判——轻小说首章内心戏长、对话行少，但引号字仍可能不少。
    const r = reference.ranges.dialogueCharRatio
    push('dialogueCharRatio', '引号内字占比', mine.dialogueCharRatio, `${r[0]}–${r[1]}`, rangeVerdict(mine.dialogueCharRatio, r), '太低=对白少，太高=像剧本')
  }

  // 口语每千字（少才判）
  {
    const rv = kind === 'profile'
      ? ((reference.ranges || {}).colloquialPer1k || [0, 0])[0]
      : Number(reference.colloquialPer1k)
    const minOk = kind === 'profile' ? inRange(mineRates.colloquialPer1k, (reference.ranges || {}).colloquialPer1k) : mineRates.colloquialPer1k >= rv * 0.5
    push('colloquialPer1k', '口语每千字', mineRates.colloquialPer1k, refVal('colloquialPer1k'), minOk ? '接近' : '偏少', '太少=太干净，像说明书')
  }

  // AI 词每千字（多才判）
  {
    const rvMax = kind === 'profile'
      ? ((reference.ranges || {}).aiWordPer1k || [0, 0])[1]
      : Number(reference.aiWordPer1k) * 1.5
    const ok = mineRates.aiWordPer1k <= rvMax
    push('aiWordPer1k', 'AI 词每千字', mineRates.aiWordPer1k, refVal('aiWordPer1k'), ok ? '接近' : '偏多', '太多=AI 味重')
  }

  // 数字密度
  if (kind === 'profile') {
    const r = (reference.ranges || {}).digitDensity
    push('digitDensity', '数字密度（‰）', mine.digitDensity, refVal('digitDensity'), rangeVerdict(mine.digitDensity, r), '太低=缺具体')
  } else {
    const rv = Number(reference.digitDensity)
    const d = mine.digitDensity - rv
    const ok = Math.abs(d) <= Math.max(1, rv * 0.4)
    push('digitDensity', '数字密度（‰）', mine.digitDensity, rv, ok ? '接近' : (d > 0 ? '偏多' : '偏少'), '太低=缺具体')
  }

  const flags = dims.filter((d) => d.verdict !== '接近' && d.verdict !== '未知').length
  return {
    ok: true,
    mine: { ...mine, ...mineRates },
    reference,
    dims,
    flags,
    reason: `对「${reference.title}」比了 ${dims.length} 维，${flags} 维偏离。**这是写作参照不是判决**——偏了不一定坏，先看具体句子。`,
    note: '对话占比口径：以引号开头的行 / 非空行（内联引号不计）；口语/AI 词已换算每千字，避免长短稿不可比。'
      + (kind === 'profile' ? '本次参照的是**人工归纳的档案区间**（不是逐字测量），偏离只说明「不像这一类」，不等于写错。' : ''),
  }
}

/**
 * 纯函数：把一组实测值与档案区间比对，返回跑出区间的项。
 * 抽出来是为了能对「判据本身」做负控（喂一个必跑出的区间，必须报）。
 */
export function rangeMisses(ranges = {}, values = {}) {
  const misses = []
  for (const [k, v] of Object.entries(values)) {
    const r = ranges[k]
    if (!Array.isArray(r) || r.length !== 2) continue
    if (typeof v !== 'number' || !Number.isFinite(v)) continue
    if (v < r[0] || v > r[1]) misses.push({ key: k, value: v, range: r })
  }
  return misses
}

/**
 * 档案区间自检：每个「有逐字样本」的档案，其样本的实测特征必须落在区间内。
 * 为什么要有：区间原来全是人工估计，实测样本 1 句均 31.6 却写着 15–25（会把自己的样本判成「偏长」）。
 * 这条门专门防「档案与样本互相打脸」；没有样本的档案不参与（不假装覆盖）。
 */
/**
 * 面板/接口用的整包 payload：档案 + 样本 + 三份体检。
 * 允许注入，便于测试失败路径（不传就走真实磁盘）。
 */
export function corpusPayload(inject = {}) {
  const p = inject.profiles || listProfiles()
  const s = inject.samples || listSamples()
  const coverage = inject.coverage || auditProfileCoverage()
  const external = inject.external || auditExternalChecks()
  const gender = inject.gender || auditGenderBalance()
  const profiles = Array.isArray(p.profiles) ? p.profiles : []
  const samples = Array.isArray(s.items) ? s.items : []
  return {
    ok: p.ok !== false && s.ok !== false && profiles.length > 0,
    profiles,
    samples,
    counts: { profiles: profiles.length, samples: samples.length },
    coverage: coverage.reason || '',
    coverageOk: coverage.ok !== false,
    external: external.reason || '',
    externalOk: external.ok !== false,
    gender,
  }
}

/**
 * 男女频平衡审计（用户 2026-11-08：不要只盯女频，两边平衡才可能得出对的答案）。
 * 口径：样本 H1 标题里带「男频 / 女频」的才算已标注；两边都要 ≥8，且差值不超过较大侧的 40%。
 * 未标注的样本（文学/轻小说/译著/规范文档）不计入两侧，但会报数量，避免「未知被当成平衡」。
 */
export function auditGenderBalance(samples = null) {
  const list = samples ? (samples.items || []) : (loadCorpus().data?.items || [])
  const has = (it, g) => String(it?.title || '').includes(g)
  const male = list.filter((it) => has(it, '男频')).length
  const female = list.filter((it) => has(it, '女频')).length
  const neutral = list.length - male - female
  const major = Math.max(male, female)
  const ok = male >= 8 && female >= 8 && Math.abs(male - female) <= Math.max(2, Math.round(major * 0.4))
  return {
    ok, male, female, neutral, total: list.length,
    reason: `男频 ${male} / 女频 ${female} / 未标注 ${neutral}（共 ${list.length}）` + (ok
      ? '：两侧样本量相当'
      : '：两侧失衡（要求各 ≥8，且差值 ≤ 较大侧的 40%）'),
  }
}

export function auditProfileCoverage() {
  const p = loadProfiles()
  const c = loadCorpus()
  if (!p.ok) return { ok: false, checked: 0, violations: [], reason: p.reason }
  if (!c.ok) return { ok: false, checked: 0, violations: [], reason: c.reason }
  const per1k = (n, chars) => (chars ? +((n / chars) * 1000).toFixed(1) : 0)
  const violations = []
  let checked = 0
  let samplesWithProfile = 0
  for (const s of c.data.items || []) {
    const prof = p.profiles.find((x) => x.id === s.profileId)
    if (!prof) continue
    samplesWithProfile++
    const r = prof.ranges || {}
    const vals = {
      avgSentenceLen: s.avgSentenceLen,
      p90SentenceLen: s.p90SentenceLen,
      avgParaChars: s.avgParaChars,
      dialogueLineRatio: s.dialogueLineRatio,
      dialogueCharRatio: s.dialogueCharRatio,
      digitDensity: s.digitDensity,
      colloquialPer1k: per1k(s.colloquialCount, s.chars),
      aiWordPer1k: per1k(s.aiWordCount, s.chars),
    }
    const misses = rangeMisses(r, vals)
    const validKeys = Object.keys(vals).filter((k) => Array.isArray(r[k]) && Number.isFinite(vals[k]))
    checked += validKeys.length
    for (const miss of misses) violations.push({ profile: prof.id, sample: s.file, ...miss })
  }
  return {
    ok: violations.length === 0,
    checked,
    samplesWithProfile,
    violations,
    reason: violations.length
      ? `${violations.length} 处实测跑出档案区间（档案与样本互相打脸）：` + violations.slice(0, 4).map((x) => `${x.profile}.${x.key}=${x.value}∉[${x.range.join(',')}]`).join('；')
      : `${samplesWithProfile} 个样本 / ${checked} 项实测特征都在所属档案区间内`,
  }
}

/**
 * 外部验证自检：用户提供的整本书（不入包、不存正文）记在 `profiles[].externalChecks`，
 * 其实测特征必须落在所属档案区间内。作用与 auditProfileCoverage 相同，但数据来源是
 * 「包外的大样本」——用来发现「只按一篇节选校准」的过拟合。
 */
export function auditExternalChecks() {
  const p = loadProfiles()
  if (!p.ok) return { ok: false, checked: 0, violations: [], reason: p.reason }
  const violations = []
  let checked = 0
  for (const prof of p.profiles) {
    for (const ext of prof.externalChecks || []) {
      const misses = rangeMisses(prof.ranges || {}, ext.features || {})
      const valid = Object.keys(ext.features || {}).filter((k) => Array.isArray((prof.ranges || {})[k]) && Number.isFinite(ext.features[k]))
      checked += valid.length
      for (const m of misses) violations.push({ profile: prof.id, check: ext.name, ...m })
    }
  }
  return {
    ok: violations.length === 0,
    checked,
    violations,
    reason: violations.length
      ? `${violations.length} 处外部样本跑出档案区间：` + violations.slice(0, 4).map((x) => `${x.profile}/${x.check}.${x.key}=${x.value}∉[${x.range.join(',')}]`).join('；')
      : `${checked} 项外部实测特征都在所属档案区间内`,
  }
}

/**
 * 把文风档案变成可直接进提示词的「写作目标块」。
 * 无样本也能用（档案自带目标区间与手法）；有逐字样本时额外提示可用工具读原文做 few-shot。
 */
export function buildStylePromptBlock(ref = {}) {
  const picked = ref.profileId || ref.genreIds || ref.styleIds
    ? pickProfile(ref)
    : { ok: false, profile: null, reason: '未给 profileId/genreIds/styleIds' }
  if (!picked.ok || !picked.profile) {
    return { ok: false, profile: null, text: '', reason: picked.reason }
  }
  const p = picked.profile
  const r = p.ranges || {}
  const fmt = (k, unit = '') => (Array.isArray(r[k]) ? `${r[k][0]}–${r[k][1]}${unit}` : '')
  const lines = []
  lines.push(`【文风档案：${p.name}（${p.id}）】`)
  lines.push(`读者此刻应当是：${p.readerState}`)
  const targets = []
  if (fmt('avgSentenceLen', ' 字')) targets.push(`句均 ${fmt('avgSentenceLen', ' 字')}`)
  if (fmt('p90SentenceLen', ' 字')) targets.push(`p90 句长 ${fmt('p90SentenceLen', ' 字')}`)
  if (fmt('avgParaChars', ' 字')) targets.push(`段均 ${fmt('avgParaChars', ' 字')}`)
  if (Array.isArray(r.dialogueLineRatio)) targets.push(`对话行占比 ${Math.round(r.dialogueLineRatio[0] * 100)}–${Math.round(r.dialogueLineRatio[1] * 100)}%`)
  if (Array.isArray(r.dialogueCharRatio)) targets.push(`引号内字占比 ${Math.round(r.dialogueCharRatio[0] * 100)}–${Math.round(r.dialogueCharRatio[1] * 100)}%`)
  if (targets.length) lines.push(`句法目标：${targets.join('；')}`)
  const techs = (p.techniques || []).slice(0, Math.max(1, Math.min(8, ref.maxTechniques || 5)))
  if (techs.length) {
    lines.push('要用的手法：')
    techs.forEach((t, i) => lines.push(`${i + 1}. ${t}`))
  }
  if ((p.avoid || []).length) lines.push('不要做的：' + p.avoid.join('；'))
  const s = ref.sampleId ? getSample(ref.sampleId) : (listSamples().ok ? listSamples().items.find((x) => x.profileId === p.id) : null)
  if (s) {
    lines.push(`本档案有逐字样本「${s.title}」（${s.chars} 字，实测：句均 ${s.avgSentenceLen} / p90 ${s.p90SentenceLen} / 段均 ${s.avgParaChars} / 引号字对话 ${Math.round((s.dialogueCharRatio || 0) * 100)}%）。`
      + `**样本只是一个实例，不是目标区间**；可调 aigc_style_corpus action=get 读原文，只学句法与节奏，不抄情节。`)
  }
  lines.push(`出处：${p.source}。区间是实读归纳的目标值，不是逐字统计。`)
  return { ok: true, profile: p, sample: s || null, text: lines.join('\n'), reason: picked.reason }
}
