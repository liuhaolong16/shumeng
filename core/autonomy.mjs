/**
 * 自由度预算（v3 · 0.6.0）
 * ==================================================================
 * 为什么要有：v2 的 pack 是「九槽全填满」的路子——信息越全，模型越容易只顾对齐清单、
 * 不敢自己判断。用户口径很明确：**别把 AI 的主观能动性定死**，除原则性问题外以辅助为主。
 *
 * 做法（不是放松判据，是把"该由 AI 决定的事"显式交回去）：
 *   · 写章时从 pack 预算里**预留 15%** 作 `autonomy` 槽（默认 900 字），只放「可以自取什么」的目录，
 *     不放内容本身——要内容自己去取（`pack --slot <name>`）。
 *   · 明文写「未注入 ≠ 不许写」：不注入的设定不等于不存在，作者可自行补，补完再回头对账。
 *   · 同时划一条硬线：**弹性可以给，施工图不能让**。章纲本体被挤掉就是 fail，不是 warn。
 *
 * 零依赖、纯函数；不调模型、不读盘（读盘由调用方做）。
 */

/** 自由度预算占 pack 的比例 */
export const AUTONOMY_RATIO = 0.15
/** 自由度块的下限字符（预算再小也得留够目录，否则等于没给） */
export const AUTONOMY_FLOOR = 320

/** 可自取清单：只给"去哪取"，不给内容 */
export const AUTONOMY_SCOPE = [
  { slot: 'styleProfile', label: '文风档案', where: 'lib/style-profiles.json', when: '写这一章的口语密度/句长飘了时' },
  { slot: 'stylePack', label: '写作法则包', where: 'styles/*.json', when: '要打脸/要压迫/要活人对话时' },
  { slot: 'foreshadow', label: '伏笔与线索明细', where: 'clues_foreshadow.json', when: '要埋/要收某条线时' },
  { slot: 'worldbook', label: '世界书其他模块', where: 'worldbook.json#modules', when: '场景规则/器物/称谓要校准但没被注入时' },
  { slot: 'prevChapter', label: '前一章完整正文', where: 'chapters/chN.md', when: '上一章末 1000 字不够接住时' },
  { slot: 'outline', label: '全书大纲/细纲', where: 'outline.json / detail.json', when: '要确认「这件事其实前面铺垫过」时' },
]

/** 写章时不可让位的硬项（被预算挤掉即 fail） */
export const HARD_SLOTS = ['chapterplanSelf']

/**
 * 计算自由度预算字符数。
 * @param {number} max pack 总预算
 */
export function autonomyChars(max) {
  const m = Number(max) || 0
  return Math.max(AUTONOMY_FLOOR, Math.round(m * AUTONOMY_RATIO))
}

/**
 * 渲染自由度块。故意写成"授权语气"而不是"警告语气"——
 * 它要让模型敢写，不是让它怕写错。
 */
export function renderAutonomyBlock({ chars = 0, reserve = 0, scope = AUTONOMY_SCOPE, extra = [] } = {}) {
  const L = []
  /* 两个数分开写：本块自身占多少、另给你留了多少。不许只报一个数糊过去 */
  L.push(`【你可以自己决定的部分】（本块 ${chars} 字，另留 ${reserve || chars} 字自由预算，给的是目录不是内容）`)
  L.push('- 下面这些**没有注入，不代表不许写**。需要什么就自取，取完照常推进；不要因为"没看见"就跳过这一章该发生的事。')
  const items = [...scope, ...extra]
  for (const s of items) L.push(`  · ${s.label}（${s.where}）—— ${s.when}`)
  L.push('- 这一块只约束**硬设定**（人物是谁、世界怎么运作、已发生的因果）。怎么写、用什么句式、节奏先快还是先慢，归你。')
  L.push('- 如果你写了注入里没有的东西：写完回头在正文里补一句自洽的交待，别改别人已经写好的事实。')
  return L.join('\n')
}

/**
 * 判据：自由度块存在、硬项没被挤掉。
 * @returns {{ok:boolean, level:'pass'|'fail'|'warn'|'skipped', reasons:string[]}}
 */
export function checkAutonomyPack(pack = {}) {
  const inject = Array.isArray(pack.inject) ? pack.inject : []
  const slots = inject.map((x) => x.slot)
  const reasons = []
  for (const s of HARD_SLOTS) {
    if (!slots.includes(s)) reasons.push(`硬项 ${s} 被挤掉了（施工图不可让位）`)
  }
  const hasAutonomy = slots.includes('autonomy')
  if (!hasAutonomy) reasons.push('没有 autonomy 槽：等于把"怎么写"也一起定死了')
  const over = Boolean(pack.budget && pack.budget.over)
  if (over && hasAutonomy) reasons.push('预算已超但仍保留了自由度块：确认不是把章纲挤了')
  if (reasons.some((r) => r.includes('硬项'))) return { ok: false, level: 'fail', reasons }
  if (reasons.length) return { ok: true, level: 'warn', reasons }
  return { ok: true, level: 'pass', reasons: [] }
}
