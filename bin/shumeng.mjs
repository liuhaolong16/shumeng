#!/usr/bin/env node
/**
 * 书梦 · 独立 CLI
 * ============================================================
 * 纪律（与包内其它工具一致）：
 *   · 结果一律打印 JSON，便于被别的 agent / 流水线接；
 *   · 错误写 stderr，退出码非 0；
 *   · 判不了返回 skipped，不返回「通过」；
 *   · 不联网、不写仓库外路径。
 *
 * 用法见 `node bin/shumeng.mjs help`。
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..')
const PKG = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'))

async function core() {
  return import(new URL('../core/index.mjs', import.meta.url).href)
}
async function fsAdapter() {
  return import(new URL('../adapters/fs.mjs', import.meta.url).href)
}

/* ── 参数 ── */
const argv = process.argv.slice(2)
const cmd = argv[0] && !argv[0].startsWith('--') ? argv[0] : 'help'
const opts = {}
for (let i = cmd === 'help' ? 0 : 1; i < argv.length; i++) {
  const a = argv[i]
  if (!a.startsWith('--')) continue
  const k = a.slice(2)
  const v = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[(i += 1)] : 'true'
  opts[k] = v
}
const textMode = opts.text === 'true'

function out(obj, code = 0) {
  if (textMode && obj && obj.text) process.stdout.write(obj.text.endsWith('\n') ? obj.text : obj.text + '\n')
  else process.stdout.write(JSON.stringify(obj, null, 2) + '\n')
  if (code) process.exitCode = code
  return obj
}
function die(msg, code = 2) {
  process.stderr.write(JSON.stringify({ ok: false, error: msg }, null, 2) + '\n')
  process.exit(code)
}

/* ── 数据表 ── */
function loadData() {
  const dir = path.join(ROOT, 'data')
  if (!fs.existsSync(dir)) return []
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .map((file) => {
      const p = path.join(dir, file)
      try {
        const d = JSON.parse(fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, ''))
        return { file, asOf: d.asOf || '', reviewAfter: d.reviewAfter || '', keys: Object.keys(d).length }
      } catch (e) {
        return { file, error: e.message }
      }
    })
}

function today() {
  return new Date().toISOString().slice(0, 10)
}

async function loadBook(root) {
  const { createFsAdapter } = await fsAdapter()
  const base = path.resolve(root || process.cwd())
  if (!fs.existsSync(base)) die(`目录不存在：${base}`)
  const ad = createFsAdapter(base)
  const book = ad.readBook('')
  return { ad, book, base }
}

/* ── 命令 ── */
const COMMANDS = {
  async doctor() {
    const data = loadData()
    const stale = data.filter((d) => d.reviewAfter && d.reviewAfter < today())
    const testDir = path.join(ROOT, 'test')
    const tests = fs.existsSync(testDir) ? fs.readdirSync(testDir).filter((f) => f.endsWith('.test.mjs')).length : 0
    const caps = (() => {
      try {
        return JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'capabilities.json'), 'utf8'))
      } catch {
        return null
      }
    })()
    const r = {
      ok: true,
      name: PKG.name,
      version: PKG.version,
      node: process.version,
      root: ROOT,
      coreVersion: (await import(new URL('../core/index.mjs', import.meta.url).href)).CORE_VERSION,
      capabilities: caps || { note: 'data/capabilities.json 未提供，按 standalone 处理' },
      data: { files: data.length, stale: stale.map((s) => s.file) },
      tests,
      /* 2026-11-29：语料分层——只有公有领域的 4 篇随包；其余 58 篇属第三方节选，留仓私有。 */
      /* 2026-11-29：档位显形（商店档 = 平台代收；本地不联网、不硬锁） */
      tier: (await import(new URL("../core/license.mjs", import.meta.url).href)).describeTier(),
      corpus: (() => {
        const dir = path.join(ROOT, 'data', 'style-corpus')
        /* 只数 NN-*.md 语料样本；NOTICE.md 是版权声明，不算语料，别把它误报成「私有节选」。 */
        const all = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /^\d{2}-.*\.md$/.test(f)) : []
        const pub = all.filter((f) => /^(04|05|06|07)-/.test(f))
        return { total: all.length, publicDomain: pub.length, privateKept: all.length - pub.length }
      })(),      adapters: { fs: true, aigc: Boolean(process.env.SHUMENG_PLUGIN) },
      pluginLinked: Boolean(process.env.SHUMENG_PLUGIN),
    }
    r.text = [
      `书梦 v${PKG.version}  (node ${process.version})`,
      `核心 ${r.coreVersion} · 数据表 ${data.length} 个${stale.length ? `（过期 ${stale.length}）` : ''} · 自带测试 ${tests} 个`,
      `插件联动：${r.pluginLinked ? '已注入' : '未注入（standalone 模式）'}`,
      `standalone 档：${caps ? (caps.standalone || []).length : '—'} 项 · plugin-only 档：${caps ? (caps.pluginOnly || []).length : '—'} 项`,
    ].join('\n')
    return out(r, stale.length ? 0 : 0)
  },

  async stages() {
    const { NOVEL_STAGES, STAGE_NEXT } = await core()
    const r = {
      ok: true,
      count: NOVEL_STAGES.length,
      stages: NOVEL_STAGES.map((s) => ({ id: s.id, name: s.name, order: s.order, artifact: s.artifact, gate: s.gate || [], next: STAGE_NEXT[s.id] || '' })),
    }
    r.text = NOVEL_STAGES.map((s) => `${String(s.order).padStart(4)}  ${s.name}（${s.id}）→ ${s.artifact}`).join('\n')
    return out(r)
  },

  async gates() {
    const { buildShumengGateSet, auditFalsifiable } = await core()
    const set = buildShumengGateSet()
    const audit = auditFalsifiable(set.gates)
    const r = {
      ok: audit.ok,
      count: set.gates.length,
      falsifiable: audit.ok,
      problems: audit.problems,
      gates: set.gates.map((g) => ({ id: g.id, stage: g.stage, level: g.level, title: g.title })),
    }
    r.text = `共 ${set.gates.length} 条门；负控自证：${audit.ok ? '全部能红' : '有 ' + audit.problems.length + ' 条没红'}\n` + set.gates.map((g) => `[${g.level}] ${g.id}  ${g.title}`).join('\n')
    return out(r, audit.ok ? 0 : 1)
  },

  async check() {
    const root = opts.root || opts.book || process.cwd()
    const { book, ad, base } = await loadBook(root)
    if (!book.form && !book.outline && !book.chapters.length) {
      return out({ ok: false, error: `这个目录不像一本书（缺 form.json / outline.json / chapters/）：${base}`, book: base }, 2)
    }
    const { runShumengGates } = await core()
    const hostGateIds = (() => {
      try {
        return JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'host-gates.json'), 'utf8')).hostGateIds || []
      } catch {
        return []
      }
    })()
    const res = runShumengGates({
      book,
      stat: (rel) => ad.stat('', rel),
      statOf: (rel) => ad.stat('', rel),
      dataFiles: loadData(),
      hostGateIds,
      today: today(),
    })
    const r = { ok: res.ok, book: path.basename(base), summary: res.summary, items: res.items, missing: book.missing }
    r.text = [
      `书：${r.book}  字数：${book.words}  章数：${book.chapters.length}`,
      `门：pass ${res.summary.pass} / fail ${res.summary.fail} / warn ${res.summary.warn} / skipped ${res.summary.skipped}`,
      book.missing.length ? `缺：${book.missing.join('、')}` : '产物齐',
      ...res.items.filter((i) => i.state !== 'pass').map((i) => `  [${i.state}] ${i.id}：${i.reason}`),
    ].join('\n')
    return out(r, res.ok ? 0 : 1)
  },

  async hitrate() {
    const { scoreHitrate, checkMomentum } = await core()
    let card = null
    let book = null
    if (opts.file) {
      const p = path.resolve(opts.file)
      if (!fs.existsSync(p)) die(`文件不存在：${p}`)
      card = JSON.parse(fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, ''))
    } else {
      const r = await loadBook(opts.root || process.cwd())
      book = r.book
      card = book.hitrate
    }
    if (!card) {
      const r = {
        ok: false,
        blocked: true,
        reason: '缺 hitrate.json：立项卡还没做',
        how: '按 data/hitrate.json 的 dims 填一张卡（每维 0–10 + 一句扣分理由），再跑 hitrate --file <卡> --write',
        dims: (await core()).loadHitrateModel().dims.map((d) => `${d.id} ${d.name}（权重 ${d.weight}，${d.check}）`),
      }
      r.text = `${r.reason}\n${r.how}`
      return out(r, 1)
    }
    const res = scoreHitrate(card)
    const mom = book && book.outline ? checkMomentum(book.outline) : null
    const r = { ...res, momentum: mom }
    r.text = [
      `总分 ${res.total} / 100  状态 ${res.status}`,
      res.statusText,
      res.caps && res.caps.applied ? `封顶：${res.caps.applied}` : '',
      res.pendingHuman && res.pendingHuman.length ? `待人工：${res.pendingHuman.join(', ')}` : '',
      ...(res.weakest || []).map((w) => `最弱：${w.id} ${w.name}（${w.score}）→ ${w.action}`),
      mom ? `势能：${mom.items.map((i) => i.id + '=' + i.state).join(' ')}` : '',
    ].filter(Boolean).join('\n')
    return out(r, res.status === 'go' || res.status === 'fix' ? 0 : 1)
  },

  async opening() {
    const { scoreOpening, briefOpening, renderBrief } = await core()
    const { book, base } = await loadBook(opts.root || opts.book || process.cwd())
    const r = scoreOpening({ chapters: book.chapters, title: (book.form && book.form.names && book.form.names[0]) || '' })
    const res = { book: path.basename(base), ...r }
    if (r.blocked) {
      res.text = r.reason
      return out(res, 1)
    }
    /* --brief：把 8 个分项折成对外 5 维小卡（不新造分，缺失维记 null） */
    if (opts.brief === 'true') {
      const b = briefOpening(r)
      res.brief = b
      res.text = renderBrief(b)
      return out(res, b.partial ? 1 : r.score >= 70 ? 0 : 1)
    }
    return out(res, r.score >= 70 ? 0 : 1)
  },

  /* 爽点导演板：写正文之前先排四幕，再挑断章钩子（书梦不生成文句） */
  async board() {
    const { buildBeatBoard, renderBeatBoard } = await core()
    const { base } = await loadBook(opts.root || opts.book || process.cwd())
    let ol = null
    try {
      ol = JSON.parse(fs.readFileSync(path.join(base, 'outline.json'), 'utf8').replace(/^\uFEFF/, ''))
    } catch {
      ol = null
    }
    const chs = ol && Array.isArray(ol.chapters) ? ol.chapters : []
    const no = Number(opts.chapter || opts.no || 1)
    const entry = chs.find((c) => Number(c.no) === no) || {}
    const form4 = (() => {
      try {
        return JSON.parse(fs.readFileSync(path.join(base, 'form.json'), 'utf8').replace(/^\uFEFF/, ''))
      } catch {
        return {}
      }
    })()
    const wordTarget = Number(opts.words || entry.wordTarget || form4.chapterChars || 0)
    const board = buildBeatBoard({
      chapter: no,
      title: entry.title || '',
      summary: [entry.title, entry.summary, ...(Array.isArray(entry.beats) ? entry.beats : [])].filter(Boolean).join(' '),
      hookKind: entry.hookKind || entry.hook || '',
      wordTarget,
      form: opts.form === 'transition' ? 'transition' : 'full',
    })
    const res = { book: path.basename(base), ...board }
    res.text = renderBeatBoard(board)
    /* 结构四条不过就 exit 1：这不是建议，是排不出来 */
    return out(res, board.check.pass ? 0 : 1)
  },

  /* 0.4.1：进度看板（长期跟进）。默认只打印 JSON；--text 人读；--write 才落 PROGRESS.md */
  async progress() {
    const { buildProgressBoard, renderProgressMarkdown } = await core()
    const dir = path.resolve(opts.root || opts.book || process.cwd())
    const board = buildProgressBoard({
      dir,
      lookahead: Number(opts.lookahead || 2) || 2,
      absentSpan: Number(opts['absent-span'] || 5) || 5,
    })
    const res = { book: path.basename(dir), ...board }
    if (opts.write === 'true') {
      const file = path.join(dir, 'PROGRESS.md')
      fs.writeFileSync(file, renderProgressMarkdown(board), 'utf8')
      res.written = 'PROGRESS.md'
    }
    res.text = renderProgressMarkdown(board)
    return out(res, board.status === 'ok' ? 0 : 1)
  },

  /* 0.4.2：族谱与跨代校验（只读；--write 才写 lineage.json） */
  async lineage() {
    const { buildLineage, renderLineageMarkdown, renderLineageMermaid } = await core()
    const dir = path.resolve(opts.root || opts.book || process.cwd())
    const board = buildLineage({ dir, minParentGap: Number(opts['min-gap'] || 12) || 12 })
    const res = {
      book: path.basename(dir),
      ...board,
      mermaid: renderLineageMermaid(board),
      text: renderLineageMarkdown(board),
    }
    if (opts.write === 'true' && board.status !== 'skipped') {
      fs.writeFileSync(path.join(dir, 'lineage.json'), JSON.stringify(board, null, 2), 'utf8')
      res.written = 'lineage.json'
    }
    return out(res, board.status === 'skipped' ? 1 : board.status === 'fail' ? 1 : 0)
  },

  async diagnose() {
    const { diagnose } = await core()
    let metrics = null
    let book = null
    if (opts.file) {
      const p = path.resolve(opts.file)
      if (!fs.existsSync(p)) die(`文件不存在：${p}`)
      metrics = JSON.parse(fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, ''))
    } else {
      const r = await loadBook(opts.root || process.cwd())
      book = r.book
      metrics = book.metrics
    }
    const words = Number(opts.words || (book && book.words) || 0)
    const res = diagnose({ metrics: metrics || {}, words })
    const outObj = { book: book ? path.basename(opts.root || process.cwd()) : null, ...res }
    outObj.text = res.zeroData
      ? ['没有后台数据：不猜病灶', ...res.advice.map((a, i) => `${i + 1}. ${a}`)].join('\n')
      : [
          `阶段：${res.stage.id} ${res.stage.name}（${res.stage.words} 字）`,
          ...res.rows.map((r) => `${r.name}：${r.value} → ${r.tier || '不判档'}`),
          res.warnings.length ? `⚠ ${res.warnings.join('；')}` : '',
          res.roots.length ? `根因：${res.roots.map((r) => r.cause).join('；')}` : '没有落到「警惕/差」的指标',
          `切书：${res.kill.decidable ? (res.kill.should ? '可考虑' : '不建议') : '判不了'}（${res.kill.reason}）`,
        ].filter(Boolean).join('\n')
    /* 只出建议，不判红：永远 exit 0（除非 blocked） */
    return out(outObj, 0)
  },

  async tracks() {
    const { listTracks, pickTrack, renderTrack, distribution, freshness, STATE_LABEL } = await core()
    const channel = String(opts.channel || '')
    const state = String(opts.state || '')
    const pick = opts.pick === 'true' ? pickTrack({ channel: channel || 'm', state, minNewbie: Number(opts.minNewbie || 3) }) : null
    const list = listTracks({ channel, state })
    const f = freshness()
    const r = {
      ok: true,
      freshness: f,
      distribution: distribution(),
      count: list.length,
      tracks: list.map((c) => ({ id: c.id, name: c.name, channel: c.channel, state: c.state, stateLabel: STATE_LABEL[c.state] || c.state, newbie: c.newbie })),
      pick,
    }
    r.text = [
      `赛道 ${list.length} 张（${f.label}）`,
      ...list.map((c) => `[${STATE_LABEL[c.state] || c.state}] ${c.name}（${c.channel === 'm' ? '男频' : '女频'}·新人${c.newbie}）`),
      pick ? `\n推荐：\n${renderTrack(pick)}` : '',
    ].filter(Boolean).join('\n')
    return out(r)
  },

  /* 风格法则包：--action list|show|check（只读资产；自定义走书目录 styles.local.json，不导入任意 md） */
  async styles() {
    const { loadStylePacks, checkStylePacks, loadProfileIds, pickPacks, REQUIRED_PACKS } = await core()
    const dir = path.join(path.dirname(path.dirname(fileURLToPath(import.meta.url))), 'styles')
    const packs = loadStylePacks(dir)
    const action = String(opts.action || 'list')
    const repoRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
    /* 文风档案表真源在插件仓；跨仓路径按相对推导演算，不写死盘符（随包代码零本机路径是硬门） */
    const profileFile =
      opts.profiles ||
      process.env.SHUMENG_STYLE_PROFILES ||
      path.resolve(repoRoot, '..', 'aigc-plugin', 'lib', 'style-profiles.json')
    const ids = loadProfileIds(profileFile)

    if (action === 'check') {
      const r = checkStylePacks(packs, { profileIds: ids || [] })
      const res = { ok: r.pass, action, count: r.count, profileSource: ids ? profileFile : null, ...r }
      res.text =
        (r.pass ? '✓ ' : '✗ ') +
        r.evidence +
        (ids ? '' : '（文风档案表不可读 → profileRef 死链未校验，显形 skipped，不算通过）')
      return out(res, r.pass ? 0 : 1)
    }
    if (action === 'show') {
      const id = String(opts.id || '')
      const one = packs.find((x) => x.id === id)
      if (!one) return out({ ok: false, action, reason: `没有这个包：${id}（可选 ${packs.map((x) => x.id).join('/')}）` }, 1)
      return out({ ok: true, action, pack: one })
    }
    const platform = String(opts.platform || '*')
    const picked = pickPacks(packs, { platform })
    const res = { ok: true, action, count: packs.length, platform, picked: picked.map((p) => p.id), required: REQUIRED_PACKS }
    res.text = [
      `风格法则包 ${packs.length} 个：`,
      ...packs.map((p) => `- ${p.id}  ${p.name}（${p.profileRef}｜${(p.appliesTo.platforms || []).join('/')}）`),
    ].join('\n')
    if (platform !== '*') res.text += `\n\n平台「${platform}」命中：${picked.map((p) => p.id).join('/') || '（无）'}`
    return out(res)
  },

  async db() {
    const { createFsAdapter } = await fsAdapter()
    const { rebuildIndex, readIndex, queryIndex, indexStats, isStale, sqlQuery } = await core()
    const action = String(opts.action || 'stats')
    const root = path.resolve(opts.root || process.cwd())
    if (!fs.existsSync(root)) die(`目录不存在：${root}`)
    const ad = createFsAdapter(root)

    if (action === 'rebuild') {
      const res = await rebuildIndex(ad, { root })
      const r = { ok: true, action, backend: res.backend, json: res.json, sqlite: res.sqlite, counts: res.counts }
      r.text = `已重建：${res.counts.books} 本 / ${res.counts.chapters} 章（后端 ${res.backend}）`
      return out(r)
    }
    const index = readIndex(root)
    if (!index) return out({ ok: false, blocked: true, action, reason: '还没有索引：先跑 db --action rebuild' }, 1)

    if (action === 'stats') {
      const st = indexStats(index)
      const stale = isStale(index, ad)
      const r = { ok: true, action, ...st, stale }
      r.text = [
        `索引 asOf ${st.asOf}（${st.books} 本 / ${st.chapters} 章 / ${st.words} 字）`,
        `钩子分布：${Object.entries(st.hookDistribution).map(([k, v]) => `${k}×${v}`).join(' ') || '无'}`,
        `伏笔：${st.foreshadow.paid}/${st.foreshadow.total} 已回收`,
        st.booksWithoutHitrate.length ? `缺立项卡：${st.booksWithoutHitrate.join('、')}` : '全书都有立项卡',
        stale.stale ? `⚠ 索引过期：${stale.reason}` : '索引新鲜',
      ].join('\n')
      return out(r)
    }
    if (action === 'query') {
      if (opts.sql) {
        const q = await sqlQuery(root, String(opts.sql))
        return out({ ok: q.ok, action, mode: 'sql', ...q }, q.ok ? 0 : 1)
      }
      const table = String(opts.table || 'books')
      let where = {}
      if (opts.where) {
        try { where = JSON.parse(String(opts.where)) } catch { die('--where 需要 JSON，如 \'{"book":"某书"}\'') }
      }
      const q = queryIndex(index, { table, where, limit: Number(opts.limit || 50) })
      const r = { ok: true, action, ...q }
      r.text = `${table}：命中 ${q.total} 行` + (q.rows || []).slice(0, 10).map((x) => '\n' + JSON.stringify(x)).join('')
      return out(r)
    }
    if (action === 'stale') {
      const st = isStale(index, ad)
      return out({ ok: true, action, ...st }, st.stale ? 1 : 0)
    }
    return out({ ok: false, reason: `未知 db action：${action}（rebuild / stats / query / stale）` }, 2)
  },

  async contracts() {
    const dir = path.join(ROOT, 'contracts')
    const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.json')) : []
    const r = { ok: true, count: files.length, files }
    r.text = files.length ? files.join('\n') : '还没有契约（P3 生成）'
    return out(r)
  },

  async examples() {
    const dir = path.join(ROOT, 'examples')
    // 开源仓是 good/weak/long 目录；上架包是平铺样例文件。两种形态都要列得出。
    const entries = fs.existsSync(dir)
      ? fs.readdirSync(dir, { withFileTypes: true })
        .filter((e) => e.isDirectory() || /\.(md|json)$/i.test(e.name))
        .map((e) => e.name)
      : []
    const r = { ok: true, examples: entries.map((n) => ({ name: n, dir: path.join(dir, n) })) }
    r.text = entries.join('\n')
    return out(r)
  },

  async knowledge() {
    const dir = path.join(ROOT, 'knowledge')
    const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.md') && f !== 'README.md') : []
    const q = String(opts.q || '').trim()
    let hits = files.map((f) => ({ file: f, title: f.replace(/\.md$/, '') }))
    if (q) hits = hits.filter((h) => h.title.includes(q))
    const r = { ok: true, total: files.length, q, hits: hits.slice(0, 3), note: '单轮最多读 3 篇，命中即停' }
    r.text = hits.slice(0, 3).map((h) => h.title).join('\n') || '没有命中'
    return out(r)
  },

  /* 2026-11-27：分层痕迹定位（读最后一章，或 --text <文件>） */
  async trace() {
    const C = await core()
    const { book, base } = await loadBook(opts.root || process.cwd())
    const chapters = book.chapters || []
    const last = chapters.length ? chapters[chapters.length - 1] : null
    const text = opts.file && fs.existsSync(opts.file) ? fs.readFileSync(opts.file, "utf8") : (last && last.text) || ""
    const r = C.traceLayers(text)
    return { ok: true, book: base, chapter: last ? last.no : null, ...r, top: r.applicable ? C.topFixes(r) : [] }
  },

  /* 2026-11-29：技能体检量表（分目录体积 / SKILL.md 行数 / 负向密度 / 案例占比 / 可发布面） */
  async measure() {
    const C = await core()
    const root = path.resolve(opts.root || ROOT)
    const r = C.measureSkill(root)
    /* 分发器不打印返回值（各命令自己写 stdout）；这里按稳定键序输出，便于两次跑 diff */
    process.stdout.write(C.stableStringify(r) + '\n')
    return r
  },

  /* 2026-11-27：红蓝对抗审稿（读 <书>/review.json：{red:[],blue:[]}） */
  async review() {
    const C = await core()
    const base = opts.root || process.cwd()
    const file = opts.file || path.join(base, 'review.json')
    if (!fs.existsSync(file)) {
      process.stdout.write(
        JSON.stringify({
          ok: true,
          applicable: false,
          reason: `没有 ${path.basename(file)}：先写红队/蓝队条目（{red:[{id,kind,claim,evidence}],blue:[{id,rebuttal,evidence}]}）`,
        }) + '\n',
      )
      return null
    }
    const r = C.runReview(JSON.parse(fs.readFileSync(file, 'utf8')))
    process.stdout.write(JSON.stringify({ ok: true, ...r, summary: C.reviewSummary(r) }) + '\n')
    return r
  },

  /* 2026-11-29：文体门（行数 / description / 负向密度 / 案例占比 / 常识复读） */
  async lint() {
    const C = await core()
    const root = path.resolve(opts.root || ROOT)
    const r = C.lintSkill(root)
    process.stdout.write(JSON.stringify(r, null, 2) + '\n')
    /* C 级阻断：退出码 1，便于 CI 直接卡 */
    if (r.grade === 'C') process.exitCode = 1
    return r
  },

  /* ── 小说线 v2：九步流水线 / 上下文路由 / 前置拆解 / 审查契约 ── */

  /** 九步流水线：列阶段声明、字数预算表，或对一本书跑 p9 判据。 */
  async pipeline() {
    const C = await core()
    const action = opts.action || 'stages'
    if (action === 'budget') {
      const total = Number(opts.total) || 0
      const r = C.budgetBoard({ total, chapterChars: Number(opts['chapter-chars']) || 0 })
      return out({ ok: true, ...r, text: [
        `字数预算（全书 ${total} 字）：`,
        ...Object.values(r.docs).map((d) => `· ${d.kind}：目标 ${d.target} 字（${d.formula}；下限 ${d.floor}，接受 ${d.ratio[0]}–${d.ratio[1]}）`),
      ].join('\n') })
    }
    if (action === 'workflow') {
      const r = C.pickWorkflow({
        total: Number(opts.total) || 0,
        volumes: Number(opts.volumes) || 0,
        chapters: Number(opts.chapters) || 0,
      })
      return out({ ok: true, ...r, text: `工作流：${r.name || r.id} — ${r.why}\n阶段：${r.stages.join(' → ')}\n跳过：${r.skip.join('、') || '无'}` })
    }
    if (action === 'check') {
      const root = path.resolve(opts.root || process.cwd())
      const r = C.checkPipelineBook(root)
      const text = C.renderPipeline(r)
      process.stdout.write(text + '\n')
      if (!r.ok) process.exitCode = 1
      return { ...r, text }
    }
    const stages = C.STAGES9.map((s) => ({
      no: s.no, id: s.id, name: s.name, artifact: s.artifact,
      inject: s.inject, forbid: s.forbid, budget: s.budget, optional: s.optional,
    }))
    return out({
      ok: true,
      fiveBase: C.FIVE_BASE,
      ratios: C.BUDGET_RATIO,
      floors: C.BUDGET_FLOOR,
      stages,
      text: [
        `九步流水线（五步走基底：${C.FIVE_BASE.join(' → ')}）`,
        ...stages.map((s) => `${String(s.no).padStart(2)} ${s.id.padEnd(12)} ${s.name.padEnd(12)} 注入：${s.inject.join(',')}${s.forbid.length ? ' ｜禁：' + s.forbid.join(',') : ''}`),
      ].join('\n'),
    })
  },

  /** 上下文路由器：按任务装配最小注入包。 */
  async pack() {
    const C = await core()
    const root = path.resolve(opts.root || process.cwd())
    /* v3：`pack --slot <id>` 按需自取——给目录之外的另一半：真把内容递过去 */
    /* v3（0.6.1）：`pack --event <id>` —— 按事件取历史（StoryWriter 的「按当前事件压缩历史」，
     * 我们落成确定性引用：因事件在第几章、果事件要埋到第几章，不生成摘要、不调模型）。 */
    if (opts.event) {
      const C0 = await core()
      const ol = (() => { try { return JSON.parse(fs.readFileSync(path.join(root, 'outline.json'), 'utf8').replace(/^\uFEFF/, '')) } catch { return null } })()
      const events = (ol && Array.isArray(ol.events)) ? ol.events : []
      const ctx = C0.contextForEvent(events, String(opts.event))
      console.log(JSON.stringify(ctx, null, 2))
      return
    }

    if (opts.slot) {
      const slot = String(opts.slot)
      const no = Number(opts.no) || 0
      const REL = { foreshadow: 'clues_foreshadow.json', worldbook: 'worldbook.json', outline: 'outline.json', detail: 'detail.json', synopsis: 'synopsis.json', form: 'form.json' }
      let file
      if (slot === 'prevChapter') {
        if (!no || no < 2) { console.log(JSON.stringify({ ok: false, slot, found: false, reason: '第 1 章没有上一章（没有第 0 章）' })); return }
        file = path.join(root, 'chapters', `ch${String(no - 1).padStart(3, '0')}.md`)
      } else if (REL[slot]) {
        file = path.join(root, REL[slot])
      } else {
        console.log(JSON.stringify({ ok: false, slot, found: false, reason: `可自取：${Object.keys(REL).join('/')}/prevChapter` }))
        return
      }
      const found = fs.existsSync(file)
      const body = found ? fs.readFileSync(file, 'utf8') : ''
      console.log(JSON.stringify({ ok: found, slot, path: file, chars: body.length, text: body.slice(0, Number(opts.max) || 4000) }, null, 2))
      return
    }
    const r = C.buildPack(root, {
      task: opts.task || 'write-chapter',
      no: Number(opts.no) || 0,
      maxChars: Number(opts.max) || 0,
      volumeNo: Number(opts.volume) || 0,
    })
    const text = C.renderPack(r)
    process.stdout.write(text + '\n')
    return { ...r, text }
  },

  /** v3：进度状态（写正文时唯一常驻的记忆：我做到哪了）。 */
  async state() {
    const C = await core()
    const root = path.resolve(opts.root || process.cwd())
    const action = opts.action || 'get'
    if (action === 'get') {
      const st = C.readState(root)
      console.log(JSON.stringify({ ok: Boolean(st), state: st, line: C.renderStateLine(st), file: C.STATE_FILE }, null, 2))
      return
    }
    if (action !== 'set') die('state 的 --action 只支持 get / set')
    const patch = {}
    if (opts.stage) patch.stage = String(opts.stage)
    if (opts.volume) patch.volumeNo = Number(opts.volume)
    if (opts.chapter) patch.chapterNo = Number(opts.chapter)
    if (opts['last-done']) patch.lastDone = String(opts['last-done'])
    if (opts.rework) patch.reworkCount = Number(opts.rework)
    if (opts['reader-round']) patch.readerRound = Number(opts['reader-round'])
    if (!Object.keys(patch).length) die('state set 至少要给一个字段：--stage/--volume/--chapter/--last-done/--rework/--reader-round')
    const st = C.writeState(root, patch)
    console.log(JSON.stringify({ ok: true, state: st, line: C.renderStateLine(st) }, null, 2))
  },

  /** v3：审查循环执行器（派谁 / 解析回执 / 打回必从卷审重跑）。与上面 review（红蓝对抗稿审）不是一回事。 */
  async reviewloop() {
    const C = await core()
    const root = path.resolve(opts.root || process.cwd())
    const action = opts.action || 'next'
    const st = C.readState(root) || {}
    if (action === 'next') {
      const a = C.nextReviewAction({ state: st })
      console.log(C.renderDispatch(a))
      return { ...a }
    }
    if (action !== 'apply') die('review 的 --action 只支持 next / apply')
    const kind = String(opts.kind || 'volume')
    const body = opts.file ? fs.readFileSync(path.resolve(opts.file), 'utf8') : String(opts.text || '')
    const rc = C.parseReviewReply(kind, body)
    if (!rc.ok) {
      console.log(JSON.stringify({ ok: false, status: rc.status, reason: rc.reason, verdict: rc.verdict || null }, null, 2))
      return
    }
    const r = C.applyReviewResult(st, kind, rc)
    const next = C.writeState(root, r.state)
    console.log(JSON.stringify({ ok: true, kind, verdict: rc.verdict, p0: rc.p0, p1: rc.p1, mustRestartFrom: r.mustRestartFrom, blocked: r.blocked || null, state: next }, null, 2))
  },

  /** 标签索引：场景 / 人物 / 线索 → 章号，供按需调取。 */
  /** v3（0.6.1）：事件级大纲体检 —— 引用存在？成环？事件落章了没？ */
  async events() {
    const C = await core()
    const root = path.resolve(opts.root || process.cwd())
    const ol = (() => { try { return JSON.parse(fs.readFileSync(path.join(root, 'outline.json'), 'utf8').replace(/^\uFEFF/, '')) } catch { return null } })()
    let plans = []
    try {
      const dir = path.join(root, 'chapterplans')
      plans = fs.readdirSync(dir).filter((f) => /\.json$/i.test(f)).map((f) => {
        try { return JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8').replace(/^\uFEFF/, '')) } catch { return null }
      }).filter(Boolean)
    } catch { plans = [] }
    const g = C.buildEventGraph({ outline: ol || {}, chapterplans: plans })
    console.log(C.renderEventGraph(g))
    if (opts.json) console.log(JSON.stringify(g, null, 2))
    return g
  },

  async tags() {
    const C = await core()
    const root = path.resolve(opts.root || process.cwd())
    const r = C.buildTagIndex(root)
    return out({ ...r, text: [
      `标签索引：${r.chapters} 章`,
      ...Object.entries(r.count).map(([k, n]) => `· ${k}：${n} 个键`),
    ].join('\n') })
  },

  /** 前置拆解：从用户原话抽九项，算覆盖率，渲染项目计划书。 */
  async plan() {
    const C = await core()
    const briefFile = opts.brief && opts.brief !== 'true' ? path.resolve(opts.brief) : null
    const brief = briefFile ? fs.readFileSync(briefFile, 'utf8') : String(opts.idea || '')
    const extracted = C.extractPlan(brief)
    const answers = opts.answers ? JSON.parse(fs.readFileSync(path.resolve(opts.answers), 'utf8')) : {}
    const plan = Object.keys(answers).length ? C.mergePlan(extracted, answers) : extracted
    const gate = C.checkPlanGate(plan)
    const text = C.renderProjectPlan(plan, brief)
    if (opts.write) {
      const dest = path.resolve(opts.write)
      fs.mkdirSync(path.dirname(dest), { recursive: true })
      fs.writeFileSync(dest, text)
    }
    process.stdout.write(text + '\n')
    return { ok: true, ...plan, gate, written: opts.write || null, text }
  },

  /** 审查契约：生成四类子 agent 的派发提示词骨架。 */
  async 'review-contract'() {
    const C = await core()
    const kind = opts.kind || 'volume-review'
    const r = C.renderReviewPrompt(kind, { book: opts.book || '<书>', volume: Number(opts.volume) || 0 })
    return out({ ...r, text: r.prompt })
  },

  /** 编排：生成半自动/全自动执行清单，或算下一步动作。 */
  async runbook() {
    const C = await core()
    const scale = {
      total: Number(opts.total) || 0,
      volumes: Number(opts.volumes) || 0,
      chapters: Number(opts.chapters) || 0,
      mode: opts.mode || 'half',
    }
    const run = C.buildRunbook(scale)
    const text = C.renderRunbook(run)
    return out({
      ok: true, ...run,
      dispatch: run.steps.filter((s) => s.phase === 'review').map((s) => ({ step: s.step, id: s.id, ...C.dispatchHint(s.id) })),
      text,
    })
  },

  async version() {
    const C = await core()
    return out({ ok: true, name: PKG.name, version: PKG.version, coreVersion: C.CORE_VERSION })
  },

  async help() {
    const lines = [
      `书梦 ${PKG.version} — 中文小说全流程引擎`,
      '',
      '用法：node bin/shumeng.mjs <命令> [--root <书或书库目录>] [--text]',
      '',
      '  doctor      自检：版本 / 数据新鲜度 / 能力分级 / 适配器',
      '  stages      阶段机（十步）与每步产物',
      '  hitrate     立项命中率（15 维 + 否决/天花板 + 势能）',
      '  opening     开篇验收（四窗口 + 100 分卡 + 12 类低留存；--brief 出对外五维小卡）',
      '  board       爽点导演板（四幕 + 六块章型积木 + 断章钩子三选一；--form transition 排过渡章）',
      '  styles      风格法则包（--action list/show/check；--platform 番茄 看命中哪几包）',
    '  progress    进度看板（章进度/纯字数/逾期伏笔/缺席角色/下一步；--write 落 PROGRESS.md）',
    '  lineage     族谱（亲属边→世代分层；查同人多父/代际环/父龄不足/同代年龄差）',
      '  diagnose    数据诊断（11 指标 / 根因树 / 修复七步，只出建议）',
      '  tracks      赛道雷达（男 14 / 女 9，热度三态）',
      '  measure     技能体检量表（体积 / 行数 / 负向密度 / 可发布面，确定性 JSON）',
      '  lint        文体门（A/B/C；C 级 exit 1）',
      '  trace       AI 痕迹分层定位（词/句/段/章 + 改法）',
      '  review      红蓝对抗审稿（只认有证据的条目；未收敛交人判）',
      '  db          派生索引库（rebuild / stats / query / stale）',
      '  gates       列出内置判据，并自证「每条都能红」',
      '  check       对一本书跑全部门，输出四态',
      '  contracts   列出 JSON Schema 契约',
      '  examples    列出随包样例',
      '  knowledge   知识层检索（单轮 ≤3 篇）',
      '  ── 小说线 v2（九步引擎）──',
      '  pipeline    九步流水线（--action stages|budget|workflow|check）',
      '  pack        上下文路由器：按任务装配最小注入包（--task --no --root）',
      '  pack --slot <id>  按需自取（foreshadow/worldbook/outline/detail/synopsis/form/prevChapter）',
      '  state       进度状态 get/set（唯一常驻记忆：我做到哪了）',
      '  reviewloop  审查循环执行器 --action next|apply（打回必从卷审重跑；硬闸会点名）',
      '  events      事件级大纲体检（引用存在/因果成环/是否落章）；--json 出完整数据',
      '  pack --event <E01>  按事件取历史（因事件第几章 / 果事件埋到第几章）',
      '  tags        标签索引：场景/人物/线索 → 章号',
      '  plan        前置拆解：九项覆盖率≥95% 才放行（--brief 文件 --answers 文件 --write 输出）',
      '  review-contract  子agent审查契约（--kind volume-review|full-review|reader|regression）',
      '  runbook     编排清单（--mode half|full --total --volumes；列出逐步暂停点与派发指令）',
      '  version     版本',
      '',
      '退出码：0 通过 / 1 有红 / 2 用法或环境错误',
    ]
    process.stdout.write(lines.join('\n') + '\n')
    return { ok: true }
  },
}

const fn = COMMANDS[cmd]
if (!fn) die(`未知命令：${cmd}（node bin/shumeng.mjs help 看用法）`)
try {
  await fn()
} catch (e) {
  die(`执行失败：${e && e.stack ? e.stack : e}`)
}
