/**
 * 词句层与段落层度量（2026-11-09 · 阶段二批次 1）
 *
 * 来源：番茄作家专区 43 篇写作课的蒸馏（见 docs/internal/tomato-courses/）。
 * 设计原则：
 *   1. **只做能可靠量化的**。排比、纯写景这类需要句法/语义判断的，只给 info，不进红门。
 *   2. **阈值不照抄课程**。课里写的是「单句 ≤50 字」「每段 45–75 字」，
 *      但那是课程作者的经验值；本模块把阈值放出来，必须先拿真书回测再定。
 *      教训来自 craft-rules-kit：钩子判据第一版只认 4 个标记词，两本真书全红。
 *   3. **默认级别是 warn 不是 error**。回测通过（真书不误报 + 违规稿必红）后才升 error。
 *
 * 与既有模块的分工（不要重复造）：
 *   - `prose-qc.mjs`      → 词级（套话 / 翻译腔 / 翻案腔 / 提示语冒号…），本模块不碰
 *   - `craft-rules-kit`   → 章级（开头 300 / 1 万字钩子 / 人名数 / 段数 / 对话占比 / 章末钩）
 *   - `chapter-quality`   → 长段阈值（400 字）、对话比、套话密度
 *   - **本模块**          → 句级与段级的**结构与密度**（句长分布 / 破折号 / 比喻 / 修饰堆叠 / 假排版）
 */
import fs from 'node:fs'

/**
 * 课程原文里的数字 —— **只作证据留档，不作为判定阈值**
 * （照抄会全 warn：见下方 THRESHOLDS 的回测对比）
 */
export const COURSE_THRESHOLDS = {
  sentenceMaxChars: 50,      // 24 + 26 两处独立：「一句话，最好不超过 50 个字」
  consecutiveLongMax: 2,     // 13：「连续三句以上都是长句，读者很容易走神」→ 允许 ≤2
  metaphorPerChapterMax: 2,  // 14：「比喻单章不超过 2 处」
  emDashPer1kMax: 1.0,       // 13：「标点不要滥用，尤其破折号」→ 每千字 1 个为界
  paragraphSweetMin: 45,     // 22：「每段手机阅读视角的三到五行」≈ 45–75 字
  paragraphSweetMax: 75,
  staircaseShortChars: 8,    // 13：「一句话拆成好几段…显得空」
  staircaseRunMax: 2,        // 连续 ≥3 段短段算假排版
  descRunCharsMax: 100,      // 37：「涉及和剧情相关的描写，不要连续描写超过 100 字」
}

/**
 * 实际阈值 —— **回测后定的**
 *
 * 回测样本：本机 45 章（`归墟灯录` / `第七次心跳` / `离婚协议签完他红着眼叫我别走`），≥300 字/章。
 * 做法：**取真书 p90 作为 warn 线**（只让最差 ~10% 命中），而不是课程原值。
 *
 * | 度量 | 课程原值 | 真书 p50 | p90 | max | **本文采用** |
 * |---|---|---|---|---|---|
 * | 最长句字数 | 每句 ≤50 | 150 | 240 | 442 | **>250** |
 * | 超 50 字句占比 | — | 0.105 | 0.213 | 0.371 | **>0.22** |
 * | 连续 >40 字句 | 允许 ≤2 | 3 | 4 | 7 | **>4** |
 * | 比喻数/章 | ≤2 | 3 | 9 | 11 | **>9** |
 * | 破折号/千字 | ≤1.0 | 1.31 | 3.32 | 4.32 | **>3.5** |
 * | 连续短段 | ≤2 | 2 | 4 | 7 | **>4** |
 *
 * 结论：**课程的数字是"理想值"，真书的分布是"现状"**。直接照抄会让 100% 的章命 warn，
 * 那样等于没有判据——这正是 craft-rules-kit 第一版踩过的坑。
 */
export const THRESHOLDS = {
  // 统计用（不是判定线）
  sentenceMaxChars: 50,
  longSentenceChars: 40,
  // 判定线（回测 p90）
  maxSentenceWarn: 250,
  longSentenceRatioWarn: 0.22,
  consecutiveLongWarn: 4,
  metaphorPerChapterWarn: 9,
  emDashPer1kWarn: 3.5,
  staircaseRunWarn: 4,
  staircaseShortChars: 8,
  // 并列定语：`XX的、` 连续 ≥2 次（课里"一个名词最多一个修饰"的真实特征）
  // 注意语义：adjListWarn 是"允许几处"，设 0 = 出现 1 处就提示
  adjListWarn: 0,
  /* 「少量长句才生动」——用户口径（2026-11-11）+ 本机 7 书回测。
   * 回测（>50 字句占比）：正常稿 7–24%（归墟 9.4 / 订婚宴 10.7–23 / 重生 10.9–17.3）；
   * 碎稿 0–4%（放送部 ch001 2.5、ch003 2.8；离婚协议多章 0–2）。
   * 门槛 5% + 至少 80 句，避免短篇小样本误报（离婚协议多章仅 60–75 句）。 */
  longSentenceRichMinRatio: 0.05,
  longSentenceRichMinSentences: 80,
  /* 「旁白判定他人情绪」：`——这是她/他…不高兴` = 叙述者替读者下结论（用户 2026-11-11 口径）。
   * 精确模式回测：7 本书正文 **0 命中**；宽模式 `——这是她/他` 只有 2 处，且都是正当用法
   * （「——这是她的习惯」「——这是后来我才学会的事」）——所以不能只按句式判，必须加情绪词。 */
  emotionNarrationWarn: 0,
  // 只作 info
  paragraphSweetMin: 45,
  paragraphSweetMax: 75,
  descRunCharsMax: 100,
}

/** 规则清单：每条都带课程原话 + 篇号，方便回溯「这是不是我们编的」 */
export const RULES = [
  {
    id: 'sentence-length',
    claim: '单句不超过 50 字（长句要按动作/视线/情绪变化断开）',
    evidence: '「一句话，最好不超过50个字」',
    source: '番茄课 24「场景&动作描写」/ 26「句式&对白」（两篇独立写过）',
    level: 'warn',
    reliable: true,
  },
  {
    id: 'consecutive-long',
    claim: '不要连续三句以上都是长句',
    evidence: '「连续三句以上都是长句，读者很容易读着读着就走神」',
    source: '番茄课 13「发稿前必做的四步自查」',
    level: 'warn',
    reliable: true,
  },
  {
    id: 'metaphor-cap',
    claim: '比喻单章不超过 2 处，且不要同一个喻体反复用',
    evidence: '「比喻单章不超过2处，不要同一个喻体反复使用」',
    source: '番茄课 14「给文字做减法」',
    level: 'warn',
    reliable: true,
  },
  {
    id: 'em-dash-density',
    claim: '破折号不要滥用（可换成逗号、句号或自然衔接）',
    evidence: '「标点符号不要滥用，尤其是破折号，可以替换为逗号、句号或自然衔接」',
    source: '番茄课 13「发稿前必做的四步自查」',
    level: 'warn',
    reliable: true,
  },
  {
    id: 'modifier-chain',
    claim: '注意并列定语堆叠（三项以上 `XX的、YY的、ZZ的`）—— **仅供参考，不进红门**',
    evidence: '「一个名词最多带一个修饰成分，多余的形容词全部砍掉」',
    source: '番茄课 14「给文字做减法」',
    level: 'info',
    reliable: false,
    /** 为什么降级：实测真书 45 章里有 17.8% 出现三项并列定语，
     *  其中不少是好句子（如「陈年的、混了灰的、干硬的油垢」这类必要排比）。
     *  判不出好坏 → 只做提示，不做门。这是 craft-rules-kit 第一版钩子判据的同款教训。 */
  },
  {
    id: 'staircase-paragraph',
    claim: '不要"阶梯式假排版"（一句话硬拆成好几段，信息没增加）',
    evidence: '「避免为了好看硬拆段：一句话拆成好几段，内容没增加，只会显得空」',
    source: '番茄课 13「发稿前必做的四步自查」',
    level: 'warn',
    reliable: true,
  },
  {
    id: 'paragraph-sweet-spot',
    claim: '段落长度落在手机阅读的舒适区（3–5 行 ≈ 45–75 字）',
    evidence: '「每段手机以阅读视角的三到五行左右为宜」',
    source: '番茄课 22「6 个高频雷点」',
    level: 'info',
    reliable: false,
  },
  {
    id: 'parallel-run',
    claim: '连续三个及以上排比可以删（近似判定，仅供参考）',
    evidence: '「连续三个及以上的排比直接删」',
    source: '番茄课 14「给文字做减法」',
    level: 'info',
    reliable: false,
  },
  {
    id: 'description-run',
    claim: '连续纯描写不要超过 100 字（近似判定，仅供参考）',
    evidence: '「如果涉及和剧情相关的描写，也不要连续描写超过100字」',
    source: '番茄课 37「开篇五步走（下）」',
    level: 'info',
    reliable: false,
  },
  {
    id: 'long-sentence-scarcity',
    claim: '通篇短句、几乎没有撑得住的长句——留少量长句（一口气交代动作+神态+处境）才生动',
    evidence: '用户口径（2026-11-11）：「加入少量长句才会更生动」；回测 7 书：正常稿 >50 字句占 7–24%，碎稿 0–4%',
    source: '用户口径 + 本机回测（放送部 2.5–11% / 第七次心跳 3.6–17.3% / 归墟 1.1–24% / 离婚协议 0–6.8%）',
    level: 'info',
    reliable: true,
    /** 为什么是 info 不是 warn：短剧爽文体裁本来就是短句推进（离婚协议多章 0–2%），
     *  一刀切 warn 会误伤体裁；这里只提示「可以补长句」，删不删、加不加由人决定。 */
  },
  {
    id: 'emotion-by-narration',
    claim: '不要用「——这是她/他 + 情绪词」替读者判定他人内心（第一人称尤其不许）；改写成看得到的事实 + 「我」的判断',
    evidence: '用户口径（2026-11-11）：情绪 = 身体事实 + 具体内容；「她脸上没表情——这是她真的不高兴了」被判为僵硬（旁白下结论）',
    source: '对标拆解：番茄爆款两本的「气得发抖 / 气势矮了半截」都是身体事实；本书第一人称只能写「我看到的」+「我的反应」',
    level: 'info',
    reliable: true,
    /** 为什么是 info 且必须精确匹配：`——这是` 本身是好句式（「这是后来我才学会的事」「这是跟宫原慎学的」
     *  都是事实来源），正则只在「——这是她/他 + 12 字内出现情绪词」时命中。正文回测 0 命中 → 不会误伤。 */
  },
]

const RULE = new Map(RULES.map((r) => [r.id, r]))

/* ───────────────────────── 文本切分 ───────────────────────── */

/** 引号内的句号感叹号不算句末（避免把对话拆碎） */
const QUOTES = [['「', '」'], ['『', '』'], ['“', '”'], ['"', '"'], ['\'', '\'']]

/** 按句末标点切句：**先按段落切，再在段内切句**
 *
 * 为什么要先切段：网文里一段不会接着上一段把句子写完。而引号内的句号本来就不切，
 * 一旦某段以「"你等等。"」这种"句号在引号里"的形式结尾，纯靠引号栈就永远断不开——
 * 实测真书里最长"句"因此变成 4048 字。按段先切把这个坑彻底堵掉。
 * 代价：跨段的长对话会被切成多句（对"句长"统计而言这反而更准）。
 */
export function splitSentences(text) {
  const out = []
  for (const para of splitParagraphs(text)) {
    const src = para
    let buf = ''
    const stack = []
    for (let i = 0; i < src.length; i++) {
      const c = src[i]
      buf += c
      // 引号栈：成对同形引号用 toggle，异形引号用 push/pop
      for (const [open, close] of QUOTES) {
        if (open === close) {
          if (c === open) {
            if (stack[stack.length - 1] === close) stack.pop()
            else stack.push(close)
            break
          }
        } else {
          if (c === open) { stack.push(close); break }
          if (c === close && stack[stack.length - 1] === close) { stack.pop(); break }
        }
      }
      const isEnd = c === '。' || c === '！' || c === '？' || c === '…'
      if (isEnd) {
        while (i + 1 < src.length && /[。！？…]/.test(src[i + 1])) { buf += src[i + 1]; i++ }
        if (stack.length === 0) { out.push(buf.trim()); buf = '' }
      }
    }
    if (buf.trim()) out.push(buf.trim())
  }
  return out.filter((s) => s.replace(/[\s。！？…，、：；""「」『』]/g, '').length > 1)
}

/** 段落：按空行切；单换行不切 */
export function splitParagraphs(text) {
  return String(text || '')
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
}

const nonSpaceLen = (s) => String(s || '').replace(/\s+/g, '').length

/* ───────────────────────── 各项度量 ───────────────────────── */

/** 比喻：列举喻词（不含「似」以免命中「似乎」） */
const METAPHOR_WORDS = ['如同', '仿佛', '宛如', '好似', '好像', '犹如', '恍若', '似的', '般地', '就像']
function countMetaphors(text) {
  const t = String(text || '')
  const hits = []
  for (const w of METAPHOR_WORDS) {
    let from = 0
    while (true) {
      const i = t.indexOf(w, from)
      if (i < 0) break
      hits.push({ word: w, at: i })
      from = i + w.length
    }
  }
  // 「像」单独计数（避免与上面重复计算"好像/就像"）
  let from = 0
  while (true) {
    const i = t.indexOf('像', from)
    if (i < 0) break
    const prev = t[i - 1] || ''
    if (prev !== '好' && prev !== '就' && prev !== '想' && prev !== '图' && prev !== '影') hits.push({ word: '像', at: i })
    from = i + 1
  }
  return hits
}

/** 并列定语堆叠（课里说的"一个名词最多一个修饰成分"）
 *
 * ❌ 走过的弯路：一开始按「两个『的』之间汉字数 ≤4」判，真书 45 章里 32 章命中（71%）。
 *    抽样一看全是正常中文——「棚户区的屋顶」「灯籍司的人」——`的` 是**结构助词**，不是修饰标记。
 * ✅ 改成判**并列定语列表**：`XX的、` / `XX的，` 连续出现 ≥2 次。
 *    这才是课里那个例子「极度绝望的、无以复加的委屈」的真实特征。
 */
function adjectiveList(text) {
  const t = String(text || '')
  // 一次匹配 = 「XX的、YY的、…」+ 可选的收尾「ZZ的」
  // 例：「极度绝望的、无以复加的、翻江倒海般的委屈」→ 2 个「的、」+ 1 个收尾「的」= 3 项
  const re = /((?:[^。！？\n的]{1,12}的[、，])+)([^。！？\n的]{0,12}的)?/g
  const items = []
  let m
  while ((m = re.exec(t))) {
    if (!m[0]) { re.lastIndex++; continue }
    const run = (m[1].match(/的[、，]/g) || []).length
    const tail = m[2] ? 1 : 0
    const total = run + tail
    if (total >= 2) items.push(total)
  }
  // 只有 **≥3 项** 才算"堆叠"：两项并列（`红的、黄的`）在真书里太常见（实测 28.9% 章节有）
  const runs = items.filter((n) => n >= 3)
  return { listCount: runs.length, maxItems: items.length ? Math.max(...items) : 0 }
}

/** 连续短段（阶梯式假排版）
 *  ⚠️ **短对话段不算**：网文里「"哪份是真的。"」本来就该独立成段，
 *  那不是"假排版"，而是正常对白格式。只要段里有引号或冒号就跳过。 */
function staircaseRuns(paragraphs, shortChars) {
  const isFake = (p) => nonSpaceLen(p) < shortChars && !/[「『“"：:]/.test(p)
  const runs = []
  let cur = 0
  for (const p of paragraphs) {
    if (isFake(p)) { cur++ } else {
      if (cur >= 1) runs.push(cur)
      cur = 0
    }
  }
  if (cur >= 1) runs.push(cur)
  return runs
}

/** 连续纯描写段（近似：无对话标记 + 含 ≥2 个环境词） */
const SCENE_WORDS = ['光', '色', '影', '风', '雨', '雪', '雾', '灯', '窗', '墙', '街', '巷', '树', '云', '月', '夜', '天空', '地面', '空气', '气味']
function descriptionRuns(paragraphs) {
  const isDesc = (p) => {
    if (/[「『“"]/.test(p)) return false
    if (/[：:]/.test(p)) return false
    const n = SCENE_WORDS.filter((w) => p.includes(w)).length
    return n >= 2
  }
  const runs = []
  let acc = 0
  for (const p of paragraphs) {
    if (isDesc(p)) acc += nonSpaceLen(p)
    else { if (acc > 0) runs.push(acc); acc = 0 }
  }
  if (acc > 0) runs.push(acc)
  return runs
}

/* ───────────────────────── 主入口 ───────────────────────── */

/**
 * 度量一章正文。
 * @param {string} text 正文（不要带 front-matter / 标题行）
 * @param {{thresholds?: object}} [opts]
 * @returns {{ok:boolean, metrics:object, findings:Array, chars:number}}
 */
/** 旁白替读者判定他人情绪：`——这是她/他 + 情绪词`（精确模式）。
 *  **不能只按「——这是」判**：正文里「——这是后来我才学会的事」「——这是跟宫原慎学的」
 *  都是事实来源，是好句子。只有后面接情绪词才是旁白下结论。 */
const EMOTION_WORDS = ['不高兴', '生气', '难过', '紧张', '害怕', '在意', '失望', '开心', '高兴', '喜欢', '讨厌', '心烦', '慌', '委屈', '尴尬']
export function matchEmotionNarration(text) {
  const re = new RegExp(`——这是[她他][^。！？\\n]{0,12}?(${EMOTION_WORDS.join('|')})`, 'g')
  return [...String(text).matchAll(re)].map((m) => m[0])
}

/** 剥掉章节元数据注释与 Markdown 标题——**两个入口共用**，否则 text 入口会把注释当正文量 */
export function stripChapterMeta(text) {
  return String(text || '').replace(/<!--[\s\S]*?-->/g, '').replace(/^\s*#.*$/gm, '').trim()
}

export function meterProse(input, opts = {}) {
  const text = stripChapterMeta(input)
  const T = { ...THRESHOLDS, ...(opts.thresholds || {}) }
  const src = String(text || '').trim()
  const chars = nonSpaceLen(src)
  const sentences = splitSentences(src)
  const paragraphs = splitParagraphs(src)

  const lens = sentences.map(nonSpaceLen)
  const longSent = lens.filter((n) => n > T.sentenceMaxChars)
  const longSentRatio = lens.length ? longSent.length / lens.length : 0

  // 连续长句
  let cur = 0, maxRun = 0
  for (const n of lens) {
    if (n > T.longSentenceChars) { cur++; maxRun = Math.max(maxRun, cur) } else cur = 0
  }

  const metaphors = countMetaphors(src)
  const emDash = (src.match(/——/g) || []).length
  const adj = adjectiveList(src)
  const stair = staircaseRuns(paragraphs, T.staircaseShortChars)
  const descRuns = descriptionRuns(paragraphs)
  const paraLens = paragraphs.map(nonSpaceLen)
  const sweet = paraLens.filter((n) => n >= T.paragraphSweetMin && n <= T.paragraphSweetMax).length

  const findings = []
  const add = (id, detail, level) => {
    const r = RULE.get(id)
    if (!r) return
    findings.push({ id, level: level || r.level, claim: r.claim, detail, reliable: r.reliable })
  }

  if (lens.length && Math.max(...lens) > T.maxSentenceWarn) {
    add('sentence-length', `最长句 ${Math.max(...lens)} 字（>${T.maxSentenceWarn}）；超 ${T.sentenceMaxChars} 字的句占 ${(longSentRatio * 100).toFixed(0)}%`)
  }
  if (maxRun > T.consecutiveLongWarn) {
    add('consecutive-long', `连续 ${maxRun} 句超过 ${T.longSentenceChars} 字（>${T.consecutiveLongWarn}）`)
  }
  if (metaphors.length > T.metaphorPerChapterWarn) {
    const words = [...new Set(metaphors.map((m) => m.word))].join('/')
    add('metaphor-cap', `比喻 ${metaphors.length} 处（>${T.metaphorPerChapterWarn}），喻词：${words}`)
  }
  if (chars >= 500) {
    const per1k = (emDash / chars) * 1000
    if (per1k > T.emDashPer1kWarn) add('em-dash-density', `破折号 ${emDash} 处，每千字 ${per1k.toFixed(1)}（>${T.emDashPer1kWarn}）`)
  }
  if (adj.listCount > T.adjListWarn) {
    add('modifier-chain', `并列定语堆叠 ${adj.listCount} 处，最多 ${adj.maxItems} 项（>${T.adjListWarn}）`)
  }
  const badStair = stair.filter((n) => n > T.staircaseRunWarn)
  if (badStair.length) {
    add('staircase-paragraph', `${badStair.length} 处连续 ${Math.max(...badStair)} 个短段（每段 <${T.staircaseShortChars} 字、且无引号），疑似假排版`)
  }
  // 以下两条只给 info（近似判定，不进红门）
  if (paraLens.length >= 5) {
    add('paragraph-sweet-spot', `${sweet}/${paraLens.length} 段落在 ${T.paragraphSweetMin}–${T.paragraphSweetMax} 字舒适区`, 'info')
  }
  const descBad = descRuns.filter((n) => n > T.descRunCharsMax)
  if (descBad.length) add('description-run', `${descBad.length} 处连续写景约 ${descBad[0]} 字（>${T.descRunCharsMax}），仅供参考`, 'info')

  // 「少量长句」：句数够多仍几乎没有长句 = 通篇碎句（只提示，不判红）
  if (lens.length >= T.longSentenceRichMinSentences && longSentRatio < T.longSentenceRichMinRatio) {
    add('long-sentence-scarcity',
      `超 ${T.sentenceMaxChars} 字的长句只有 ${(longSentRatio * 100).toFixed(1)}%（<${(T.longSentenceRichMinRatio * 100).toFixed(0)}%），通篇短句；可留 2–4 处 50–80 字的长句撑住情绪与处境`,
      'info')
  }

  // 「旁白判定他人情绪」：`——这是她真的不高兴了`（只提示；正文回测 0 命中，不会误伤好句子）
  const emotionNarr = matchEmotionNarration(src)
  if (emotionNarr.length > T.emotionNarrationWarn) {
    add('emotion-by-narration',
      `${emotionNarr.length} 处旁白替读者判定他人情绪（如「${emotionNarr[0]}」）；改成看得到的事实 + 「我」的判断`,
      'info')
  }

  return {
    ok: findings.filter((f) => f.level === 'error').length === 0,
    chars,
    metrics: {
      sentences: sentences.length,
      paragraphs: paragraphs.length,
      avgSentence: lens.length ? +(lens.reduce((a, b) => a + b, 0) / lens.length).toFixed(1) : 0,
      maxSentence: lens.length ? Math.max(...lens) : 0,
      longSentenceRatio: +longSentRatio.toFixed(3),
      maxConsecutiveLong: maxRun,
      metaphors: metaphors.length,
      emDash,
      emDashPer1k: chars ? +((emDash / chars) * 1000).toFixed(2) : 0,
      adjectiveList: adj,
      staircaseRuns: stair,
      sweetSpotRatio: paraLens.length ? +(sweet / paraLens.length).toFixed(3) : 0,
      emotionNarration: emotionNarr.length,
    },
    findings,
  }
}

/** 读一章 md 并度量（去掉注释与标题行，与 craft-rules-kit 同口径） */
export function meterChapterFile(file, opts = {}) {
  const raw = fs.readFileSync(file, 'utf8')
  const body = raw.replace(/<!--[\s\S]*?-->/g, '').replace(/^\s*#.*$/gm, '').trim()
  return meterProse(body, opts)
}

/** 进 prompt 的提示块（只写**回测后**真正有判别力的几条，不搬课文原文） */
export function buildProseMeterBlock() {
  const T = THRESHOLDS
  return [
    '【句与段（这几条是从真书回测出来的线，不是课程原值）】',
    `· 短句推进为主，但**长句不是禁区**：每章留 2–4 处 50–80 字的长句，一口气交代动作+神态+处境（如「这回轮到少女懵圈了，她气势矮了半截，可怜兮兮地等待菲尔德批评」）——全是短句会显得碎。`,
    `· 长句里塞三四个动作时，按动作/视线/情绪的变化断开；单个动作句控制在 ${T.sentenceMaxChars} 字以内。`,
    `· 不要连续 ${T.consecutiveLongWarn + 1} 句以上都是长句（读着会闷）。`,
    `· 比喻一章不超过 ${T.metaphorPerChapterWarn} 处，同一个喻体不要反复用。`,
    `· 破折号别滥用：每千字不超过 ${T.emDashPer1kWarn} 个，能换逗号句号就换。`,
    `· 不要"一句话拆成好几段"的假排版（连续 3 个以上无引号的超短段）。`,
    '【情绪（用户 2026-11-11 口径）】',
    '· 情绪靠事实不靠形容词：写看得见的（手在抖、纸被对折两次、气势矮了半截）+ 他到底在想什么，不写「她很生气」。',
    '· 第一人称：结论必须由「我」下（我后背有点凉 / 这表情我见过两次），叙述者不下结论。',
    '· 别用「——这是她真的不高兴了」替读者判定他人内心；「——这是后来我才学会的事」这类事实来源可以留。',
  ].join('\n')
}

/** 只返回**需要处理**的项（warn + error），给门和工具用；info 是纯参考，不返回 */
export function meterProblems(text, opts = {}) {
  return meterProse(text, opts).findings.filter((f) => f.level === 'warn' || f.level === 'error')
}
