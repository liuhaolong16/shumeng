/**
 * 正文质检（N-274，2026-11-07）
 *
 * 由来：`novel-craft` 的 revision-checklist 里有「必删的五类词」，
 * 但只写在知识层，没有做成机检 —— 等于写了不算数。
 *
 * 这一层只做一件事：**数出来**。它不改写、不评分、不替你决定删不删，
 * 只告诉你「第几行、哪个词、什么类型、出现了几次」，剩下的由人判断。
 *
 * 五类（每类都有正例与负例，负例在 test/prose-qc.test.mjs 里）：
 *   1. degree      程度副词滥用（非常/十分/极其/格外/异常 + 形容词）
 *   2. vague       万能形容词（美丽/漂亮/好看/英俊/丑陋…）
 *   3. translate   翻译腔（一个……的人 / 对于……来说 / 当……的时候）
 *   4. cliche      套话（不由自主 / 情不自禁 / 眼中闪过一丝 / 心中一凛…）
 *   5. ai-tone     AI 腔（不禁 / 仿佛 / 宛如 + 抽象名词）
 *   6. zero-freq   零频套语（规范1.1 第十二节，37 个搭配）
 *
 * 2026-11-08 追加（N-708，蒸馏 lieflat-less-ai-tone，MIT）：
 *   7. flip        翻案腔「不是X而是Y」族 —— 实测最强的纯写作信号（3.4×）
 *   8. colon       提示语冒号「核心是：」（3.8×）
 *   9. opener      起手式「说白了/说穿了」（3.2×）
 * 同时新增 `grade`（A=零损失 / B=要重组）与 `X_NEVER_CHANGE`（配对复测判成"不是 AI 味"的特征，永不改）。
 */

import { auditStyle } from './style-rules.mjs'

/** ① 程度副词：中文写作里最典型的「用力过猛」 */
const DEGREE = ['非常', '十分', '极其', '格外', '异常', '特别', '相当', '颇为', '极为', '分外', '无比', '万分']

/** ② 万能形容词：换成具体描写才有画面 */
const VAGUE = ['美丽', '漂亮', '好看', '英俊', '丑陋', '可爱', '迷人', '动人', '壮观', '雄伟', '广阔', '巨大', '渺小']

/**
 * 子串假阳性的前方排除字。
 *
 * 实测案例：「他抬起头，**正好看**着门缝」被 vague 规则判成「好看」——
 * 这是「正好 + 看着」，不是形容词。同类还有「刚好看」「恰好看」「可好看」等。
 * 规则是**子串匹配**，所以必须在前方一个字上做排除，不能靠改词表。
 *
 * 只对白名单词生效；未列出的词行为不变（不放宽任何真判据）。
 */
const GUARD_BEFORE = {
  好看: ['正', '恰', '刚', '可', '真', '好'],
  // 「十分」在中文里更常见的是时间与比例：十分钟、二十分钟、五点十分、三小时二十分、十分之一。
  // 前方是数字/点/时/分时，它不是程度副词（实测一本书 103 处命中里 103 处都是这类）。
  十分: ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '零', '两', '几', '点', '时', '分', '半'],
}

/**
 * 子串假阳性的**后方**排除字（与 GUARD_BEFORE 同理，只对白名单词生效）。
 * 「十分之一」是比例不是程度，「十分安静」才是程度副词。
 */
const GUARD_AFTER = {
  十分: ['钟', '之'],
}

/** ③ 翻译腔：从英文直译过来的句式 */
const TRANSLATE = [
  { re: /一个[^，。；！？\n]{0,12}的人/g, name: '一个……的人' },
  { re: /对于[^，。；！？\n]{0,10}来说/g, name: '对于……来说' },
  { re: /当[^，。；！？\n]{0,14}的时候/g, name: '当……的时候' },
  { re: /在[^，。；！？\n]{0,10}的情况下/g, name: '在……的情况下' },
  { re: /[，。]使[他她它]/g, name: '使……（主语断裂）' },
]

/** ④ 套话：网文里被用烂的固定搭配 */
const CLICHE = [
  '不由自主', '情不自禁', '眼中闪过一丝', '心中一凛', '心头一颤', '瞳孔一缩',
  '倒吸一口凉气', '嘴角勾起一抹', '嘴角微微上扬', '眼底闪过一丝', '脸上浮现出一丝',
  '空气仿佛凝固', '时间仿佛静止', '如同被雷击中', '如一盆冷水浇下',
]

/**
 * ⑥ 零频套语（2026-11-07 整合《小说ai行文规范1.1》第十二节）：
 * 37 个搭配在四本样本（约 600 万字）里出现 0 次——AI 最爱往这些位置伸手。
 * **判据是「搭配」+「密度」，不是单词**：单个命中几乎总该改；**一句里中两个以上（成串）才是红线**。
 * 替换方向见 lib/style-corpus/17-小说ai行文规范1.1.md 第十二节。
 */
export const ZERO_FREQ = [
  '红了一瞬', '瞳孔骤然一缩', '瞳孔地震', '百感交集', '五味杂陈', '心猛地一沉',
  '涌上心口', '不禁红了眼眶', '泪如雨下', '说不出的', '莫名的情绪',
  '空气仿佛凝固', '凝固了空气', '时间仿佛凝固', '空气中飘荡着', '氛围感', '画面感',
  '构成了一幅', '难以捉摸的', '轮廓分明', '轮廓柔和', '指节分明',
  '描绘着', '跃动着', '守候着', '铭记着', '一丝凉意', '悄然地', '看不透',
  '意味深长地', '从这一刻起', '人生将', '嗓音低沉', '标志着', '退后了半步', '折了开来',
]

/**
 * **X 级「永不改」名单（N-708，2026-11-08）**
 *
 * 来源：lieflat-less-ai-tone（MIT）用第一轮 629 篇对照 + 270 对同题同事实配对复测，
 * 把一批"经典 AI 味"判成**不是 AI 味**——它们或方向反转（人类用得更多），或净零。
 * 教训：第一版 Skill 一次性改成稿时，把这些也动了一遍，**改完更不像人写**。
 *
 * 用法：**只用于报告时分流与防误判，不参与检测、不判红**。
 * 谁要往规则里加下面这些特征，先来这儿看一眼证据。
 */
export const X_NEVER_CHANGE = [
  { id: 'ordinal-heading', label: '序数词小标题（一、二、三）', evidence: 'v1 3.1× → 配对复测**反转**：人类 8.6% vs AI 4.9%' },
  { id: 'this-means', label: '「这意味着」式复述', evidence: '反向：人类 0.027 vs AI 0.016 每千字' },
  { id: 'empty-colon-list', label: '空转句引列表（冒号 + 列表）', evidence: '反向：人类高一个量级，目录式长文常态' },
  { id: 'summary-replaces-detail', label: '概括替代（同段有数也不改）', evidence: '对称口径净零：更含糊 24.7% vs 更具体 26.0%' },
  { id: 'number-density', label: '精确数字堆砌', evidence: 'δ−0.06，话题混杂假象' },
  { id: 'pretty-words', label: '漂亮词黑名单（赋能/闭环/抓手）', evidence: 'δ+0.10 不显著' },
  { id: 'classic-list', label: '名词化、明喻、设问、模糊量词、首先/其次/总之', evidence: '|δ|<0.2，全部不显著' },
  { id: 'even-rhythm', label: '句长/段落长度不参差', evidence: '两轮均无差异 → **不为节奏改句长**；机械参差化比不改更糟' },
  { id: 'qi-char', label: '「其」字用量', evidence: '人类更多（反向）→ 不删' },
]


/**
 * **H 级：只能人审，机检不判（N-708）**
 *
 * 依据：lieflat-less-ai-tone 实测——比喻贴切度在模型间的共识只有 0–40%，
 * 这类"好不好"的判断交给机器必然瞎猜。报告里只列出来，不给意见、不评级。
 */
export const HUMAN_REVIEW = [
  { id: 'metaphor-fit', label: '比喻 / 暗喻 / 拟人化喻体的贴切度', why: '模型间共识仅 0–40%，人审是唯一通道' },
  { id: 'three-cases', label: '三个并列案例是不是在凑数', why: '要看语义：叙事推进不算凑数' },
  { id: 'unevenness', label: '「参差」有没有质量（自然节奏 vs 机械长短交替）', why: '脚本分不开这两种，别硬判' },
]

/** 这一处是否在引号内（人物台词 / 引语）。引号内默认保留——口语是人写的。 */
export function isInDialogue(lineText, col) {
  const before = String(lineText || '').slice(0, Math.max(0, col - 1))
  const pairs = [['「', '」'], ['“', '”'], ['『', '』']]
  for (const [o, c] of pairs) {
    const n = (before.split(o).length - 1) - (before.split(c).length - 1)
    if (n > 0) return true
  }
  return false
}

function splitSentences(text) {
  return String(text || '').split(/(?<=[。！？!?…\n])/).filter((s) => s.trim())
}

/** ⑤ AI 腔：AI 最爱的「虚化连接词 + 抽象名词」 */
const AI_TONE = [
  { re: /不禁[^，。；！？\n]{0,8}/g, name: '不禁……' },
  { re: /仿佛[^，。；！？\n]{0,10}(的|地)/g, name: '仿佛……的' },
  { re: /宛如[^，。；！？\n]{0,10}(的|地)/g, name: '宛如……的' },
  { re: /一种[^，。；！？\n]{0,10}的感觉/g, name: '一种……的感觉' },
  { re: /充满了[^，。；！？\n]{0,8}(气息|氛围|意味)/g, name: '充满了……气息' },
]

/**
 * ⑦ 翻案腔（lieflat-less-ai-tone 规则 1）——**实测最强的纯写作信号**
 *
 * 出处：github.com/larashero3-dotcom/lieflat-less-ai-tone（MIT，N-708 蒸馏）。
 * 实测：第一轮 629 篇对照 AI 0.73 / 人类 0.22 每千字（3.4×）；
 *       270 对同题同事实配对复测 GPT δ+0.88 / Opus δ+0.72，两轮同向。
 * 分级 A：删掉被否定的一支、直接正面下判断，零信息损失。
 *   真正的壁垒不是技术，而是认知 → 真正的壁垒是认知。
 * **文学例外**：人物口中的「不是…而是…」是语气，不是 AI 味；命中后看是不是引语/对话。
 */
const FLIP = [
  { re: /(?:不是|并非)[^。！？\n；]{0,14}[，,]\s*而是/g, name: '不是X而是Y' },
  { re: /与其说[^。！？\n]{0,16}不如说/g, name: '与其说…不如说' },
  { re: /看似[^。！？\n]{0,12}实则/g, name: '看似…实则' },
  { re: /你以为[^。！？\n]{0,14}其实/g, name: '你以为…其实' },
]

/**
 * ⑧ 提示语冒号（规则 2）：冒号前是「核心是 / 关键在于 / 原因如下」这类替读者宣告结论的壳子。
 * 实测：第一轮 3.8×；语义层 2.1–2.2×，两轮同向。
 * 分级 A：壳子不承担信息就删；前半句承接上文时只把冒号换成句号。
 * 注意：**冒号总量人类反而多**，「空转句引列表」（冒号+列表）已判 X 级，不在本条内。
 */
const COLON = [
  { re: /(?:一句话总结|核心是|关键在于|原因如下|本质是|残酷的现实是|归根结底)\s*[：:]/g, name: '提示语冒号' },
]

/**
 * ⑨ 起手式（规则 3）：「说白了 / 说穿了 / 先说结论」。
 * 实测 3.2×，量小但稳定。分级 A：删掉直接给判断。
 * 注意：人类也用（《第七次心跳》实测 2 处），命中后当作提醒而非判决。
 */
const OPENER = [
  { re: /(?:说白了|说穿了|先说结论)\s*[，,、：:]/g, name: '起手式' },
]

export const PROSE_RULES = {
  degree: { label: '程度副词', grade: 'A', evidence: '删了句子更强', hint: '删掉它，句子通常更强；真需要强调就换动作', words: DEGREE },
  vague: { label: '万能形容词', grade: 'B', evidence: '要换具体描写（会补信息）', hint: '换成具体的样子/动作，别用「美丽」这种谁都能贴的词', words: VAGUE },
  translate: { label: '翻译腔', grade: 'B', evidence: '要重组句式', hint: '中文不这么说话，改成短句', patterns: TRANSLATE },
  cliche: { label: '套话', grade: 'A', evidence: '删/换近义动作，零语义损失', hint: '网文用烂了，读者一眼看出是模板', words: CLICHE },
  'ai-tone': { label: 'AI 腔', grade: 'B', evidence: '虚化连接要改成实写', hint: 'AI 最爱的虚化连接，删掉或改成实写', patterns: AI_TONE },
  'zero-freq': { label: '零频套语', grade: 'A', evidence: '37 个搭配在 600 万字样本里 0 次', hint: '规范1.1 第十二节：命中换成具体动作/部位；一句里中两个以上（成串）是红线', words: ZERO_FREQ },
  flip: { label: '翻案腔', grade: 'A', evidence: '第一轮 3.4×；配对复测 GPT δ+0.88 / Opus δ+0.72', hint: '「不是X而是Y」族：删掉被否定那支，直接正面下判断。人物台词里的对比看是否属语气', patterns: FLIP },
  colon: { label: '提示语冒号', grade: 'A', evidence: '第一轮 3.8×；语义层 2.1×', hint: '「核心是：」这类壳子删掉直接写；承接上文时只把冒号换句号', patterns: COLON },
  opener: { label: '起手式', grade: 'A', evidence: '第一轮 3.2×，量小但稳定', hint: '「说白了/说穿了/先说结论」删掉直接给判断', patterns: OPENER },
}

/**
 * 检查一段正文。**只报，不改**。
 * @param {string} text
 * @param {object} [opts]
 * @param {number} [opts.maxPerRule] 每类最多报几处，默认 20
 * @param {number} [opts.charsPer1k]  密度阈值，默认 8（每千字超过 8 处算偏多）
 */
export function checkProse(text, opts = {}) {
  const src = String(text || '')
  if (!src.trim()) return { ok: false, reason: '正文为空' }
  const maxPerRule = Number.isFinite(opts.maxPerRule) ? opts.maxPerRule : 20
  const charsPer1k = Number.isFinite(opts.charsPer1k) ? opts.charsPer1k : 8

  const lines = src.split('\n')
  const hits = []
  const counts = {}

  function push(rule, line, col, word) {
    counts[rule] = (counts[rule] || 0) + 1
    if (hits.filter((h) => h.rule === rule).length >= maxPerRule) return
    hits.push({ rule, line, col, word, inDialogue: isInDialogue(lines[line - 1] || '', col) })
  }

  for (const [rule, def] of Object.entries(PROSE_RULES)) {
    if (def.words) {
      for (let i = 0; i < lines.length; i++) {
        for (const w of def.words) {
          const guards = GUARD_BEFORE[w] || null
          const afterGuards = GUARD_AFTER[w] || null
          let from = 0
          for (;;) {
            const at = lines[i].indexOf(w, from)
            if (at < 0) break
            // 前方排除：前一个字命中黑板就跳过这一处（真判据不受影响，见 GUARD_BEFORE 注释）
            const prev = at > 0 ? lines[i][at - 1] : ''
            const next = lines[i][at + w.length] || ''
            const skipBefore = !!(guards && guards.includes(prev))
            const skipAfter = !!(afterGuards && afterGuards.includes(next))
            if (!skipBefore && !skipAfter) push(rule, i + 1, at + 1, w)
            from = at + w.length
          }
        }
      }
    }
    if (def.patterns) {
      for (let i = 0; i < lines.length; i++) {
        for (const p of def.patterns) {
          p.re.lastIndex = 0
          let m
          while ((m = p.re.exec(lines[i]))) {
            push(rule, i + 1, m.index + 1, m[0].trim())
            if (p.re.lastIndex === m.index) p.re.lastIndex++
          }
        }
      }
    }
  }

  const total = Object.values(counts).reduce((a, b) => a + b, 0)
  const chars = src.replace(/\s/g, '').length
  const per1k = chars ? Number(((total / chars) * 1000).toFixed(1)) : 0

  // 「成串」判定（规范1.1 第十一节 27 / 第十二节）：同一句里命中 ≥2 个零频套语 = 红线
  const cross = []
  for (const s of splitSentences(src)) {
    const words = ZERO_FREQ.filter((w) => s.includes(w))
    if (words.length >= 2) cross.push({ sentence: s.trim().slice(0, 80), words })
  }

  // ── 报告层（N-708 第 2、3 项）：按「改动风险」分级 + X 级永不改 + H 级人审 ──
  const byRule = Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .map(([rule, n]) => ({ rule, label: PROSE_RULES[rule].label, grade: PROSE_RULES[rule].grade, evidence: PROSE_RULES[rule].evidence, hint: PROSE_RULES[rule].hint, count: n }))

  const gradeA = byRule.filter((r) => r.grade === 'A')
  const gradeB = byRule.filter((r) => r.grade !== 'A')
  const dialogueHits = hits.filter((h) => h.inDialogue)

  const advice = {
    A: {
      title: 'A 级：直接改（删词 / 换标点，零信息损失）',
      action: '可以按建议删或换标点；**引号内的先跳过**（人物台词是人写的）',
      items: gradeA.map((r) => ({ rule: r.rule, label: r.label, count: r.count })),
    },
    B: {
      title: 'B 级：要重组（换说法 / 补具体信息）',
      action: '**不要一键替换**——按句重组；引号内同样先跳过',
      items: gradeB.map((r) => ({ rule: r.rule, label: r.label, count: r.count })),
    },
    H: {
      title: 'H 级：只交人审（机检不判）',
      action: '不评级、不给意见，列出来让人看',
      items: HUMAN_REVIEW.map((x) => ({ id: x.id, label: x.label, why: x.why })),
    },
    X: {
      title: 'X 级：永不改（配对复测判定不是 AI 味）',
      action: '这些特征**不在检测规则里**；出现时按作者风格保留',
      items: X_NEVER_CHANGE.map((x) => ({ id: x.id, label: x.label, evidence: x.evidence })),
    },
    dialogue: {
      count: dialogueHits.length,
      note: dialogueHits.length
        ? `本篇有 ${dialogueHits.length} 处命中在引号内（台词/引语），**默认保留**——对话体本来就是自然表达`
        : '本篇没有落在引号内的命中。',
    },
  }

  // 给人读的一段（可直接贴进报告）
  const reportText = [
    `### 结论（按改动风险分级，共 ${total} 处 / 每千字 ${per1k}）`,
    advice.A.items.length
      ? `- **A 直接改**（${advice.A.items.reduce((s, x) => s + x.count, 0)} 处）：${advice.A.items.map((x) => `${x.label} ${x.count}`).join(' / ')} —— 删或换标点，零信息损失`
      : '- **A 直接改**：0 处',
    advice.B.items.length
      ? `- **B 要重组**（${advice.B.items.reduce((s, x) => s + x.count, 0)} 处）：${advice.B.items.map((x) => `${x.label} ${x.count}`).join(' / ')} —— 按句重组，别一键替换`
      : '- **B 要重组**：0 处',
    `- **H 交人审**：${HUMAN_REVIEW.map((x) => x.label).join('；')}（机检不判贴切度）`,
    `- **X 永不改**：${X_NEVER_CHANGE.length} 条（序数词小标题 / 「这意味着」/ 空转引列表 / 概括替代 / 数字堆砌 / 漂亮词黑名单 / 明喻设问 / 句长不参差 / 「其」字）——配对复测判定不是 AI 味，别改`,
    `- ${advice.dialogue.note}`,
  ].join('\n')

  return {
    ok: true,
    chars,
    total,
    per1k,
    threshold: charsPer1k,
    density: per1k > charsPer1k ? '偏多' : '正常',
    byRule,
    hits,
    advice,
    reportText,
    crossCount: cross.length,
    cross,
    crossRed: cross.length > 0,
    note:
      cross.length > 0
        ? `有 ${cross.length} 句「成串」命中零频套语——这是红线（规范1.1 第十一节 27），必须改。`
        : per1k > charsPer1k
          ? `每千字 ${per1k} 处，超过 ${charsPer1k} 的参考线。**这是提醒不是判决**——看具体句子再决定删不删。`
          : `每千字 ${per1k} 处，在参考线内。`,
  }
}

/** 列出九类规则（给面板/工具用）。grade：A=删词/换标点零损失，B=要重组句式或补具体 */ 
export function listProseRules() {
  return Object.entries(PROSE_RULES).map(([id, d]) => ({
    id,
    label: d.label,
    grade: d.grade,
    evidence: d.evidence,
    hint: d.hint,
    samples: d.words ? d.words.slice(0, 6) : d.patterns.map((p) => p.name).slice(0, 6),
  }))
}

/**
 * 五类词 + 文风规则机检子集（R1/R2/R3/R5/R8）——L2-01 接线：
 * prose-qc 原本只做五类词频、没接 style-rules，R1 开头句式 / R2 小人物 / R3 专名密度 / R8 长短句都没跑。
 * 本函数把两者合并成一份报告：`prose` 五类词频在顶层字段，`style` 是 auditStyle 的机检结果（hits 带 line）。
 */
export function checkProseWithStyle(text, opts = {}) {
  const prose = checkProse(text, opts)
  const style = auditStyle(text, { profileId: opts.profileId || 'fast-web' })
  return { ...prose, style }
}
