/**
 * 书梦 · 实体与剧情追踪（entity tracking）
 * ============================================================
 * 吸收自 fiction-polish-distill 的「实体与剧情追踪」**思路**（未收录原文）。
 *
 * 这里刻意**不做中文人名/道具的自动抽取**：中文 NER 在无模型时误差极大，
 * 抽错一次就会给出「XXX 消失了」这种假警报，比不做更糟。所以设计成：
 *   **要人给词表（names），我只做机械的跨章对账** —— 出现/消失/断档/改名。
 *
 * 词表可以来自角色卡（characters/*.json）、道具清单或作者直接列。
 * 判不了的情形（没词表 / 章节不足）返回 applicable:false，由调用方记 skipped，不当通过。
 */

const norm = (s) => String(s || '').replace(/\s/g, '')
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * @param {{chapters:Array, names:Array<string>, gapTolerance?:number}} input
 *   chapters: [{ no, text }]
 *   names:    ['林砚', '铜钥匙']
 */
export function trackEntities(input = {}) {
  const chapters = (Array.isArray(input.chapters) ? input.chapters : [])
    .map((c, i) => ({ no: Number(c && c.no) || i + 1, text: String((c && c.text) || '') }))
    .sort((a, b) => a.no - b.no)
  const names = (Array.isArray(input.names) ? input.names : []).map(norm).filter(Boolean)
  const gapTolerance = Number.isFinite(input.gapTolerance) ? Math.max(0, input.gapTolerance) : 1

  if (chapters.length < 2) {
    return { applicable: false, reason: `章节 ${chapters.length} < 2：跨章对账不适用`, names: names.length, entities: [], breaks: [] }
  }
  if (!names.length) {
    return { applicable: false, reason: '没有词表：中文实体不自动抽取（抽错会出假警报）；请从角色卡/道具清单给 names', names: 0, entities: [], breaks: [] }
  }

  const entities = []
  for (const name of names) {
    const re = new RegExp(escapeRe(name), 'g')
    const perChapter = chapters.map((c) => ({ no: c.no, count: (c.text.match(re) || []).length }))
    const appeared = perChapter.filter((x) => x.count > 0).map((x) => x.no)
    const first = appeared.length ? appeared[0] : null
    const last = appeared.length ? appeared[appeared.length - 1] : null
    /* 断档：两个出现章之间连续缺章数 > gapTolerance */
    const gaps = []
    for (let i = 1; i < appeared.length; i += 1) {
      const missing = appeared[i] - appeared[i - 1] - 1
      if (missing > gapTolerance) gaps.push({ from: appeared[i - 1], to: appeared[i], missing })
    }
    entities.push({
      name,
      first,
      last,
      occurrences: appeared.length,
      total: perChapter.reduce((n, x) => n + x.count, 0),
      gaps,
      /* 末章之后一直没再出现：交给上层判「是不是该回来了」 */
      vanishedAfter: last !== null && last < chapters[chapters.length - 1].no ? last : null,
    })
  }

  const breaks = []
  for (const e of entities) {
    if (e.occurrences === 0) breaks.push({ name: e.name, type: 'never-mentioned', detail: '词表里有，全书未出现（漏写或写了别名）' })
    for (const g of e.gaps) breaks.push({ name: e.name, type: 'gap', detail: `第 ${g.from} 章后断档 ${g.missing} 章才在第 ${g.to} 章出现` })
    if (e.vanishedAfter) breaks.push({ name: e.name, type: 'vanished', detail: `最后一次出现在第 ${e.vanishedAfter} 章，之后未再出现` })
  }

  return {
    applicable: true,
    chapters: chapters.length,
    names: names.length,
    entities,
    breaks,
    verdict: breaks.some((b) => b.type === 'never-mentioned') ? 'fail' : breaks.length ? 'warn' : 'pass',
  }
}

/** 只列要处理的断线（一行一条，给 CLI 打印） */
export function breakLines(result) {
  return ((result && result.breaks) || []).map((b) => `${b.name}｜${b.type}｜${b.detail}`)
}
