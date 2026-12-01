/**
 * 0.4.1 进度看板测试
 * 负控要求：无正文/无大纲必须 skipped；缺章必须点名；逾期伏笔与缺席角色必须显形；
 * 未加 --write 不许产生文件。
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { buildProgressBoard, renderProgressMarkdown, pureCount, stripMarkup } from '../core/progress-board.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

const book = ({ chapters = {}, outline = null, clues = null, cards = {} } = {}) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pb-'))
  if (outline) fs.writeFileSync(path.join(dir, 'outline.json'), JSON.stringify(outline), 'utf8')
  if (clues) fs.writeFileSync(path.join(dir, 'clues_foreshadow.json'), JSON.stringify(clues), 'utf8')
  if (Object.keys(cards).length) {
    fs.mkdirSync(path.join(dir, 'characters'), { recursive: true })
    for (const [name, c] of Object.entries(cards)) fs.writeFileSync(path.join(dir, 'characters', `${name}.json`), JSON.stringify({ name, ...c }), 'utf8')
  }
  if (Object.keys(chapters).length) {
    fs.mkdirSync(path.join(dir, 'chapters'), { recursive: true })
    for (const [no, t] of Object.entries(chapters)) fs.writeFileSync(path.join(dir, 'chapters', `ch${String(no).padStart(3, '0')}.md`), t, 'utf8')
  }
  return dir
}

const OUTLINE = { mainline: '测试主线', chapters: [{ no: 1, title: '起' }, { no: 2, title: '承' }, { no: 3, title: '转' }, { no: 4, title: '合' }] }

test('正控：3 章书的章数、纯字数与逐章求和相等', () => {
  const dir = book({ outline: OUTLINE, chapters: { 1: '他推开门。', 2: '她说：「走。」', 3: '风停了……' } })
  const b = buildProgressBoard({ dir })
  assert.equal(b.status, 'ok')
  assert.equal(b.totals.written, 3)
  assert.equal(b.totals.pending, 1, '大纲第 4 章未写应记 pending')
  const sum = [1, 2, 3].map((no) => pureCount(fs.readFileSync(path.join(dir, 'chapters', `ch00${no}.md`), 'utf8'))).reduce((a, c) => a + c, 0)
  assert.equal(b.totals.pureChars, sum, '合计必须等于逐章求和（不另立第二套口径）')
})

test('负控①：缺章必须点名，且进下一步', () => {
  const dir = book({ outline: OUTLINE, chapters: { 1: '一。', 3: '三。' } })
  const b = buildProgressBoard({ dir })
  const miss = b.chapters.find((c) => c.no === 2)
  assert.equal(miss.status, 'missing')
  assert.equal(b.totals.missing, 1)
  assert.match(b.nextSteps[0].what, /补第 2 章/)
})

test('负控②：没有 chapters/ → skipped，不是 ok', () => {
  const dir = book({ outline: OUTLINE })
  const b = buildProgressBoard({ dir })
  assert.equal(b.status, 'skipped')
  assert.match(b.reason, /没有 chapters/)
})

test('负控③：没有 outline.json → skipped（无从判断规划章数）', () => {
  const dir = book({ chapters: { 1: '一。' } })
  const b = buildProgressBoard({ dir })
  assert.equal(b.status, 'skipped')
  assert.match(b.reason, /没有 outline\.json/)
})

test('负控④：逾期伏笔进复盘清单，并有对应下一步', () => {
  const dir = book({
    outline: OUTLINE,
    chapters: { 1: '一。', 2: '二。', 3: '三。' },
    clues: { foreshadows: [{ id: 'F1', state: '未埋', plannedPayoffAt: 2 }, { id: 'F2', state: '已回收', plannedPayoffAt: 1 }] },
  })
  const b = buildProgressBoard({ dir })
  assert.equal(b.foreshadows.overdue.length, 1)
  assert.equal(b.foreshadows.overdue[0].id, 'F1')
  const item = b.reviewChecklist.find((r) => r.item === '伏笔逾期')
  assert.equal(item.count, 1)
  assert.ok(b.nextSteps.some((s) => /F1/.test(s.what)), '逾期伏笔必须进下一步')
})

test('负控⑤：卡里有、最近几章没出现 → 角色缺席', () => {
  const dir = book({
    outline: OUTLINE,
    chapters: { 1: '苏晚一。', 2: '苏晚二。', 3: '苏晚三。' },
    cards: { 苏晚: {}, 老周: { aliases: ['周叔'] } },
  })
  const b = buildProgressBoard({ dir, absentSpan: 3 })
  assert.deepEqual(b.absentChars, ['老周'])
  const item = b.reviewChecklist.find((r) => r.item === '角色缺席')
  assert.equal(item.count, 1)
})

test('确定性：同目录两次输出一致', () => {
  const dir = book({ outline: OUTLINE, chapters: { 1: '一。', 2: '二。' } })
  assert.deepEqual(buildProgressBoard({ dir }), buildProgressBoard({ dir }))
})

test('负控⑥：未加 --write 不产生 PROGRESS.md；加了才产生且内容不含 SKIPPED', () => {
  const dir = book({ outline: OUTLINE, chapters: { 1: '他推开门。' } })
  const dry = spawnSync(process.execPath, [path.join(ROOT, 'bin', 'shumeng.mjs'), 'progress', '--root', dir], { encoding: 'utf8' })
  assert.equal(dry.status, 0, dry.stderr)
  assert.equal(fs.existsSync(path.join(dir, 'PROGRESS.md')), false, '默认不许落盘')

  const wet = spawnSync(process.execPath, [path.join(ROOT, 'bin', 'shumeng.mjs'), 'progress', '--root', dir, '--write'], { encoding: 'utf8' })
  assert.equal(wet.status, 0, wet.stderr)
  const md = fs.readFileSync(path.join(dir, 'PROGRESS.md'), 'utf8')
  assert.match(md, /进度看板/)
  assert.doesNotMatch(md, /SKIPPED/)
})

test('负控⑦：CLI 在无正文时 exit 1 且文本里显形 SKIPPED', () => {
  const dir = book({ outline: OUTLINE })
  const r = spawnSync(process.execPath, [path.join(ROOT, 'bin', 'shumeng.mjs'), 'progress', '--root', dir, '--text'], { encoding: 'utf8' })
  assert.equal(r.status, 1)
  assert.match(r.stdout + r.stderr, /SKIPPED/)
})

test('字数口径：注释/标题行/代码块/「本章完」都不计入', () => {
  const t = '# 第一章 起\n\n他推开门。\n\n<!-- anchoredTo: 1 -->\n\n```\n不该算\n```\n\n第 1 章完\n\n（本章完）\n'
  assert.equal(pureCount(t), pureCount('他推开门。'))
  assert.equal(stripMarkup(t).includes('不该算'), false)
})

test('renderProgressMarkdown：skipped 时明确写「不算通过」', () => {
  const md = renderProgressMarkdown({ status: 'skipped', reason: '没有 outline.json：无从判断规划章数与进度' })
  assert.match(md, /SKIPPED/)
  assert.match(md, /不算通过/)
})
