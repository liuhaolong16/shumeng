import test from 'node:test'
import assert from 'node:assert/strict'
import { trackEntities, breakLines } from '../core/entities.mjs'

/**
 * 实体追踪的判据
 * ============================================================
 * 这个模块最容易犯的错是「假装会中文 NER」：抽错一个名字就报「XXX 消失了」，
 * 假警报比不做更糟。所以第一条就是：**不给词表 → 不适用**，绝不瞎猜。
 */

const CH = (no, text) => ({ no, text })

const BOOK = [
  CH(1, '林砚把铜钥匙放上桌。老周看着钥匙，没有说话。'),
  CH(2, '林砚去了码头，铜钥匙在口袋里硌着腿。'),
  CH(3, '老周和林砚在茶馆碰面，桌上没有钥匙。'),
  CH(4, '林砚独自走回仓库，翻遍了抽屉。'),
]

test('负控：没有词表就不适用（不自动抽中文实体）', () => {
  const r = trackEntities({ chapters: BOOK, names: [] })
  assert.equal(r.applicable, false)
  assert.match(r.reason, /词表/)
  assert.deepEqual(r.breaks, [], '不适用时不许编断线')
})

test('负控：章节 <2 不适用', () => {
  const r = trackEntities({ chapters: [CH(1, '林砚')], names: ['林砚'] })
  assert.equal(r.applicable, false)
  assert.match(r.reason, /章节 1/)
})

test('全书都在场 → pass，无断线', () => {
  const r = trackEntities({ chapters: BOOK, names: ['林砚'] })
  assert.equal(r.applicable, true)
  assert.equal(r.verdict, 'pass')
  assert.equal(r.entities[0].occurrences, 4)
  assert.deepEqual(r.breaks, [])
})

test('词表里有但全书未出现 → never-mentioned → 红', () => {
  const r = trackEntities({ chapters: BOOK, names: ['铜镜'] })
  assert.equal(r.verdict, 'fail')
  assert.equal(r.breaks[0].type, 'never-mentioned')
  assert.match(breakLines(r)[0], /铜镜/)
})

test('断档超过容忍 → gap（warn，不是红）', () => {
  const chapters = [CH(1, '老周出现'), CH(2, '无关'), CH(3, '无关'), CH(4, '老周又出现')]
  const r = trackEntities({ chapters, names: ['老周'], gapTolerance: 1 })
  assert.equal(r.verdict, 'warn')
  const gap = r.breaks.find((b) => b.type === 'gap')
  assert.ok(gap, '应报断档')
  assert.match(gap.detail, /断档 2 章/)
})

test('末章之后消失 → vanished（warn）', () => {
  const chapters = [CH(1, '林砚出场'), CH(2, '老周出场'), CH(3, '只有老周')]
  const r = trackEntities({ chapters, names: ['林砚'] })
  assert.equal(r.entities[0].vanishedAfter, 1)
  assert.ok(r.breaks.some((b) => b.type === 'vanished'))
  assert.equal(r.verdict, 'warn')
})

test('计数是解析后的出现章数，不是字符串出现次数', () => {
  const chapters = [CH(1, '林砚林砚林砚'), CH(2, '林砚')]
  const r = trackEntities({ chapters, names: ['林砚'] })
  assert.equal(r.entities[0].occurrences, 2, 'occurrences = 出现的章数')
  assert.equal(r.entities[0].total, 4, 'total = 字面出现次数')
})

test('词表含正则元字符不抛（按字面匹配）', () => {
  const chapters = [CH(1, '他拿起 A+B 试剂'), CH(2, 'A+B 洒了一地')]
  const r = trackEntities({ chapters, names: ['A+B'] })
  assert.equal(r.applicable, true)
  assert.equal(r.entities[0].occurrences, 2)
})
