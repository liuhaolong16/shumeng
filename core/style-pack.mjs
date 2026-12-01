/**
 * 风格法则包（D16）
 * ==================================================================
 * 为什么要有：`knowledge/` 是**经验**（可以读），`style-profiles.json` 是**目标值**（可以量），
 * 但写的时候真正要的是**可执行的法则包**：这一章按哪个口吻写、必做哪几件事、禁做哪几件事。
 *
 * 纪律：
 *   · 包只**引用** profile 名，不复制任何阈值——否则口径会被分叉成两套（见 `lib/style-profiles.json`）。
 *   · 每个包必须写「禁做」不少于 3 条：只写"要怎样"的包等于没说。
 *   · `machine` 只登记**真的有机检**的项，并指回实现（shumeng 侧 core 或插件侧工具）；
 *     没有机检的写进 `must`，不许在 machine 里写空头承诺。
 *   · 包是**只读资产**：用户要自定义时走书目录的 `styles.local.json`（只覆盖阈值），不导入任意 md。
 */
import fs from 'node:fs'
import path from 'node:path'

/** 六个必需包（缺一个就是没做完） */
export const REQUIRED_PACKS = ['deai-web', 'fast-tomato', 'qidian-refined', 'battle-hype', 'live-dialogue', 'villain-pressure']

/** 允许出现在 machine[].owned 里的实现方 */
export const OWNERS = ['shumeng', 'plugin']

const arr = (v) => (Array.isArray(v) ? v : [])

/** 单包校验 */
export function checkStylePack(pack = {}, { profileIds = [], allIds = [] } = {}) {
  const fails = []
  const id = String(pack.id || '')
  if (!id) fails.push('缺 id')
  if (!String(pack.name || '').trim()) fails.push('缺 name')

  const ref = String(pack.profileRef || '')
  if (!ref) fails.push('缺 profileRef')
  else if (profileIds.length && !profileIds.includes(ref)) fails.push(`profileRef「${ref}」不在 style-profiles 里（死链）`)

  if (arr(pack.must).length < 3) fails.push(`must 只有 ${arr(pack.must).length} 条（至少 3 条）`)
  if (arr(pack.forbid).length < 3) fails.push(`forbid 只有 ${arr(pack.forbid).length} 条（至少 3 条）`)

  const machine = arr(pack.machine)
  if (!machine.length) fails.push('machine 为空：没有任何机检项的包就是空头承诺')
  for (const m of machine) {
    if (!String(m.rule || '').trim()) fails.push('machine 条目缺 rule')
    if (!String(m.check || '').trim()) fails.push('machine 条目缺 check（要指回实现）')
    if (!OWNERS.includes(m.owned)) fails.push(`machine.owned 必须是 ${OWNERS.join('/')}，拿到「${m.owned}」`)
  }

  const at = pack.appliesTo || {}
  const platforms = arr(at.platforms)
  if (!platforms.length) fails.push('appliesTo.platforms 为空（不确定就写 ["*"]）')
  if (allIds.length && allIds.filter((x) => x === id).length > 1) fails.push(`id「${id}」重复`)

  return { id, pass: fails.length === 0, status: fails.length ? 'fail' : 'pass', fails }
}

/** 整库校验：六个包必须齐、id 不重复、每包都过 */
export function checkStylePacks(packs = [], { profileIds = [] } = {}) {
  const all = arr(packs)
  const ids = all.map((p) => p.id)
  const fails = []

  const missing = REQUIRED_PACKS.filter((id) => !ids.includes(id))
  if (missing.length) fails.push(`缺包：${missing.join('/')}`)
  const extra = ids.filter((id) => !REQUIRED_PACKS.includes(id))
  if (extra.length) fails.push(`多出未登记的包：${extra.join('/')}`)
  const dup = ids.filter((id, i) => ids.indexOf(id) !== i)
  if (dup.length) fails.push(`id 重复：${[...new Set(dup)].join('/')}`)

  const rows = all.map((p) => checkStylePack(p, { profileIds, allIds: ids }))
  for (const r of rows) if (!r.pass) fails.push(`${r.id || '(无 id)'}: ${r.fails.join('；')}`)

  return {
    pass: fails.length === 0,
    status: fails.length ? 'fail' : 'pass',
    count: all.length,
    fails,
    rows,
    evidence: fails.length ? fails.join(' | ') : `${all.length} 包齐全，profileRef 全部命中`,
  }
}

/** 读 styles/*.json（读不到就是空数组，由 checkStylePacks 判「缺包」） */
export function loadStylePacks(dir) {
  let names = []
  try {
    names = fs.readdirSync(dir).filter((f) => f.endsWith('.json'))
  } catch {
    return []
  }
  const out = []
  for (const n of names.sort()) {
    try {
      const p = JSON.parse(fs.readFileSync(path.join(dir, n), 'utf8').replace(/^\uFEFF/, ''))
      out.push({ ...p, _file: n })
    } catch (e) {
      out.push({ id: n.replace(/\.json$/, ''), _file: n, _broken: String(e.message) })
    }
  }
  return out
}

/** 从 style-profiles.json 里取 id 列表（真源在插件 `lib/style-profiles.json`；书梦不复制它） */
export function loadProfileIds(file) {
  try {
    const p = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''))
    const arr0 = Array.isArray(p) ? p : p.profiles || Object.values(p)
    return arr0.map((x) => x.id || x.name).filter(Boolean)
  } catch {
    return null
  }
}

/** 按平台/频道挑包：`*` 通配 */
export function pickPacks(packs = [], { platform = '*', channel = '*' } = {}) {
  return arr(packs).filter((p) => {
    const at = p.appliesTo || {}
    const ps = arr(at.platforms)
    const cs = arr(at.channels)
    const okP = ps.includes('*') || ps.includes(platform)
    const okC = !cs.length || cs.includes('*') || cs.includes(channel)
    return okP && okC
  })
}

/** 渲染成可注入的提示块（只给法则，不给范文） */
export function buildStyleBlock(packs = [], { platform = '*', channel = '*' } = {}) {
  const picked = pickPacks(packs, { platform, channel })
  if (!picked.length) return ''
  const L = ['【本章按以下风格法则写（法则优先于个人习惯；没有机检项的条目由人确认）】']
  for (const p of picked) {
    L.push(`■ ${p.name}（${p.id}）`)
    for (const m of arr(p.must)) L.push('  · 必做：' + m)
    for (const f of arr(p.forbid)) L.push('  · 禁做：' + f)
  }
  return L.join('\n')
}
