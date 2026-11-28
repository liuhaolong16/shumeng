import test from 'node:test'
import assert from 'node:assert/strict'
import { traceLayers, topFixes, splitDialogue } from '../core/trace-layers.mjs'

/**
 * 分层定位的判据
 * ============================================================
 * 核心纪律：**样本不足 → 不适用（skipped），绝不返回 pass**。
 * 负控就钉这一条：短文本必须 applicable:false，而不是「没命中就算干净」。
 * 夹具都控制在 200 字以上——判据本身要求样本量，短夹具测不出四层。
 */

const CLEAN = `
林砚把报纸压在桌上，先用袖口擦了一圈桌面，才把铜钥匙放上去。老周把茶杯挪到桌角，杯底和桌面碰出一声闷响，他等那声闷响散干净，才开口说话。
门外有人上楼，脚步在第三级台阶停了一下，又继续往上，停在二楼拐角。林砚没抬头，用指甲刮着钥匙上的绿锈，刮出一小片铜屑，落在报纸的日期上。
“三年前那批货，走的不是这条道。”老周说完，把烟按灭在碟子边缘。林砚终于抬头，把钥匙推到老周面前，指节压着钥匙齿，压得指甲发白。
楼上的门开了又关，走廊灯闪了两下，才稳住。老周没有去拿钥匙，他先看了一眼门口，又看回林砚的手。
窗外货车倒车的提示音断断续续，隔着两层玻璃，像有人在很远的地方咳嗽。林砚收回手，把袖口卷到小臂，露出腕上一道旧疤。
`

const DIRTY = `
阳光灿烂地照进房间，天气很好，空气中充满了温暖的气息。
她非常美丽，十分完美，令人惊叹，就像一个从画里走出来的人。
对于林砚来说，这一切都是一个全新的开始；当他第一次走进这间屋子的时候，他的心中五味杂陈。
这不是妥协，而是另一种坚持；这不是退让，而是另一种进攻。
他不由自主地看向窗外，眼中闪过一丝犹豫，嘴角勾起一抹笑。
他走了。她走了。天黑了。灯灭了。风停了。雨住了。
林砚把钥匙放下，手指在桌面上敲了三下。
这一切都在诉说着命运的安排。
她是如此美丽，如此完美，如此的令人无法抗拒。
对于老周来说，当他推开那扇门的瞬间，他明白了一切。
`

test('短文本不适用（负控：没命中 ≠ 干净）', () => {
  const r = traceLayers('他走了。')
  assert.equal(r.applicable, false)
  assert.equal(r.verdict, 'skipped')
  assert.deepEqual(r.layers, [])
  assert.match(r.reason, /200/)
})

test('干净文本四层都 pass', () => {
  const r = traceLayers(CLEAN)
  assert.equal(r.applicable, true)
  assert.equal(r.layers.length, 4)
  assert.deepEqual(r.layers.map((l) => l.id), ['word', 'sentence', 'paragraph', 'chapter'])
  assert.equal(r.verdict, 'pass', JSON.stringify(r.layers.map((l) => [l.id, l.count, l.state])))
})

test('AI 味重的文本：词层命中且整体不干净', () => {
  const r = traceLayers(DIRTY)
  assert.equal(r.applicable, true)
  const word = r.layers.find((l) => l.id === 'word')
  assert.ok(word.count >= 4, `词层应命中多条（实际 ${word.count}）`)
  assert.notEqual(r.verdict, 'pass')
  assert.ok(word.hits[0].evidence.length > 0, '每条命中都要带 evidence')
  assert.ok(word.hits[0].fix.length > 0, '每条命中都要带改法')
})

test('引号内台词不计入词层（人物语气不是叙述者的 AI 味）', () => {
  const quote = `“非常完美，极其美丽，令人惊叹。”林砚说。\n${CLEAN}`
  const { narrative, dialogueChars } = splitDialogue(quote)
  assert.ok(dialogueChars >= 10, '应统计到台词字数')
  assert.ok(!narrative.includes('非常完美'), '台词应被剥离')
  const r = traceLayers(quote)
  assert.equal(r.layers.find((l) => l.id === 'word').count, 0, '台词里的套语不该命中词层')
})

test('句层：翻译腔与翻案句都能抓到', () => {
  const r = traceLayers(DIRTY)
  const sent = r.layers.find((l) => l.id === 'sentence')
  const rules = new Set(sent.hits.map((h) => h.rule))
  assert.ok(rules.has('translation-tone'), `应命中翻译腔（实际 ${[...rules].join(',')}）`)
  assert.ok(rules.has('flip-pattern'), '应命中「不是A而是B」翻案句')
})

test('段层：连续同开头与单句段都能抓到', () => {
  const same = `他推门进去，屋里的灯亮着，桌上有半杯凉茶，茶面上浮着一层薄灰。\n他看见桌上的钥匙，钥匙下面压着一张纸，纸角被茶水浸黄了，边上有牙印。\n他没有说话，把纸抽出来看了一遍，又原样放回去，压在钥匙下面，对齐了边。\n他转身去看窗外，雨点砸在铁皮上，一下一下，像有人在敲一块空心的铁皮。\n他把窗户推开一条缝，冷空气挤进来，带动桌上的灰，灰在半空停了一会才落。\n他把窗又关上，回头看了一眼那张纸，纸上的字已经被他记住了大半。`
  const r = traceLayers(same)
  const para = r.layers.find((l) => l.id === 'paragraph')
  const rules = new Set(para.hits.map((h) => h.rule))
  assert.ok(rules.has('same-opening'), `连续 3 段「他」开头应命中（实际 ${[...rules].join(',')}）`)
  assert.ok(rules.has('one-sentence-para'), '单句段占比高应命中')
})

test('章层：天气开场与章末空泛升华都能抓到', () => {
  const r = traceLayers(DIRTY)
  const chap = r.layers.find((l) => l.id === 'chapter')
  const rules = new Set(chap.hits.map((h) => h.rule))
  assert.ok(rules.has('weather-opening'), '天气开场应命中')
  assert.ok(rules.has('empty-coda'), '「这一切都…」升华应命中')
})

test('topFixes 按层序给「先改哪」：词层在前，且不超过 n 条', () => {
  const r = traceLayers(DIRTY)
  const fixes = topFixes(r, 5)
  assert.equal(fixes.length, 5)
  assert.equal(fixes[0].layer, 'word')
  assert.ok(fixes.every((f) => f.fix && f.evidence))
})

test('负控：不适用时 topFixes 返回空（不编造改法）', () => {
  const r = traceLayers('短句。')
  assert.deepEqual(topFixes(r), [])
})
