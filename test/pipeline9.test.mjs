/**
 * 小说线 v2 测试：九步流水线 / 上下文路由器 / 前置拆解 / 审查契约 / 编排层
 * 负控要求：
 *   - 字数下限（500/1000/3000）不许被容忍带压穿
 *   - 短篇跳过卷纲；超长篇走全九步
 *   - 第 1 章不注入第 0 章；换卷不叠加旧卷纲；读者不注入任何设定
 *   - 覆盖率 <0.95 不放行；审查打回回到原审查类型重来
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {
  FIVE_BASE, BUDGET_RATIO, BUDGET_FLOOR, STAGES9, NINE, TAG_FIELDS,
  stageById, stageOrder, pickWorkflow, countText, budgetFor, budgetBoard,
  checkPipelineBook, renderPipeline, SHORT_STORY_LIMIT,
} from '../core/pipeline9.mjs'
import { buildPack, renderPack, buildTagIndex, PACK_BUDGET, SLOT_RULES } from '../core/context-router.mjs'
import {
  PLAN_ITEMS, PLAN_COVERAGE, extractPlan, mergePlan, checkPlanGate, renderProjectPlan,
} from '../core/planning.mjs'
import {
  REVIEW_KINDS, buildReviewContract, renderReviewPrompt, reviewLoopState,
} from '../core/review-contract.mjs'
import { buildRunbook, nextAction, dispatchHint, renderRunbook } from '../core/orchestration.mjs'

const tmp = (prefix) => fs.mkdtempSync(path.join(os.tmpdir(), prefix))
const put = (dir, rel, obj) => {
  const p = path.join(dir, rel)
  fs.mkdirSync(path.dirname(p), { recursive: true })
  fs.writeFileSync(p, typeof obj === 'string' ? obj : JSON.stringify(obj, null, 2))
  return p
}
const rep = (s, n) => String(s).repeat(n)

/* ───────────────── 1. 九步流水线 ───────────────── */

test('九步 = 五步走 + 大纲/细纲/卷纲/章纲，顺序严格', () => {
  assert.deepEqual(FIVE_BASE, ['worldbook', 'characters', 'relations', 'clues', 'synopsis'])
  assert.equal(NINE.length, 9)
  assert.deepEqual(NINE.map((s) => s.id), [
    'worldbook', 'characters', 'relations', 'clues', 'synopsis', 'outline', 'detail', 'volume', 'chapterplan',
  ])
  assert.equal(STAGES9.length, 12, '前置 plan + 九步 + 正文/交付')
  for (let i = 1; i < STAGES9.length; i++) {
    assert.ok(STAGES9[i].no > STAGES9[i - 1].no, '阶段序号必须严格递增')
  }
})

test('注入面严格按依赖链：大纲只看五步走，卷纲不看大纲，章纲不看大纲/细纲', () => {
  const outline = stageById('outline')
  assert.ok(outline.inject.includes('synopsis') && outline.inject.includes('worldbook'))
  assert.equal(outline.inject.includes('volume'), false)
  const volume = stageById('volume')
  assert.ok(volume.inject.includes('detail'))
  assert.ok(volume.forbid.includes('outline'), '卷纲明确禁注入大纲')
  const cp = stageById('chapterplan')
  assert.ok(cp.inject.includes('volume'))
  assert.ok(cp.forbid.includes('detail') && cp.forbid.includes('volume.others'), '章纲禁细纲与其他卷')
  const chapter = stageById('chapter')
  assert.ok(chapter.inject.includes('prev.tail') && chapter.inject.includes('chapterplan.self'))
  assert.ok(chapter.forbid.includes('worldbook.full'), '正文不全量注入世界书')
})

test('stageById/stageOrder 未知返回 null/-1', () => {
  assert.equal(stageById('nope'), null)
  assert.equal(stageOrder('nope'), -1)
  assert.equal(stageOrder('chapterplan'), 9)
})

test('字数比例口径正确：1/100、1/50、1/25、1/10、1/5', () => {
  assert.deepEqual(BUDGET_RATIO, { synopsis: 100, outline: 50, detail: 25, volume: 10, chapterplan: 5 })
  const total = 1000000
  assert.equal(budgetFor('synopsis', { total }).target, 10000)
  assert.equal(budgetFor('outline', { total }).target, 20000)
  assert.equal(budgetFor('detail', { total }).target, 40000)
  assert.equal(budgetFor('volume', { volumeChars: 200000 }).target, 20000)
  assert.equal(budgetFor('chapterplan', { chapterChars: 3000 }).target, 600)
})

test('负控①：字数下限是硬线，容忍带不得压穿 500/1000/3000', () => {
  assert.deepEqual(BUDGET_FLOOR, { synopsis: 500, outline: 1000, detail: 0, volume: 3000, chapterplan: 500 })
  for (const [kind, ctx] of [
    ['synopsis', { total: 3000 }],
    ['outline', { total: 5000 }],
    ['volume', { volumeChars: 20000 }],
    ['chapterplan', { chapterChars: 3000 }],
    ['chapterplan', { chapterChars: 2000 }],
  ]) {
    const b = budgetFor(kind, ctx)
    assert.ok(b.ratio[0] >= b.floor, `${kind} 容忍带下限 ${b.ratio[0]} 不得低于 floor ${b.floor}`)
    assert.equal(b.target >= b.floor, true)
  }
  assert.throws(() => budgetFor('unknown', {}), /未知预算类型/)
})

test('工作流路由：<8万不分卷=短篇跳过卷纲；>=200万或>=8卷=超长篇', () => {
  const short = pickWorkflow({ total: 50000, volumes: 0 })
  assert.equal(short.id, 'short')
  assert.ok(short.skip.includes('volume'))
  assert.deepEqual(short.substitute, { volume: 'detail' })
  assert.equal(short.stages.includes('volume'), false)
  assert.equal(short.review.includes('volume-review'), false)

  assert.equal(pickWorkflow({ total: 500000, volumes: 5 }).id, 'standard')
  assert.equal(pickWorkflow({ total: 3000000, volumes: 2 }).id, 'epic')
  assert.equal(pickWorkflow({ total: 100000, volumes: 8 }).id, 'epic')
  assert.equal(pickWorkflow({}).id, 'unknown')
  assert.equal(SHORT_STORY_LIMIT, 80000)
})

test('checkPipelineBook 正控：结构门全过；缺故事简介显形', () => {
  const dir = tmp('p9-')
  /* 规模用 form.json 声明 100 万字 / 5 卷，预算门由专门的用例覆盖；
   * 本用例只验「顺序/标签/卷简介区间」三个结构门，避免夹具文本长度与预算互相牵制。 */
  put(dir, 'form.json', { wordsTotal: 1000000, wordsPerChapter: 3000, volumes: 5 })
  put(dir, 'project_plan.md', '# plan')
  put(dir, 'worldbook.json', { modules: { economy: 'x' }, scenes: { '宗门': 'y' } })
  put(dir, 'characters/a.json', { name: '林砚' })
  put(dir, 'relation_graph.json', { edges: [] })
  put(dir, 'clues_foreshadow.json', { foreshadows: [] })
  put(dir, 'synopsis.json', { type: '玄幻', synopsis: rep('少年成长与复仇。', 20) })
  put(dir, 'outline.json', { summary: '全书分五卷。', acts: [] })
  put(dir, 'detail.json', { chapters: [{ no: 1, intensity: 8 }] })
  put(dir, 'volumes/v1.json', {
    id: 'vol1', no: 1, from: 1, to: 10,
    synopsis: rep('本卷讲林砚在外门立足并查到第一道线索。', 30),
    goal: '立足', conflict: '受阻', turn: '反转', climax: '决战',
    chars: 200000, scenes: ['宗门'], cast: ['林砚'], threads: ['x'],
  })
  put(dir, 'chapter_plans.json', { chapters: [{
    no: 1, summary: '林砚在宗门遭遇挑衅并反制。', goal: '立足', conflict: '挑衅', turn: '反制', hook: '悬念',
    words: 3000, scenes: ['宗门'], cast: ['林砚'], threads: ['x'],
  }] })
  put(dir, 'chapters/ch001.md', '正文。')
  const r = checkPipelineBook(dir)
  const structural = ['p9-order', 'p9-volume-synopsis-range', 'p9-tags']
  for (const id of structural) {
    assert.equal(r.gates.find((g) => g.id === id).state, 'pass', `${id} 应通过：${renderPipeline(r)}`)
  }
  assert.equal(r.gaps.includes('p9-order'), false)

  /* 负控：删掉故事简介 → 结构门红、预算门 skipped（缺件不冒充通过也不冒充判红） */
  fs.unlinkSync(path.join(dir, 'synopsis.json'))
  const bad = checkPipelineBook(dir)
  assert.equal(bad.ok, false)
  assert.equal(bad.gates.find((g) => g.id === 'p9-synopsis-budget').state, 'skipped')
  assert.equal(bad.gates.find((g) => g.id === 'p9-order').state, 'fail')
  assert.ok(bad.gates.find((g) => g.id === 'p9-order').missing.includes('synopsis'))
})

test('checkPipelineBook 预算门：文本长度达标才 pass（正/负控）', () => {
  const dir = tmp('p9b-')
  put(dir, 'form.json', { wordsTotal: 100000 })
  for (const f of ['project_plan.md', 'worldbook.json']) put(dir, f, f.endsWith('.md') ? '# p' : { scenes: {} })
  put(dir, 'characters/a.json', { name: '林砚' })
  put(dir, 'relation_graph.json', {})
  put(dir, 'clues_foreshadow.json', {})
  /* synopsis 目标 1000、接受 800–1500 */
  put(dir, 'synopsis.json', { synopsis: rep('故事梗概。', 200) })
  const ok = checkPipelineBook(dir)
  assert.equal(ok.gates.find((g) => g.id === 'p9-synopsis-budget').state, 'pass')
  /* 负控：写太短必红 */
  put(dir, 'synopsis.json', { synopsis: '太短。' })
  const bad = checkPipelineBook(dir)
  assert.equal(bad.gates.find((g) => g.id === 'p9-synopsis-budget').state, 'fail')
})

test('countText 去标题与注释，只数中英数', () => {
  assert.equal(countText('# 标题\n中文abc 123 <!-- 注释 -->'), 8)
  assert.equal(countText(''), 0)
})

/* ───────────────── 2. 上下文路由器 ───────────────── */

function fixtureBook() {
  const dir = tmp('router-')
  put(dir, 'synopsis.json', { type: '玄幻', audience: '男频', style: '冷硬', synopsis: rep('少年林砚推翻宗门契约。', 20) })
  put(dir, 'characters/林砚.json', { name: '林砚', roleType: '主角', goal: '查身世', drive: '不服', style: '寡言' })
  put(dir, 'characters/苏晚.json', { name: '苏晚', roleType: '女主', goal: '守宗门', drive: '责任', style: '温和' })
  put(dir, 'relation_graph.json', { edges: [{ from_id: '林砚', to_id: '苏晚', type: '互疑' }] })
  put(dir, 'worldbook.json', { modules: { economy: '灵石', history: '大战' }, scenes: { '宗门·外门': '青石阶' } })
  put(dir, 'detail.json', { chapters: [{ no: 5, intensity: 8 }] })
  put(dir, 'clues_foreshadow.json', { foreshadows: [{ id: 'jade-1', plantedAt: 1, plannedPayoffAt: 5 }] })
  put(dir, 'volumes/v1.json', { id: 'vol1', no: 1, from: 1, to: 10, synopsis: rep('林砚在外门立足。', 30), scenes: ['宗门·外门'], cast: ['林砚', '苏晚'], threads: ['jade-1'] })
  put(dir, 'chapter_plans.json', { chapters: Array.from({ length: 10 }, (_, i) => ({
    no: i + 1, title: `第${i + 1}章`, summary: '林砚推进主线。', goal: '推进', conflict: '阻碍', turn: '反转', hook: '悬念',
    words: 3000, scenes: ['宗门·外门'], cast: ['林砚', '苏晚'], threads: ['jade-1'],
  })) })
  for (let i = 1; i <= 4; i++) put(dir, `chapters/ch00${i}.md`, `第${i}章正文 ` + rep('林砚走在青石阶上，思考玉符。', 60))
  return dir
}

test('写第1章：无第0章 → 不注入 prev 章纲与 prevTail', () => {
  const p = buildPack(fixtureBook(), { task: 'write-chapter', no: 1 })
  const slots = p.inject.map((x) => x.slot)
  assert.ok(slots.includes('chapterplanSelf'))
  assert.equal(slots.includes('chapterplanPrev'), false)
  assert.equal(slots.includes('prevTail'), false)
  assert.equal(slots.includes('chapterplanNext'), true)
  assert.equal(p.missing.length, 0, JSON.stringify(p.missing))
})

test('写第5章：前后章纲 + 上一章末1000字 + 本卷简介，均按槽位注入', () => {
  const p = buildPack(fixtureBook(), { task: 'write-chapter', no: 5 })
  const slots = p.inject.map((x) => x.slot)
  for (const s of ['synopsis', 'volumeSynopsis', 'chapterplanSelf', 'chapterplanPrev', 'chapterplanNext', 'cast', 'relations', 'scenes', 'prevTail']) {
    assert.ok(slots.includes(s), `缺槽位 ${s}`)
  }
  const tail = p.inject.find((x) => x.slot === 'prevTail')
  assert.ok(tail.chars <= SLOT_RULES.prevTail.chars, '上一章末段不得超过 1000 字')
  assert.equal(p.volume, 'vol1')
})

test('换卷：只注入所属卷，不叠加其他卷卷纲', () => {
  const dir = fixtureBook()
  put(dir, 'volumes/v2.json', { id: 'vol2', no: 2, from: 11, to: 20, synopsis: rep('第二卷讲林砚进入内门。', 30), scenes: [], cast: [], threads: [] })
  const p1 = buildPack(dir, { task: 'write-chapter', no: 11 })
  assert.equal(p1.volume, 'vol2')
  assert.ok(p1.inject.find((x) => x.slot === 'volumeSynopsis').text.includes('内门'))
  assert.equal(p1.inject.find((x) => x.slot === 'volumeSynopsis').text.includes('外门'), false)
  assert.ok(p1.reset.some((r) => r.includes('换卷')))
})

test('负控②：读者模式只给正文，不给任何设定/大纲/技能', () => {
  const p = buildPack(fixtureBook(), { task: 'reader', no: 1 })
  assert.equal(p.mode, 'reader')
  assert.deepEqual(p.inject.map((x) => x.slot), ['manuscript'])
  assert.equal(p.pointers.length, 0)
  assert.ok(p.drop.some((d) => d.includes('设定')))
  assert.ok(renderPack(p).includes('林砚'))
})

test('负控③：缺章纲进 missing，不拿相邻章顶替', () => {
  const dir = fixtureBook()
  const raw = JSON.parse(fs.readFileSync(path.join(dir, 'chapter_plans.json'), 'utf8'))
  raw.chapters = raw.chapters.filter((c) => c.no !== 5)
  put(dir, 'chapter_plans.json', raw)
  const p = buildPack(dir, { task: 'write-chapter', no: 5 })
  assert.equal(p.inject.some((x) => x.slot === 'chapterplanSelf'), false)
  assert.ok(p.missing.some((m) => m.includes('第 5 章的章纲')))
})

test('缺件不编造：缺 synopsis 时进 missing', () => {
  const dir = fixtureBook()
  fs.unlinkSync(path.join(dir, 'synopsis.json'))
  const p = buildPack(dir, { task: 'write-chapter', no: 5 })
  assert.ok(p.missing.some((m) => m.includes('synopsis.json')))
})

test('超预算裁剪：先砍场景卡，不砍章纲与接缝', () => {
  const p = buildPack(fixtureBook(), { task: 'write-chapter', no: 5, maxChars: 1000 })
  const slots = p.inject.map((x) => x.slot)
  assert.ok(p.budget.over || p.budget.trimmed.length > 0, '应触发裁剪')
  assert.equal(slots.includes('chapterplanSelf'), true, '章纲不许砍')
  assert.equal(slots.includes('prevTail'), true, '接缝不许砍')
  assert.equal(slots.includes('scenes'), false, '场景卡优先砍')
})

test('标签索引：scene/cast/thread → 章号', () => {
  const idx = buildTagIndex(fixtureBook())
  assert.equal(idx.chapters, 10)
  assert.equal(idx.count.cast, 2)
  assert.equal(idx.index.cast['林砚'].length, 10)
  assert.deepEqual(idx.index.volumes.vol1, { from: 1, to: 10 })
})

/* ───────────────── 3. 前置拆解 ───────────────── */

test('九项权重和 = 1.00，阈值 0.95', () => {
  assert.equal(PLAN_ITEMS.reduce((s, x) => s + x.weight, 0).toFixed(2), '1.00')
  assert.equal(PLAN_COVERAGE, 0.95)
})

test('正控：信息完整的 brief 放行并出项目计划书', () => {
  const brief = '写一本都市玄幻，男频，番茄平台，100万字分5卷，每章3000字。主角林砚要查清身世，最后推翻宗门契约。不要写现实政治，文风冷硬第三人称。像《诡秘之主》，交付 md。'
  const p = extractPlan(brief)
  assert.ok(p.coverage >= 0.95, `coverage ${p.coverage}`)
  assert.equal(p.ready, true)
  assert.equal(checkPlanGate(p).ok, true)
  const md = renderProjectPlan(p, brief)
  assert.ok(md.includes('理解覆盖率') && md.includes('九项拆解'))
})

test('负控④：信息不足不放行，最多 4 问', () => {
  const p = extractPlan('写本小说')
  assert.equal(p.ready, false)
  assert.ok(p.coverage < 0.95)
  assert.ok(p.questions.length <= 4)
  assert.equal(checkPlanGate(p).ok, false)
})

test('mergePlan 补齐回答后放行', () => {
  const p = extractPlan('写本小说')
  const answers = Object.fromEntries(p.items.map((it) => [it.id, '测试值']))
  const m = mergePlan(p, answers)
  assert.equal(m.coverage, 1)
  assert.equal(checkPlanGate(m).ok, true)
})

/* ───────────────── 4. 审查契约 ───────────────── */

test('四类审查契约：注入面与禁见面写死，读者不注入技能', () => {
  assert.deepEqual([...REVIEW_KINDS], ['volume-review', 'full-review', 'reader', 'regression'])
  for (const k of REVIEW_KINDS) {
    const c = buildReviewContract(k, { book: '测试', volume: 1 })
    assert.ok(c.inject.length > 0 && c.questions.length > 0)
    assert.ok(c.prompt === undefined, 'buildReviewContract 不产 prompt（只产契约）')
    const r = renderReviewPrompt(k, { book: '测试', volume: 1 })
    assert.ok(r.prompt.includes('# 角色') && r.prompt.includes('返回结构'))
  }
  assert.deepEqual(buildReviewContract('reader', { book: 'x' }).inject, ['正文（按卷投喂）'])
  assert.ok(buildReviewContract('volume-review', { book: 'x', volume: 2 }).inject.some((x) => x.includes('卷纲')))
  assert.throws(() => buildReviewContract('nope'), /未知审查角色/)
})

test('审查循环：打回→改→重审；读者挑不出毛病→收尾', () => {
  const rework = reviewLoopState([{ kind: 'full-review', verdict: 'rework', mustFix: [{}] }])
  assert.equal(rework.needRework, true)
  assert.ok(rework.next.includes('重新过一遍'))
  const clean = reviewLoopState([
    { kind: 'full-review', verdict: 'pass', mustFix: [] },
    { kind: 'reader', verdict: 'pass', mustFix: [] },
  ])
  assert.equal(clean.ok, true)
  assert.ok(clean.next.includes('收尾'))
  const dirty = reviewLoopState([{ kind: 'reader', verdict: 'pass', mustFix: [{}] }])
  assert.equal(dirty.readerClean, false)
})

/* ───────────────── 5. 编排层 ───────────────── */

test('半自动每步停；全自动蓝图步不停、审查门仍停', () => {
  const half = buildRunbook({ total: 1000000, volumes: 5, mode: 'half' })
  assert.ok(half.steps.find((s) => s.id === 'worldbook').pause)
  const full = buildRunbook({ total: 1000000, volumes: 5, mode: 'full' })
  assert.equal(full.steps.find((s) => s.id === 'worldbook').pause, false)
  assert.ok(full.steps.find((s) => s.id === 'full-review').pause)
  assert.ok(full.steps.find((s) => s.id === 'deliver').pause)
  assert.ok(renderRunbook(half).includes('半自动'))
})

test('编排：短篇跳过卷纲；打回回到原审查类型', () => {
  const short = buildRunbook({ total: 50000, volumes: 0, mode: 'full' })
  assert.equal(short.steps.some((s) => s.id.startsWith('volume:')), false)
  assert.ok(short.steps.some((s) => s.id === 'chapterplan'))

  const scale = { total: 1000000, volumes: 5, mode: 'half' }
  const r = nextAction(scale, [
    'plan', 'worldbook', 'characters', 'relations', 'clues', 'synopsis', 'outline', 'detail',
    'volume:1', 'chapterplan:1', 'volume-review:1',
  ], { verdict: 'rework', mustFix: [{}] })
  assert.equal(r.loopBack, true)
  assert.equal(r.next.id, 'volume-review:1')
})

test('dispatchHint 四类派发指令正确', () => {
  assert.equal(dispatchHint('volume-review:1').contract, 'volume-review')
  assert.ok(dispatchHint('reader:1').inject.includes('正文'))
  assert.ok(dispatchHint('full-review').inject.includes('细纲'))
  assert.equal(dispatchHint('worldbook'), null)
})
