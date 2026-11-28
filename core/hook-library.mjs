/**
 * 钩子库 + 金手指库（D3）
 * ==================================================================
 * 为什么要有：章尾钩"写不下去"是新手最常见的问题；金手指"没代价"是烂尾的最常见原因。
 * 这两样都适合做成**可复用的结构化库**，而不是散在提示词里。
 *
 * 纪律：
 *   · 钩子库只给**可改造的模板**（带 {变量}），并明确"不要照抄"。
 *   · 金手指给 **10 流派 + 四要素（门槛/代价/成长/限制）**，并提供 checkGoldfinger：
 *     四要素缺一个就不是"金手指"，是"外挂"——而外挂会让读者失去紧张感。
 */

/** 章尾钩：5 类 */
export const ENDING_HOOKS = {
  反转: ['{A} 打开门，里面坐着的是 {B}。', '他低头看见 {物} 上刻着的名字——是他自己的。', '「你怎么知道？」{A} 反问。对方沉默了三秒：「因为是我做的。」'],
  危机: ['{A} 抬手，掌心多了一个洞。', '那根线断在半空，下面就是 {危险}。', '{A} 还没说完，血从 {部位} 渗出来。'],
  信息缺口: ['{A} 把纸翻过来，背面还有一行字，写得极小。', '「还有一件事。」{B} 说，「你父母不是意外。」', '他数了三遍，账上少了 {数字}。'],
  期待: ['{A} 把刀放回桌上：「明天，我再来。」', '「三天后，{地点}。」{B} 说完就走。', '她把那枚扣子放进兜里，明天要还给他。'],
  情绪悬置: ['{A} 没有回头，但耳朵红了。', '「哦。」他说完，把电话挂了，坐了很久。', '她笑了一下，笑得不太对。'],
}

/** 开篇钩：3 类（第 1 章用） */
export const OPENING_HOOKS = {
  异常: ['那天 {A} 走进 {地点} 的时候，所有人都停下了筷子。', '{物} 自己动了一下，然后停了。', '灯亮着，可屋子里没有人。'],
  悬念: ['{A} 后来才知道，那天他不该出门。', '如果她当时回头，就不会有后面那些事。', '尸体摆了三天，没人来认。'],
  代入: ['我叫 {A}，{年龄}，{职业}。那天我接了一单不该接的活。', '我把 {物} 从抽屉里拿出来，已经放了 {时间}。', '你说过会回来的——这句话，我留到 {时间} 才说。'],
}

/** 金手指 10 流派 */
export const GOLDFINGERS = {
  系统: { need: '发布任务与积分', cost: '失败有惩罚，任务不可拒绝', limit: '等级/次数上限', risk: '后期容易变成「数值游戏」，读者会疲劳' },
  签到: { need: '地点/时间打卡', cost: '必须到特定地点，打卡有冷却', limit: '越签到越鸡肋，需要"高阶地点"', risk: '容易写空（每天打卡流水账）' },
  空间: { need: '随身空间/仓库', cost: '进入有代价（体力/时间静止）', limit: '容量与耐久有限', risk: '变成"背包管理员"，失去冲突' },
  模拟器: { need: '预演未来', cost: '每次预演消耗寿命/次数', limit: '只能看片段，不能改全', risk: '预演结果变相剧透，悬念被吃掉' },
  重生: { need: '知道未来', cost: '记忆有损/蝴蝶效应', limit: '只对已知事件有效', risk: '重生者降智（明知有坑还跳）' },
  传承: { need: '功法/记忆传承', cost: '传承有反噬或未完成', limit: '要逐步解锁', risk: '前期太强，后期无事可做' },
  血脉: { need: '天生血脉', cost: '失控风险/身份暴露', limit: '觉醒分层', risk: '天赋论，主角努力被抹掉' },
  契约: { need: '与灵/兽/神立约', cost: '履约义务与违约代价', limit: '契约数量与等阶', risk: '召唤物抢戏，主角变挂件' },
  科技: { need: '超时代技术', cost: '材料与能源难搞', limit: '工艺与产能', risk: '降维打击，冲突失效' },
  情报: { need: '知道别人不知道的事', cost: '情报有假/被反向利用', limit: '范围与时差', risk: '主角只会算计，缺正面冲突' },
}

export const GOLDFINGER_ELEMENTS = ['need', 'cost', 'limit']

/**
 * 金手指四要素检查（三要素 + 明确的失败风险）
 * @param {string} id 流派
 * @param {{need?:string, cost?:string, limit?:string}} card 角色/设定卡上的实际内容
 */
export function checkGoldfinger(id, card = {}) {
  const def = GOLDFINGERS[id]
  if (!def) return { ok: false, known: false, status: 'skipped', evidence: `未知流派「${id}」：可选 ${Object.keys(GOLDFINGERS).join('/')}` }
  const missing = GOLDFINGER_ELEMENTS.filter((k) => !String(card[k] || '').trim())
  return {
    ok: missing.length === 0,
    known: true,
    id,
    missing,
    status: missing.length === 0 ? 'pass' : 'warn',
    evidence: missing.length
      ? `「${id}」缺 ${missing.map((k) => ({ need: '门槛', cost: '代价', limit: '限制' }[k])).join('/')}——没代价的金手指会让读者失去紧张感`
      : `「${id}」三要素齐全`,
    risk: def.risk,
  }
}

/** 生成可注入的钩子块（按类别挑，不整库灌） */
/**
 * 金手指设定提示块（大纲阶段用）：从 10 流派里挑一两个方向，**要求写清三要素**。
 * 不替模型选流派，只给可选方向 + 必须回答的问题（避免「没有代价的金手指」）。
 */
export function buildGoldfingerBlock({ styles = [], limit = 3 } = {}) {
  const names = styles.length ? styles.filter((s) => GOLDFINGERS[s]) : Object.keys(GOLDFINGERS).slice(0, limit)
  if (!names.length) return ''
  const out = ['【金手指（如果有：必须写清三要素，否则读者失去紧张感）】']
  for (const name of names.slice(0, limit)) {
    const g = GOLDFINGERS[name]
    out.push('■ ' + name + (g.note ? '：' + g.note : ''))
    out.push('  · 门槛：' + (Array.isArray(g.threshold) ? g.threshold.join(' / ') : String(g.threshold || '—')))
    out.push('  · 代价：' + (Array.isArray(g.cost) ? g.cost.join(' / ') : String(g.cost || '—')))
    out.push('  · 限制：' + (Array.isArray(g.limit) ? g.limit.join(' / ') : String(g.limit || '—')))
    if (g.risk) out.push('  · 失败风险：' + g.risk)
  }
  out.push('写作要求：三要素缺一项就等于没约束；没有金手指的书可以忽略本块。')
  return out.join('\n')
}

export function buildHookBlock({ kind = 'ending', types = ['信息缺口', '反转'], seed = 'A', seed2 = 'B' } = {}) {
  const lib = kind === 'opening' ? OPENING_HOOKS : ENDING_HOOKS
  const picked = types.filter((t) => lib[t])
  if (!picked.length) return ''
  const out = [`【${kind === 'opening' ? '开篇' : '章尾'}钩（挑一个改造，不要照抄原句）】`]
  for (const t of picked) {
    out.push(`■ ${t}`)
    for (const tpl of lib[t]) out.push('  · ' + tpl.replace(/\{A\}/g, seed).replace(/\{B\}/g, seed2))
  }
  return out.join('\n')
}
