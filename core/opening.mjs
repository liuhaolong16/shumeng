/**
 * 书梦 · 开篇验收（四窗口 + 100 分卡 + 12 类低留存）
 * ============================================================
 * 出处：novel-engine `references/28-opening-scorecard.md`（已逐字实读 §一–§七）。
 *
 * 三条纪律：
 *   ① **窗口按序**：W1 没达标就不许进 W2——所以这里输出的是「卡在第几窗」，不是一个平均分；
 *   ② **机检子集**：8 个模块里只有可机检的部分算分，判不了的进 `manual`，不冒充；
 *   ③ **封顶规则**：任一模块 ≤5 → 总分 ≤79；W2 未过 → ≤69。
 */

const WEATHER = ['雨', '雪', '风', '雾', '阳光', '天空', '云', '阴天', '阳光', '天气', '气温', '黄昏', '清晨']
const ACTION = ['走', '跑', '抓', '推', '拉', '拿', '砍', '喊', '问', '砸', '踢', '夺', '闯', '翻', '撕', '拔', '按住', '踹', '撞', '递']
const ABNORMAL = ['突然', '竟', '却', '反而', '不对', '奇怪', '怎么会', '竟然', '偏偏', '倒', '偏偏']
const COST = ['代价', '血', '疼', '痛', '断', '碎', '死', '伤', '失去', '赔', '欠', '废', '毁', '忘']
const REACTION = ['后退', '抬头', '看', '握', '捏', '咬牙', '呼吸', '手', '眼', '喉咙', '肩', '指尖']
const GAP = ['却不知道', '只有他', '没人知道', '不知道的是', '其实', '原来', '秘密', '瞒着']
const UNFINISHED = ['？', '?', '还没', '尚未', '到底', '究竟', '为什么', '会不会', '是不是', '门外', '身后', '好像', '直到', '不对劲']
const CHANGED = ['成了', '不再是', '失去', '得到', '变成', '再也', '第一次', '终于']
const MECH = ['系统', '金手指', '异能', '记忆', '当铺', '交易', '面板', '抽奖', '签到', '重生', '穿越']
const INFO_DUMP = ['规则', '历史', '势力', '大陆', '王国', '千年', '传说', '纪元', '王朝', '位面']
const GENRE = ['末世', '废土', '都市', '玄幻', '修仙', '悬疑', '系统', '重生', '穿越', '当铺', '诡', '副本', '无限流']
const SELL = ['打脸', '翻盘', '逆袭', '爽', '强', '第一', '最强', '跪', '求', '拿走', '换']
const SLOW = ['慢热', '请耐心', '后面会', '坚持看', '越往后越']
const CHEAT = ['觉醒', '获得', '系统', '异能', '金手指']
const BLAME = ['惨', '穷', '病', '跪', '哭', '骂', '打', '欺', '辱']
const FIGHTBACK = ['还手', '反击', '反手', '拔刀', '咬牙站', '抬头', '不再', '拒绝']
const CONFLICT = ['吵', '骂', '争', '逼', '拦', '拽', '抢', '刀', '拳', '耳光']

/* ── 文本工具 ── */
export function stripMeta(text) {
  return String(text || '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/^\s*#\s+.*$/m, '')
    .trim()
}
const chars = (s) => (String(s || '').match(/[\u4e00-\u9fa5]/g) || []).length
const paras = (s) => String(s || '').split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean)
const sentences = (s) => String(s || '').split(/[。！？!?…\n]+/).map((x) => x.trim()).filter(Boolean)
const hasAny = (s, list) => list.some((w) => String(s || '').includes(w))
const countAny = (s, list) => list.reduce((n, w) => n + (String(s || '').split(w).length - 1), 0)
const take = (s, n) => Array.from(String(s || '')).slice(0, n).join('')
/** 去掉引号内台词：判断叙述层的病（如回忆抢戏）时，别人嘴里说的「三年前」不算 */
export function stripDialogue(text) {
  return String(text || '')
    .replace(/[“"「][\s\S]*?[”"」]/g, '')
    .replace(/[‘'][\s\S]*?[’']/g, '')
}

/** 取前 N 个汉字（跳过元数据与标题行） */
export function head(text, n = 300) {
  return take(stripMeta(text), n)
}

/* ── 四窗口 ── */
export function checkWindows(book = {}) {
  const chs = Array.isArray(book.chapters) ? book.chapters : []
  const first = chs[0] ? stripMeta(chs[0].text) : ''
  const out = []

  /* 长句会把「前 3 句」撑成 200 字的世界观倾倒——再取前 120 字，保证真的只看开头 */
  const s3 = take(sentences(first).slice(0, 3).join('。'), 120)
  const w1ok = hasAny(s3, ABNORMAL) || hasAny(s3, COST) || hasAny(s3, ACTION)
  const w1weather = hasAny(s3, WEATHER) && !hasAny(s3, ACTION)
  const w1state = w1ok && !w1weather ? 'pass' : 'fail'
  out.push({
    id: 'W1',
    name: '第一句（1–3 句）',
    state: w1state,
    reason: !first ? '还没有正文' : w1state === 'pass' ? '第一句有异常/代价/具体处境' : w1weather ? '第一句是天气或风景，没有人物动作' : '第一句看不出异常、损失或具体处境',
    evidence: take(s3, 60),
  })
  if (!first) return { ok: false, items: out, stoppedAt: 'W1' }
  /* 按序卡住：W1 没过，不许往下评 W2 —— 否则「卡在哪一窗」就说不清 */
  if (w1state !== 'pass') return { ok: false, items: out, stoppedAt: 'W1' }

  const w2 = head(first, 300)
  const cats = {
    异常: hasAny(w2, ABNORMAL),
    代价: hasAny(w2, COST),
    反应: hasAny(w2, REACTION),
    信息差: hasAny(w2, GAP),
    缺口: hasAny(w2, UNFINISHED),
  }
  const got = Object.values(cats).filter(Boolean).length
  out.push({
    id: 'W2',
    name: '第一屏（0–300 字）',
    state: got >= 4 ? 'pass' : got === 3 ? 'warn' : 'fail',
    reason: `五句链命中 ${got}/5（异常·代价·反应·信息差·缺口）：缺 ${Object.entries(cats).filter(([, v]) => !v).map(([k]) => k).join('、') || '无'}`,
    evidence: take(w2, 80),
    chain: cats,
  })
  if (got < 4) return { ok: false, items: out, stoppedAt: 'W2' }

  const ch1 = first
  const tail = Array.from(ch1).slice(-100).join('')
  const w3 = chars(ch1) >= 600 && hasAny(tail, UNFINISHED)
  out.push({
    id: 'W3',
    name: '第一章',
    state: w3 ? 'pass' : 'warn',
    reason: w3 ? '第一章有兑现且章末未完成' : chars(ch1) < 600 ? `第一章只有 ${chars(ch1)} 字，样本不足` : '章末收得太圆，读者没有点下一章的理由',
    evidence: tail,
  })
  if (!w3) return { ok: false, items: out, stoppedAt: 'W3' }

  if (chs.length < 3) {
    out.push({ id: 'W4', name: '前三章', state: 'skipped', reason: `只有 ${chs.length} 章：前三章无法判定` })
    return { ok: false, items: out, stoppedAt: 'W4' }
  }
  const c2 = stripMeta(chs.find((c) => Number(c.no) === 2)?.text || '')
  const c3 = stripMeta(chs.find((c) => Number(c.no) === 3)?.text || '')
  const w4 = hasAny(c2, COST) && (hasAny(c3, CHANGED) || hasAny(c3, ['兑现', '打脸', '翻盘']))
  out.push({
    id: 'W4',
    name: '前三章',
    state: w4 ? 'pass' : 'warn',
    reason: w4 ? '规则试过、代价露过、兑现过一次' : '前三章没走完「试规则 → 露代价 → 兑现」',
  })
  return { ok: out.every((i) => i.state === 'pass'), items: out, stoppedAt: w4 ? '' : 'W4' }
}

/* ── 12 类低留存 ── */
export const LOW_RETENTION = [
  {
    id: 'LR01', name: '世界观说明书',
    test(c) {
      const p = paras(c).slice(0, 3).join('')
      return hasAny(p, INFO_DUMP) && countAny(p, ACTION) === 0
    },
    fix: '删到只留「影响主角今天行动」的那一条',
  },
  {
    id: 'LR02', name: '天气与风景镜头',
    test(c) {
      const p = paras(c)[0] || ''
      return hasAny(p, WEATHER) && !hasAny(p, ACTION)
    },
    fix: '从声音、疼痛、对话、错误动作切入',
  },
  {
    id: 'LR03', name: '梦醒开局',
    test(c) {
      return /睁开眼|醒来/.test(head(c, 120)) && /梦|天花板|陌生/.test(head(c, 200))
    },
    fix: '换成醒之前已经在发生的事',
  },
  {
    id: 'LR04', name: '会议点名册',
    test(c) {
      const names = new Set(head(c, 400).match(/[\u4e00-\u9fa5]{2,3}(?=[说道问喊])/g) || [])
      return names.size >= 5
    },
    fix: '只留 2 个，其余用身份代称',
  },
  {
    id: 'LR05', name: '被动主角',
    test(c) {
      return !hasAny(head(c, 300), ACTION)
    },
    fix: '给他一个「不做就会更糟」的动作',
  },
  {
    id: 'LR06', name: '苦难堆叠',
    test(c) {
      const ps = paras(c).slice(0, 4)
      let run = 0
      for (const x of ps) {
        if (hasAny(x, BLAME) && !hasAny(x, FIGHTBACK)) {
          if (++run >= 3) return true
        } else run = 0
      }
      return false
    },
    fix: '第一次打击后就让他还手',
  },
  {
    id: 'LR07', name: '神秘欠账',
    test(c) {
      const h = head(c, 600)
      return countAny(h, ['秘密', '身份', '来历']) >= 3 && !/\d|[一二三四五六七八九十]+年/.test(h)
    },
    fix: '给一个可验证的具体细节',
  },
  {
    id: 'LR08', name: '无代价金手指',
    test(c) {
      return hasAny(head(c, 600), CHEAT) && !hasAny(head(c, 900), COST)
    },
    fix: '第一次使用就付一次代价',
  },
  {
    id: 'LR09', name: '回忆抢戏',
    test(c) {
      const narr = stripDialogue(head(c, 300))
      return /回忆|那年|小时候|三年前|十年前/.test(narr)
    },
    fix: '回忆压到 200 字内，或后置到第三章',
  },
  {
    id: 'LR10', name: '伪冲突',
    test(c) {
      return hasAny(head(c, 500), CONFLICT)
        && !hasAny(head(c, 800), COST)
        && !hasAny(head(c, 800), ['摔门', '离开', '不再'])
    },
    fix: '让冲突产生一个不可撤回的结果',
  },
  {
    id: 'LR11', name: '门面错配',
    test(c, book) {
      const t = String((book && book.title) || '')
      if (!t) return false
      return !head(c, 300).includes(t.slice(0, 2)) && /最强|第一|无敌/.test(t) && !hasAny(head(c, 300), SELL)
    },
    fix: '改正文或改门面，二者必须一致',
  },
  {
    id: 'LR12', name: '作者自我劝退',
    test(c) {
      return hasAny(head(c, 300), SLOW)
    },
    fix: '全删，一个不留',
  },
]

export function detectLowRetention(book = {}) {
  const chs = Array.isArray(book.chapters) ? book.chapters : []
  const text = chs[0] ? stripMeta(chs[0].text) : ''
  const hits = []
  for (const d of LOW_RETENTION) {
    let hit = false
    try { hit = Boolean(d.test(text, book)) } catch { hit = false }
    if (hit) hits.push({ id: d.id, name: d.name, fix: d.fix })
  }
  return { ok: hits.length === 0, total: LOW_RETENTION.length, hits }
}

/* ── 8 模块 100 分卡（机检子集） ── */
export const OPENING_MODULES = [
  {
    id: 'A', name: '类型卖点前置', max: 15,
    score(c) {
      const h = head(c, 300)
      let got = 0
      if (hasAny(h, GENRE)) got += 5
      if (hasAny(h, SELL)) got += 5
      if (hasAny(h, ABNORMAL) || hasAny(h, CONFLICT)) got += 5
      return { got, note: '题材词 / 爽点词 / 冲突信号 各 5 分' }
    },
  },
  {
    id: 'B', name: '主角可跟随', max: 15,
    score(c) {
      const h = head(c, 300)
      let got = 0
      if (/他|她|我|男主|女主/.test(h)) got += 5
      if (countAny(h, ACTION) >= 2) got += 5
      if (hasAny(h, ['要', '必须', '得', '不能', '再不'])) got += 5
      return { got, note: '主角登场 / 主动动作 ≥2 / 具体欲望或阻碍' }
    },
  },
  {
    id: 'C', name: '冲突与代价', max: 15,
    score(c) {
      const h = head(c, 300)
      let got = 0
      if (hasAny(h, CONFLICT)) got += 5
      if (hasAny(h, COST)) got += 5
      if (hasAny(h, ['如果', '否则', '不然', '就再也', '再也'])) got += 5
      return { got, note: '当场冲突 / 代价可见 / 后果不可撤回' }
    },
  },
  {
    id: 'D', name: '局面变化', max: 15,
    score(c) {
      const tail = Array.from(stripMeta(c)).slice(-200).join('')
      const got = hasAny(tail, CHANGED) ? 15 : hasAny(tail, UNFINISHED) ? 8 : 0
      return { got, note: '开篇结束时的处境与开头不同（哪怕更糟）' }
    },
  },
  {
    id: 'E', name: '核心机制兑现', max: 15,
    score(c) {
      const h = head(c, 900)
      const n = countAny(h, MECH)
      const demo = hasAny(h, ['用', '开', '换', '收', '试', '触发', '启动'])
      return { got: n >= 2 && demo ? 15 : n >= 1 && demo ? 10 : n >= 1 ? 5 : 0, note: '机制被「演示」过，不只是被提到' }
    },
  },
  {
    id: 'F', name: '信息控制', max: 10,
    score(c) {
      const p3 = paras(c).slice(0, 3).join('')
      const dump = countAny(p3, INFO_DUMP)
      return { got: dump === 0 ? 10 : dump === 1 ? 6 : 0, note: '前 3 段不倾倒设定' }
    },
  },
  {
    id: 'G', name: '节奏与章尾', max: 10,
    score(c) {
      const ps = paras(c).map((p) => chars(p))
      const hasRange = ps.length >= 3 && Math.max(...ps) - Math.min(...ps) >= 40
      const tail = Array.from(stripMeta(c)).slice(-100).join('')
      return { got: (hasRange ? 5 : 0) + (hasAny(tail, UNFINISHED) ? 5 : 0), note: '段长有高低差 / 章末停在未完成处' }
    },
  },
  {
    id: 'H', name: '语言与格式', max: 5,
    score(c) {
      const h = head(c, 600)
      const ai = countAny(h, ['仿佛', '似乎', '一丝', '一抹', '不禁', '缓缓', '静静', '默默'])
      const dialogue = /[“"「]/.test(h)
      return { got: (ai <= 1 ? 3 : 0) + (dialogue ? 2 : 0), note: '无 AI 词堆叠 / 有对话' }
    },
  },
]

export function scoreOpening(book = {}) {
  const chs = Array.isArray(book.chapters) ? book.chapters : []
  const first = chs[0] ? stripMeta(chs[0].text) : ''
  if (!first) return { ok: false, blocked: true, reason: '还没有正文：开篇卡无从判定', score: null }

  const modules = OPENING_MODULES.map((m) => {
    const r = m.score(first)
    const got = Math.max(0, Math.min(m.max, Math.round(r.got)))
    return { id: m.id, name: m.name, max: m.max, got, ratio: got / m.max, note: r.note }
  })
  let total = modules.reduce((n, m) => n + m.got, 0)
  const windows = checkWindows(book)
  const lr = detectLowRetention(book)

  const caps = { singleModule: false, window: false, applied: null }
  /* 「单点崩塌」只对满分 >5 的模块成立：H 模块满分就是 5，拿满不该触发封顶 */
  if (modules.some((m) => m.max > 5 && m.got <= 5)) {
    caps.singleModule = true
    total = Math.min(total, 79)
  }
  const w2 = windows.items.find((i) => i.id === 'W2')
  if (w2 && w2.state === 'fail') {
    caps.window = true
    total = Math.min(total, 69)
  }
  if (caps.singleModule) caps.applied = 'singleModule'
  else if (caps.window) caps.applied = 'window'

  let verdict
  if (total >= 85) verdict = { id: 'go', text: `${total} ≥ 85：可进下一阶段` }
  else if (total >= 70) verdict = { id: 'fix', text: `${total}：定向修最弱两模块` }
  else verdict = { id: 'rebuild', text: `${total} < 70：重构开篇` }

  const weakest = modules.slice().sort((a, b) => a.ratio - b.ratio).slice(0, 2).map((m) => ({ id: m.id, name: m.name, got: m.got, max: m.max }))
  const manual = [
    'D 局面变化是否「真的变了」需人读（机检只看结尾词）',
    'E 机制是否演示而非提及，需人确认是不是真在看懂',
    'A 题材卖点是否一眼可辨，机检只数关键词',
  ]
  return {
    ok: total >= 70,
    score: total,
    verdict,
    caps,
    modules,
    weakest,
    windows,
    lowRetention: lr,
    manual,
    text: [
      `开篇 ${total}/100  ${verdict.text}`,
      windows.stoppedAt ? `卡在 ${windows.stoppedAt}` : '四窗口全过',
      lr.hits.length ? `低留存命中 ${lr.hits.length} 类：${lr.hits.map((h) => h.name).join('、')}` : '无低留存命中',
      `最弱：${weakest.map((w) => `${w.id} ${w.name} ${w.got}/${w.max}`).join('；')}`,
    ].join('\n'),
  }
}
