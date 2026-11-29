/**
 * 书梦 · 技能文体门（skill lint）
 * ============================================================
 * 把「Skill 为什么越写越蠢」那套判据变成**可失败检查**。来源：B站 BV1vi1bzgEbn 的逐帧核对结论
 * （官方 500 行上限 / 单次读取 2.5 万 token / 简介目录占窗口 ~1% / SkillsBench 双结论 /
 * 负向命令过密会过度触发 / 案例堆太多挤占正文）。这里只取**能机械数**的那几条。
 *
 * 定级：
 *   A = 没有红也没有黄（可以发）
 *   B = 有黄（可改进，不阻断）
 *   C = 有红（阻断发布）
 *
 * 判不了的三项显式进 notJudgeable：写得好不好 / 案例贴不贴切 / 模型是否已经知道。
 */
import fs from 'node:fs'
import path from 'node:path'
import { measureSkill, SKIP_DIR_RE } from './measure.mjs'

/** 阈值集中在这里，改阈值要同时改 test/skill-lint.test.mjs 的负控 */
export const LINT_LIMITS = Object.freeze({
  linesFail: 500, // Anthropic 官方建议正文 ≤500 行
  linesWarn: 300, // 本仓默认更严（技能应先瘦到 300）
  descMax: 900, // 单条 description 上限（每轮注入成本）
  negPer1kFail: 4, // 负向命令密度：过密会过度触发
  negPer1kWarn: 2,
  caseRatioWarn: 20, // 逐字案例占正文行数 >20% 就挤占正文了
})

/** 预训练早就背熟的"教科书词"：出现在技能里 = 复读常识，不产生增量 */
export const TEXTBOOK_WORDS = Object.freeze([
  '营销学原理', '传播学概论', '金字塔原理', 'SWOT', '4P理论', '波特五力',
  '马斯洛需求层次', '二八定律', '长尾理论', '用户画像理论', 'AARRR',
])

/**
 * 对一个技能目录出战文体体检。
 * @param {string} root 技能根（含 SKILL.md）
 */
export function lintSkill(root) {
  const m = measureSkill(root)
  const findings = []
  const add = (level, rule, detail) => findings.push({ level, rule, detail })

  /* ① 行数 */
  if (m.skillMd) {
    if (m.skillMd.lines > LINT_LIMITS.linesFail) add('fail', 'lines', `SKILL.md ${m.skillMd.lines} 行 > ${LINT_LIMITS.linesFail}（官方上限）`)
    else if (m.skillMd.lines > LINT_LIMITS.linesWarn) add('warn', 'lines', `SKILL.md ${m.skillMd.lines} 行 > ${LINT_LIMITS.linesWarn}（本仓默认）`)
  } else add('fail', 'lines', '缺 SKILL.md')

  /* ② description：说清何时用 + 不超长 */
  if (!m.description) add('fail', 'description', '缺 description（模型不知道该不该读它）')
  else {
    if (m.description.chars > LINT_LIMITS.descMax) add('fail', 'description', `description ${m.description.chars} 字符 > ${LINT_LIMITS.descMax}`)
    if (!m.description.hasTrigger) add('warn', 'description', 'description 没说清"什么时候用它"（缺触发条件/边界）')
  }

  /* ③ 负向命令密度 */
  if (m.negative.per1k > LINT_LIMITS.negPer1kFail) add('fail', 'negatives', `负向命令 ${m.negative.per1k}/千字 > ${LINT_LIMITS.negPer1kFail}（过密会过度触发）`)
  else if (m.negative.per1k > LINT_LIMITS.negPer1kWarn) add('warn', 'negatives', `负向命令 ${m.negative.per1k}/千字 > ${LINT_LIMITS.negPer1kWarn}`)

  /* ④ 案例占比 */
  const worstCase = (m.caseRatio.worst || [])[0]
  if (worstCase && worstCase.ratio > LINT_LIMITS.caseRatioWarn) {
    add('warn', 'case-ratio', `${worstCase.file} 案例占 ${worstCase.ratio}% > ${LINT_LIMITS.caseRatioWarn}%（逐字范例挤占正文）`)
  }

  /* ⑤ 常识复读：只显形，不判红（判"贴不贴切"需要人） */
  const textbookHits = []
  const walk = (dir, out = []) => {
    let es = []
    try {
      es = fs.readdirSync(dir, { withFileTypes: true })
    } catch {
      return out
    }
    for (const e of es) {
      const p = path.join(dir, e.name)
      if (e.isDirectory()) {
        if (SKIP_DIR_RE.test(e.name)) continue // 与 measure.mjs 同一口径：dist / 临时夹具不算正文
        walk(p, out)
      } else if (e.name.endsWith('.md')) out.push(p)
    }
    return out
  }
  for (const f of walk(root)) {
    const t = fs.readFileSync(f, 'utf8')
    for (const w of TEXTBOOK_WORDS) if (t.includes(w)) textbookHits.push({ file: path.relative(root, f).replace(/\\/g, '/'), word: w })
  }
  if (textbookHits.length) add('info', 'textbook', `命中 ${textbookHits.length} 处"教科书词"（复读常识，不产生增量）`)

  const fails = findings.filter((x) => x.level === 'fail').length
  const warns = findings.filter((x) => x.level === 'warn').length
  return {
    root,
    skillMdLines: m.skillMd ? m.skillMd.lines : 0,
    description: m.description,
    negatives: m.negative,
    findings,
    textbookHits: textbookHits.slice(0, 10),
    grade: fails ? 'C' : warns ? 'B' : 'A',
    counts: { fail: fails, warn: warns, info: findings.filter((x) => x.level === 'info').length },
    notJudgeable: ['写得好不好', '案例贴不贴切', '模型是否已经知道该内容'],
  }
}
