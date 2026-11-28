/**
 * 文风规则（单一真源）
 * ============================================================================
 * 修的是什么：12 条规则原来**硬编码在 `index.js` 的 aigc_chapter_generate 里**——
 * 别处（prose-qc、面板、文档）拿不到同一份；改一条要改 index.js，改漏了没有任何门发现。
 * 而且它被当成「所有小说都必须遵守」的硬要求，可 docs 自己的结论是：
 *   「红楼梦 / 轻小说 / 海明威各自违反了其中几条，而它们都是名作 —— 先决定读者状态，再决定怎么写。」
 * 所以本模块做三件事：
 *   1. `RULES`：12 条规则唯一真源（id / 文本 / 是否可机检 / 与 prose-qc 的对应）
 *   2. `PROFILE_RULES`：按文风档案给**子集**（网文快 12 条 / 文学简 5 条 / 古典 3 条…），不一把尺子量所有书
 *   3. `auditStyle()`：只查机器查得动的 5 条，**并如实报哪几条没查**（不许把"没查"当"通过"）
 *
 * 来源：docs/文风对照-四本书.md §六「12 条可直接用的规则（最终版）」+ docs/文风-五类样本.md §四
 */

import { analyzeLayered } from './style-corpus.mjs'

/** 12 条规则。machine=true 表示 auditStyle 真能判；false 表示只能人读（回执里会列出来） */
export const RULES = [
  { id: 'R1', text: '每章第一句必须是动作/声音/身体感受/地点；禁止「他想」「她觉得」「她一夜没睡好」这类开头。', machine: true },
  { id: 'R2', text: '每章至少出现一个次要人物（市井的差役、伙计、守卒，或玄幻/仙侠的外门弟子、执事、族长），让他说一句人话——别让世界里只剩主角一个在说。', machine: true },
  { id: 'R3', text: '每 500 字至少一个专名或数字（人名、地名、器物、钱数、年份）。', machine: true },
  { id: 'R4', text: '比喻只用土物（锅、馒头、磨盘、草绳），允许「先给一个，再否定，换更准的」。', machine: false },
  { id: 'R5', text: '情绪写身体：不写「她很伤心」，写「她偏过头，避开了视线」。', machine: true, proseRules: ['degree', 'vague'] },
  { id: 'R6', text: '对话允许答非所问。', machine: false },
  { id: 'R7', text: '让规则变成笑点（书里的规矩越正经，越好笑）。', machine: false },
  { id: 'R8', text: '长短句必须混：每段里至少出现一次「三个字」的短句；也必须至少有一句超过 30 字。', machine: true },
  { id: 'R9', text: '把「缺什么」写具体：不写「简陋」，写「一个缺糖、一个少盐」。', machine: false },
  { id: 'R10', text: '让意识和身体打架：「意识提不起兴趣，但身体非常渴望」。', machine: false },
  { id: 'R11', text: '内心独白要两个人吵架（一个说去，一个说别去）。', machine: false },
  { id: 'R12', text: '不精确但真实：「大概七八本的样子」比「七本」更像人眼。', machine: false },
]

export const ALL_RULE_IDS = RULES.map((r) => r.id)

/**
 * 每个档案用哪几条。
 * 依据（docs 原文的结论，不是拍脑袋）：
 *   · 网文快：12 条全部来自四本网文，直接全套
 *   · 网文慢：去掉 R7（笑点）——诡秘/世界混乱不靠这个
 *   · 文学繁：去掉 R2/R3/R6/R7（小人物、专名密度、答非所问、笑点都是网文语法）
 *   · 文学简：保留 R1/R5/R6/R8/R12 —— 海明威靠短句、事实、留白
 *   · 轻小说：保留 R1/R5/R8/R11/R12 —— 第一人称内心吐槽是核心
 *   · 古典：只保留 R5/R9/R11 —— 红楼梦本身就违反 R1/R2/R3/R12
 *   · 女频（2026-11-07 采集）：R1/R5/R8/R11/R12 —— 情绪靠身体与对白，关系戏常在一间屋子里，不强求专名密度
 *   · 历史（2026-11-07 采集）：R1/R3/R5/R8/R11/R12 —— 账目/官称是硬通货，保留 R3
 *   · general：没有题材信息时的最小公倍集（不把网文语法强加给所有书）
 */
export const PROFILE_RULES = {
  general: ['R5', 'R8', 'R9', 'R10', 'R11', 'R12'],
  'fast-web': ALL_RULE_IDS,
  'slow-web': ['R1', 'R2', 'R3', 'R4', 'R5', 'R6', 'R8', 'R9', 'R10', 'R11', 'R12'],
  'literary-dense': ['R4', 'R5', 'R8', 'R9', 'R11', 'R12'],
  'literary-plain': ['R1', 'R5', 'R6', 'R8', 'R12'],
  'light-novel': ['R1', 'R5', 'R8', 'R11', 'R12'],
  classical: ['R5', 'R9', 'R11'],
  // 2026-11-07（17K 采集）：以下两档案按实测样本定子集，不套用男频全套。
  // 女频：情绪靠身体/对白推进，不要求「每 500 字一个专名」（关系戏常在一间屋子里）；
  // 历史：账目/官称是硬通货，保留 R3；但不强求「答非所问」与「土物比喻」。
  'female-web': ['R1', 'R5', 'R8', 'R11', 'R12'],
  'history-web': ['R1', 'R3', 'R5', 'R8', 'R11', 'R12'],
  // 女频古言：宫斗/宅斗靠叙述与礼数，对白可以很少；保留 R1/R5/R8/R11/R12，不强求专名密度。
  'female-ancient': ['R1', 'R5', 'R8', 'R11', 'R12'],
  // 赛博/怪谈：以设定与规则推进，R1（开篇别内心独白）仍适用；R3 专名密度对怪谈不成立。
  cyberpunk: ['R1', 'R5', 'R8', 'R11', 'R12'],
  cthulhu: ['R1', 'R5', 'R8', 'R11', 'R12'],
  // 原著腔：证词体开篇本就可能是内心叙述，R1 不适用；其余保留。
  'cthulhu-classic': ['R5', 'R8', 'R11', 'R12'],
  // 男频：爽文靠对话与事件推进，开篇常从动作起；日常流派同理。
  'male-web': ['R1', 'R5', 'R8', 'R11', 'R12'],
  'male-slice': ['R1', 'R5', 'R8', 'R11', 'R12'],
  /* N-1055（2026-11-20）：年代现实向。R2（次要人物说人话）与 R3（专名/数字密度）
   * **内建在这个档案里**，不靠题材口兜底——这个档案本来就是为这个题材建的。 */
  'realism-cn-1990s': ['R1', 'R2', 'R3', 'R5', 'R8', 'R9', 'R11', 'R12'],
}

export function profileRuleIds(profileId) {
  const id = String(profileId || '').trim() || 'general'
  return PROFILE_RULES[id] ? [...PROFILE_RULES[id]] : null
}

/**
 * **题材口**（N-1055 / 原方案 P1-2）：规则子集原来只按**文体**切，结果年代现实向
 * 借到 `literary-dense` 的子集 `R4/R5/R8/R9/R11/R12` —— **不含 R2（次要人物说人话）与
 * R3（每 500 字一个专名/数字）**，而这两条正是年代现实向立住世界的两条。
 * 这里的口径是：**题材只能加，不能减**（`档案子集 ∪ 题材子集`），不推翻文体判断。
 */
export const TOPIC_RULES = {
  realism: ['R1', 'R2', 'R3', 'R5', 'R8', 'R11', 'R12'],
  era: ['R1', 'R2', 'R3', 'R5', 'R8', 'R9', 'R12'],
  slice: ['R1', 'R2', 'R3', 'R5', 'R8', 'R9', 'R12'],
}

/** 题材 id 归一：form.tags 里写「现实向/年代/代际」也能认 */
const TOPIC_ALIAS = {
  现实向: 'realism', 现实: 'realism', realism: 'realism', xianshi: 'realism',
  年代: 'era', 时代: 'era', era: 'era', shidai: 'era',
  日常: 'slice', 生活流: 'slice', slice: 'slice', yongsheng: 'slice',
}

export function normalizeTopics(topics = []) {
  const out = new Set()
  for (const t of (Array.isArray(topics) ? topics : [topics])) {
    const k = String(t || '').trim()
    if (!k) continue
    const id = TOPIC_ALIAS[k] || TOPIC_ALIAS[k.toLowerCase()]
    if (id && TOPIC_RULES[id]) out.add(id)
  }
  return [...out]
}

/** 取某档案的规则对象（未知档案回退 general，并说明）；给了题材就做并集 */
export function rulesForProfile(profileId, opts = {}) {
  const id = String(profileId || '').trim() || 'general'
  const topics = normalizeTopics(opts.topics || [])
  const topicIds = topics.flatMap((t) => TOPIC_RULES[t] || [])
  const ids = PROFILE_RULES[id]
  if (!ids) {
    const merged = [...new Set([...PROFILE_RULES.general, ...topicIds])]
    return {
      ok: true, profileId: 'general', fallback: true, topics,
      rules: RULES.filter((r) => merged.includes(r.id)),
      reason: `未知文风档案 ${id}，回退 general${topics.length ? ` + 题材 ${topics.join('/')}` : ''}`,
    }
  }
  const merged = [...new Set([...ids, ...topicIds])]
  return {
    ok: true, profileId: id, fallback: false, topics,
    rules: RULES.filter((r) => merged.includes(r.id)),
    reason: `${id}：${ids.length} 条${topics.length ? ` + 题材 ${topics.join('/')}（并集 ${merged.length} 条）` : ''}`,
  }
}

/** 拼进 system prompt 的规则块 */
export function buildStyleRulesBlock(profileId, { includeManualNote = true } = {}) {
  const r = rulesForProfile(profileId)
  const lines = ['【文风规则（硬要求，逐条照做）】']
  r.rules.forEach((x, i) => lines.push(`${i + 1}. ${x.text}`))
  if (includeManualNote) {
    const manual = r.rules.filter((x) => !x.machine).map((x) => x.id)
    if (manual.length) lines.push(`（其中 ${manual.join('、')} 只能人读，机器不会替你判；别因为没报错就以为做到了。）`)
  }
  return { ok: true, profileId: r.profileId, text: lines.join('\n'), rules: r.rules, reason: r.reason }
}

// 2026-11-07（17K 采集）：原表只有市井职业，把《修罗武神》《说好流放边关》这类
// **通篇有配角说话**的男频/女频章判成「缺市井人声」——是判据太窄，不是文本有问题。
// 补进玄幻/仙侠/军营的功能性配角称谓；负控（全篇只有主角内心）仍然一条都命中不了。
/* 2026-11-08 扩充：原表几乎全是古风市井（差役/伙计/守卒/村汉），
 * 套在现代职业场景会**误报**——实测《第七次心跳》写的是三甲医院抢救室
 * （护士长周素兰、患者、家属全在场、都在说话），却因「护士/患者/家属」不在表里被判
 * 「全篇没有一个小人物，缺市井人声」。补现代职业称谓；负控（全篇只有主角内心）仍命中不了。 */
const MINOR_ROLES = /差役|伙计|守卒|学徒|村汉|掌柜|小二|媒婆|更夫|杂役|车夫|脚夫|丫鬟|小厮|摊主|船夫|兵卒|吏员|轿夫|马夫|渔夫|屠户|账房|跑堂|看门|门房|里正|保长|挑夫|货郎|教书先生|稳婆|牙人|族长|长老|执事|弟子|门人|护卫|侍卫|侍女|随从|族人|亲卫|管事|家丁|仆役|教习|哨探|军士|军户|部下|手下|管理员|保安|门卫|邻居|房东|店员|前台|医生|医师|护士|护工|主任|院长|大夫|患者|病人|家属|陪护|警察|民警|交警|刑警|消防员|司机|的哥|外卖员|快递员|同事|员工|老板|经理|秘书|助理|学生|同学|老师|校长|教练|队长|队员|记者|律师|会计|工程师|程序员|技术员|客服|收银|保洁|工头|师傅|保姆|月嫂|摊贩|商贩|库丁|库吏|主簿|录事|司吏|书手|抄录|誊录|吏目|差官|押司|书办|刑房|牢头|禁子|狱卒|仵作|仵当|庙祝|香客|船家|艄公|渡夫|矿工|窑工|织工|绣娘|匠人|铁匠|木匠|石匠|刻工|铸工|桶匠|篾匠|染匠|油工|灶户|盐丁|漕丁|驿卒|铺兵|铺丁|塘兵|线人|眼线|掮客|中人|说合|揽头|包工|掌柜娘|账房先生/

/**
 * 只查机器查得动的那些条。返回的 `checked` / `manual` 必须被调用方如实转述。
 * @param {string} text 正文
 * @param {{profileId?:string}} [opts]
 */
export function auditStyle(text, opts = {}) {
  const body = String(text || '').replace(/<!--[\s\S]*?-->/g, '').trim()
  if (!body) return { ok: false, profileId: opts.profileId || 'general', hits: [], checked: [], manual: [], reason: '正文为空' }

  const prof = rulesForProfile(opts.profileId)
  const active = new Set(prof.rules.map((r) => r.id))
  const hits = []
  // line：R1（开头）命中第 1 段=行 1；R2/R3/R8 是「全文缺 X / 密度不足」这类整体判定，没有单一行 → null。
  const add = (id, msg, line = null) => hits.push({ rule: id, msg, line })

  const paras = body.split(/\n+/).map((s) => s.trim()).filter(Boolean)
  const first = paras[0] || ''

  // R1 开头
  if (active.has('R1') && (/^(他|她)(想|觉得|感到|知道|明白)/.test(first) || /一夜没睡好/.test(first))) {
    add('R1', '开头是内心独白（他想/她觉得/一夜没睡好），不是动作/声音/身体/地点', 1)
  }

  // R2 小人物
  if (active.has('R2') && !MINOR_ROLES.test(body)) {
    add('R2', '全篇没有一个小人物（差役/伙计/守卒/村汉…），缺市井人声')
  }

  // R3 专名/数字密度
  if (active.has('R3')) {
    // 分母用**汉字数**，不是 body.length：标点会把「每 500 字」抬高，
    // 实测样本 2 就因此被误判（2124 汉字但含标点 2932 字符 → 要求 6 个专名，实际 5 个）。
    const hanChars = (body.match(/[\u4e00-\u9fa5]/g) || []).length
    const per500 = Math.max(1, Math.round(hanChars / 500))
    // 2026-11-07（17K 采集）：原正则只认「年/月/两/石…」+「司/院/坊/巷…」，
    // 玄幻/仙侠的「圣羊族 / 青云峰 / 清门 / 大殿」一个都不算 → 实测把《修罗武神》判成 0。
    // 判据太窄，按规则原文（专名或数字）补进势力/地形/建筑类后缀。
    const numOrName = (body.match(/[0-9一二三四五六七八九十百千两]+(年|月|日|文|两|石|岁|步|寸|尺|盏|根|条|块|斤|名|人|个)|[\u4e00-\u9fa5]{2,4}(司|院|坊|巷|桥|市|楼|县|州|族|宗|门|殿|阁|峰|宫|派|堂|会|帮|界|域|谷|洞|关|山|河|城|国|府|镇|堡)/g) || []).length
    if (numOrName < per500) add('R3', `专名/数字密度不足（${numOrName} < ${per500} 个/500 汉字）`)
  }

  // R5 情绪直说
  if (active.has('R5')) {
    const emo = (body.match(/(很|非常|十分|极其|格外|特别)(伤心|害怕|愤怒|高兴|难过|紧张|激动|痛苦|惊讶|失望|开心)/g) || []).length
    if (emo > 3) add('R5', `情绪直说 ${emo} 次（超过 3 次），应写身体动作`)
  }

  // R8 长短句：**分布判据**（N-1055 / 原方案 P1-1）
  if (active.has('R8')) {
    /* 旧判据只问"有没有一个三字短句、有没有一句超 30 字"——存在性判据抓不到"碎"。
     * 实测：ch001 的 R8 通过（0 命中），而人读是"一句一动作一切"。
     * 新判据看分布，但阈值**必须落在真人样本包络之外**，否则会把 58 个真实样本判红：
     *   实测 57 个样本的叙述层：短句比 max 0.66 / p90 min 12 / 连续短句串 max 10（10 个样本有串）
     *   ⇒ 取短句比 > 0.75、p90 < 10、短句串 ≥ 8 才算"碎到没人这样写"。
     * 叙述层句数不足（<20）时退回旧的存在性检查，并如实说明。 */
    const L = analyzeLayered(body)
    if (L.layersJudgeable.narration) {
      const n = L.narration
      if (n.shortRatio > 0.75) add('R8', `叙述层短句（≤8 字）占 ${(n.shortRatio * 100).toFixed(0)}%（>75%）：几乎全是短句，读者读到的是打断而不是克制`)
      if (n.p90SentenceLen < 10) add('R8', `叙述 p90 句长只有 ${n.p90SentenceLen}（<10）：全文没有一句能兜住信息`)
      if (n.shortRuns > 12) add('R8', `连续短句串 ${n.shortRuns} 处（≥5 句且每句 <12 字算一处）：这是「碎」的分布特征`)
    } else {
      const has3 = paras.some((p) => p.split(/[。！？…」]/).some((s) => s.trim().length > 0 && s.trim().length <= 3))
      const has30 = body.split(/[。！？…]/).some((s) => s.trim().length > 30)
      if (!has3) add('R8', '缺三字短句（长短句没混；注：叙述句不足 20，用的是旧存在性判据）')
      if (!has30) add('R8', '全文没有一句超过 30 字（注：叙述句不足 20，用的是旧存在性判据）')
    }
  }

  // R12 不做机检：它是**许可**（允许「大概七八本的样子」），不是**义务**。
  // 早先实现把「0 个模糊词」判成违规，实测把两篇真实样本全判红——那是判据选错，
  // 不是文本有问题。R12 留在规则集里给提示词用，但只由人读。

  const checked = prof.rules.filter((r) => r.machine).map((r) => r.id)
  const manual = prof.rules.filter((r) => !r.machine).map((r) => r.id)
  return {
    ok: hits.length === 0,
    profileId: prof.profileId,
    fallback: prof.fallback,
    hits,
    checked,
    manual,
    ruleCount: prof.rules.length,
    note: `查了 ${checked.length}/${prof.rules.length} 条（${checked.join('、') || '无'}）；没查的 ${manual.length} 条只能人读：${manual.join('、') || '无'}。`,
  }
}
