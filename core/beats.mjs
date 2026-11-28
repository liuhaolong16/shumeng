/**
 * 爽点结构（D2）—— 三段闭环 + 打脸四拍
 * ==================================================================
 * 来自网文方法论的固定结构：
 *   三段闭环：铺垫（建立落差）→ 爆发（当众翻转）→ 回味（旁人反应/主角收势）
 *   打脸四拍：挑衅 → 轻视 → 反证 → 塌台
 *
 * 本模块只做**结构位置检测**（确定性）：
 *   · 把本章按段落三等分，看每一段是否出现对应类型的信号
 *   · 四拍要求**顺序出现**（挑衅在轻视之前，反证在轻视之后…），顺序错就当没成形
 *
 * 纪律：
 *   · 这是**弱代理**，最多 warn —— 好小说可以用完全不同的方式制造爽感
 *   · 没有爽点章的（过渡章/情感章）必须能被识别为"不适用"，不许硬判
 *   · 判据只在"本章大纲写了 payoff / 明显是打脸章"时才启用（避免全本章章都要求打脸）
 */
import fs from 'node:fs'
import path from 'node:path'

const cjk = (s) => (String(s).match(/[\u4e00-\u9fa5]/g) || []).length
const readJson = (p) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')) } catch { return null } }
const clean = (t) => String(t || '').replace(/<!--[\s\S]*?-->/g, '').replace(/^#.*$/gm, '')

/** 四拍信号词 */
export const BEAT_SIGNALS = {
  provoke: /(你也配|算什么东西|就凭你|你算老几|凭什么|不自量力|敢不敢|跪下|道歉|你完了)/,
  despise: /(冷笑|嗤笑|不屑|轻蔑|看不上|摇了摇头|懒得|懒得理|一个.{0,4}而已|不过如此)/,
  prove: /(其实|原来|真正的|事实是|谁说|不信你|自己看|证据|记录|账本|录音|视频|就凭这个)/,
  collapse: /(脸色变了|脸都白了|说不出话|哑口|愣住|后退|冷汗|跪下|瘫|傻了|懵了|不敢再看|低下头)/,
}

/** 三段信号词 */
export const ARC_SIGNALS = {
  setup: /(被|让人|当着|众人|所有人|笑话|看不起|质疑|难堪|下不来台|羞辱)/,
  burst: /(拍桌|站起来|摔|砸|吼|一字一句|当场|没有人敢|安静下来|全场|所有人|愣住)/,
  after: /(后来|那天之后|从此|名声|传开|再也没有人|有人说|这才知道|回味|慢慢)/,
}

const splitParas = (t) => String(t).split(/\n{2,}/).map((s) => s.trim()).filter(Boolean)

/**
 * @param {string} text 章节正文
 * @returns {{applicable:boolean, why:string, arc:{setup:boolean,burst:boolean,after:boolean,closed:boolean},
 *            beats:{order:string[], complete:boolean}, score:number, status:string, evidence:string}}
 */
export function checkPleasureBeats(text) {
  const body = clean(text)
  const paras = splitParas(body)
  if (!paras.length || cjk(body) < 300) {
    return { applicable: false, why: '本章太短或没有正文', arc: null, beats: null, score: 0, status: 'skipped', evidence: '正文不足以判结构' }
  }

  const third = Math.max(1, Math.floor(paras.length / 3))
  const p1 = paras.slice(0, third).join('\n')
  const p2 = paras.slice(third, third * 2).join('\n')
  const p3 = paras.slice(third * 2).join('\n')

  const arc = {
    setup: ARC_SIGNALS.setup.test(p1),
    burst: ARC_SIGNALS.burst.test(p2) || ARC_SIGNALS.burst.test(p1),
    after: ARC_SIGNALS.after.test(p3) || ARC_SIGNALS.after.test(p2),
  }
  arc.closed = arc.setup && arc.burst

  /* 四拍：按信号首次出现的位置排序，判断是否形成 挑衅→轻视→反证→塌台 的顺序 */
  const positions = []
  for (const [id, re] of Object.entries(BEAT_SIGNALS)) {
    const m = re.exec(body)
    if (m) positions.push({ id, at: m.index })
  }
  positions.sort((a, b) => a.at - b.at)
  const order = positions.map((x) => x.id)
  const ideal = ['provoke', 'despise', 'prove', 'collapse']
  let cursor = 0
  let matched = 0
  for (const id of order) {
    if (id === ideal[cursor]) { matched++; cursor++ }
  }
  const beats = { order, complete: matched === 4, matched }

  const arcScore = (arc.setup ? 30 : 0) + (arc.burst ? 40 : 0) + (arc.after ? 30 : 0)
  const beatScore = Math.round((matched / 4) * 100)
  const score = Math.max(arcScore, beatScore)
  const applicable = arc.setup || arc.burst || positions.length >= 2
  const status = !applicable ? 'skipped' : score >= 70 ? 'pass' : score >= 40 ? 'warn' : 'warn'

  return {
    applicable,
    why: applicable ? '' : '没有爽点信号（可能是过渡章/情感章，不适用）',
    arc,
    beats,
    score,
    status,
    evidence: applicable
      ? `三段：铺垫${arc.setup ? '有' : '缺'}/爆发${arc.burst ? '有' : '缺'}/回味${arc.after ? '有' : '缺'}（闭环${arc.closed ? '成' : '不成'}）；四拍顺序 ${beats.order.join('→') || '无'}（命中 ${beats.matched}/4）`
      : '没有爽点信号，按"过渡章"跳过（不硬判）',
  }
}

/** 本章是否"应该有爽点"：大纲写了 payoff，或标题/摘要含打脸类词 */
export function shouldHavePayoff(dir, no) {
  const ol = readJson(path.join(dir, 'outline.json'))
  if (ol && Array.isArray(ol.chapters)) {
    const e = ol.chapters.find((c) => Number(c.no) === Number(no))
    if (e) {
      if (Array.isArray(e.payoffForeshadowIds) && e.payoffForeshadowIds.length) return { expect: true, why: '大纲本章有兑现项（payoffForeshadowIds）' }
      const s = String(e.summary || '') + String(e.title || '')
      if (/(打脸|反转|亮牌|摊牌|揭穿|翻盘|对峙)/.test(s)) return { expect: true, why: '大纲摘要/标题含打脸/反转类词' }
    }
  }
  return { expect: false, why: '大纲没要求本章必须有爽点' }
}
