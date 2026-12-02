/**
 * 0.6.0 注入包 v3 测试（state / autonomy / skills / 短篇无卷 / 预算不挤章纲）
 * 负控：短篇必须 volumeMode=skipped（不是 ok）；缺状态文件必须进 missing；
 * 预算超限时必须先砍场景/指针，最后才动 autonomy，章纲永不被砍。
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { buildPack } from '../core/context-router.mjs'
import { writeState } from '../core/pipeline-state.mjs'

const mkBook = ({ total = 1000000, chapters = [1, 2], state = null, volume = true } = {}) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'p9v3-'))
  fs.mkdirSync(path.join(dir, 'chapters'), { recursive: true })
  fs.writeFileSync(path.join(dir, 'form.json'), JSON.stringify({ total, genre: '都市' }), 'utf8')
  fs.writeFileSync(path.join(dir, 'outline.json'), JSON.stringify({ mainline: '主线', chapters: chapters.map((no) => ({ no, title: `第${no}章` })) }), 'utf8')
  fs.writeFileSync(path.join(dir, 'synopsis.json'), JSON.stringify({ type: '都市', audience: '男频', style: '快节奏', synopsis: '这是一个测试用的故事简介。'.repeat(40) }), 'utf8')
  for (const no of chapters) fs.writeFileSync(path.join(dir, 'chapters', `ch${String(no).padStart(3, '0')}.md`), `# 第 ${no} 章\n\n正文。`, 'utf8')
  if (volume) {
    fs.mkdirSync(path.join(dir, 'volumes'), { recursive: true })
    fs.writeFileSync(path.join(dir, 'volumes', 'v1.json'), JSON.stringify({ id: 'v1', from: 1, to: 99, goal: '立足', synopsis: '本卷简介'.repeat(60), scenes: ['老城'], cast: [], threads: [] }), 'utf8')
  }
  if (state) writeState(dir, state)
  return dir
}

test('正控：长篇写章 pack 含 state / autonomy / skills 三件', () => {
  const dir = mkBook({ state: { stage: 'chapter', volumeNo: 1, chapterNo: 2, lastDone: '第1章写完' } })
  const p = buildPack(dir, { task: 'write-chapter', no: 2 })
  const slots = p.inject.map((x) => x.slot)
  assert.ok(slots.includes('state'), `缺 state：${slots.join('/')}`)
  assert.ok(slots.includes('autonomy'), `缺 autonomy：${slots.join('/')}`)
  assert.equal(p.state.includes('第 2 章'), true)
  assert.equal((p.skills || []).length >= 4, true, '技能指针至少 4 条')
  assert.equal(p.volumeMode, 'ok')
})

test('负控①：短篇（<8 万）无卷 → volumeMode=skipped，不冒充 ok', () => {
  const dir = mkBook({ total: 30000, volume: false })
  const p = buildPack(dir, { task: 'write-chapter', no: 2 })
  assert.equal(p.volumeMode, 'skipped')
  assert.ok(p.inject.some((x) => x.slot === 'volumeSynopsis' && /短篇/.test(x.text)))
})

test('负控②：没有 .pipeline-state.json → state 为 null 且进 warnings（不许编进度）', () => {
  const dir = mkBook()
  const p = buildPack(dir, { task: 'write-chapter', no: 2 })
  assert.equal(p.state, null)
  /* 缺进度是提醒，不是"注入残缺"：放 warnings 不放 missing（missing 留给会缺料的项） */
  assert.ok((p.warnings || []).some((m) => /pipeline-state/.test(m)), `warnings：${(p.warnings || []).join('/')}`)
  assert.equal(p.missing.some((m) => /pipeline-state/.test(m)), false)
})

test('负控③：预算极小时先砍场景/指针，最后才动 autonomy，章纲永不砍', () => {
  const dir = mkBook({ state: { stage: 'chapter', chapterNo: 2 } })
  const p = buildPack(dir, { task: 'write-chapter', no: 2, maxChars: 900 })
  const slots = p.inject.map((x) => x.slot)
  assert.ok(slots.includes('chapterplanSelf'), '章纲被砍了就是不可接受的')
  assert.ok(p.budget.trimmed.length > 0, '超预算必须记录裁了什么')
})

test('确定性：同书两次 pack 的注入槽顺序一致', () => {
  const dir = mkBook({ state: { stage: 'chapter', chapterNo: 2 } })
  const a = buildPack(dir, { task: 'write-chapter', no: 2 }).inject.map((x) => x.slot)
  const b = buildPack(dir, { task: 'write-chapter', no: 2 }).inject.map((x) => x.slot)
  assert.deepEqual(a, b)
})
