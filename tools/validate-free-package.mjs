#!/usr/bin/env node
/**
 * 免费先行版验货门（平台视角）：只读，不改任何文件。
 * 检查 zip 结构、frontmatter、真裁剪（CLI 行为）、无付费承诺、哈希清单与自证运行。
 * 退出码：0 全过 / 1 有 fail。
 */
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { scanClaims } from './claim-scan.mjs'
import { checkSampleBundle, SAMPLE_FILES } from './sample-bundle-check.mjs'
/* 命令清单从构建器导入真源，消除「构建器一份、验货器一份」的双写漂移 */
import { KEEP_COMMANDS, DROP_COMMANDS } from './build-free-package.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const REPO = path.resolve(HERE, '..')
const DIST = path.join(REPO, 'dist')
const STAGE = path.join(DIST, 'store', 'shumeng-free')
const ZIP = path.join(DIST, 'shumeng-free-0.1.0.zip')
const MANIFEST = path.join(DIST, 'BUILD-MANIFEST-free.json')
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex')

/* KEEP_COMMANDS 含 help（help 本身不出现在 help 列表里），验货时去掉 */
const KEEP = KEEP_COMMANDS.filter((c) => c !== 'help')
const DROP = DROP_COMMANDS
const PAID_FILES = ['COMMERCIAL.md', 'PROVENANCE.md', 'references/monetization.md', 'references/ref-monetization.md']

const checks = []
const add = (name, pass, detail = '') => checks.push({ name, pass: Boolean(pass), detail: String(detail).slice(0, 240) })

function listFiles(dir, base = '') {
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name)
    return e.isDirectory() ? listFiles(p, `${base}${e.name}/`) : [`${base}${e.name}`]
  })
}

/** 极简 ZIP 中央目录读取：平台开包视角，不信任 BUILD-MANIFEST 的自述 */
function zipNames(buf) {
  let i = buf.length - 22
  while (i >= 0 && buf.readUInt32LE(i) !== 0x06054b50) i--
  if (i < 0) throw new Error('ZIP EOCD 缺失')
  const count = buf.readUInt16LE(i + 10)
  let p = buf.readUInt32LE(i + 16)
  const out = []
  for (let k = 0; k < count; k++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('ZIP 中央目录损坏')
    const nl = buf.readUInt16LE(p + 28)
    const el = buf.readUInt16LE(p + 30)
    const cl = buf.readUInt16LE(p + 32)
    out.push(buf.subarray(p + 46, p + 46 + nl).toString('utf8'))
    p += 46 + nl + el + cl
  }
  return out
}

const run = (args) => spawnSync(process.execPath, args, {
  cwd: STAGE, encoding: 'utf8', timeout: 30000,
})

function main() {
  if (!fs.existsSync(MANIFEST) || !fs.existsSync(ZIP) || !fs.existsSync(STAGE)) {
    console.error(JSON.stringify({ ok: false, error: '先执行 node tools/build-free-package.mjs' }))
    process.exit(1)
  }
  const m = JSON.parse(fs.readFileSync(MANIFEST, 'utf8'))
  const zipBuf = fs.readFileSync(ZIP)
  const names = zipNames(zipBuf)

  add('zip 顶层唯一 shumeng-free', names.every((n) => n.startsWith('shumeng-free/')), names.slice(0, 3).join(','))
  add('zip 路径不超过两级', names.every((n) => n.split('/').length <= 3),
    names.filter((n) => n.split('/').length > 3).slice(0, 3).join(','))
  add('zip 条目数 = 清单文件数', names.length === m.fileCount, `${names.length} vs ${m.fileCount}`)
  add('zip sha256 与清单对拍', sha(zipBuf) === m.zip.sha256, m.zip.sha256)
  add('zip testzip 无损坏（中央目录可读）', names.length > 0, `${names.length} 条目`)
  add('stage 每份文件哈希与清单一致', m.files.every((e) => {
    const p = path.join(STAGE, e.path)
    return fs.existsSync(p) && sha(fs.readFileSync(p)) === e.sha256
  }), m.files.length + ' 文件')

  const skillPath = path.join(STAGE, 'SKILL.md')
  const skill = fs.readFileSync(skillPath, 'utf8')
  const fm = skill.split('---')[1] || ''
  const required = ['name', 'display_name', 'display_name_en', 'description', 'description_zh', 'description_en', 'version', 'author', 'allowed-tools']
  add('frontmatter 九个字段齐全', required.every((k) => new RegExp(`^\\s*${k}:\\s*\\S`, 'm').test(fm)))
  add('name = shumeng-free', /^name:\s*shumeng-free$/m.test(fm))
  add('version = 0.1.0', /^version:\s*0\.1\.0$/m.test(fm))
  add('description 无尖括号', !/[<>]/.test((fm.match(/^description:\s*(.+)$/m) || [, ''])[1]))

  const sampleSet = new Set(listFiles(STAGE))
  const sd = sampleSet.has('modules/11-deliver.md') ? fs.readFileSync(path.join(STAGE, 'modules/11-deliver.md'), 'utf8') : ''
  const si = sampleSet.has('examples/README.md') ? fs.readFileSync(path.join(STAGE, 'examples/README.md'), 'utf8') : ''
  const sr = checkSampleBundle(sampleSet, sd, si)
  add('随包样例真实存在且 modules/11-deliver.md 引用可解析', sr.ok, sr.detail)
  add('zip 内含随包样例（两级）', SAMPLE_FILES.every((f) => names.includes(`shumeng-free/${f}`)),
    `${SAMPLE_FILES.filter((f) => names.includes(`shumeng-free/${f}`)).length}/${SAMPLE_FILES.length} 份在 zip 内`)
  add('付费交付物已从包内移除', PAID_FILES.every((f) => !names.includes(`shumeng-free/${f}`)),
    PAID_FILES.filter((f) => names.includes(`shumeng-free/${f}`)).join(','))
  add(`清单声明的裁剪命令数 = ${DROP.length}`, (m.droppedCommands || []).length === DROP.length, String((m.droppedCommands || []).length))

  const cli = ['scripts/shumeng.mjs']
  const help = run([...cli, 'help'])
  const listed = help.stdout.split('\n').filter((l) => /^  [a-z]+\s{2,}/.test(l)).map((l) => l.trim().split(/\s+/)[0])
  add('help 命令表只列保留项', listed.length === KEEP.length && KEEP.every((c) => listed.includes(c)), listed.join(','))
  add('help 不含任何被砍命令', !listed.some((c) => DROP.includes(c)), listed.filter((c) => DROP.includes(c)).join(','))

  const doctor = run([...cli, 'doctor'])
  let doctorObj = null
  try { doctorObj = JSON.parse(doctor.stdout) } catch {}
  add('doctor ok 且身份为免费版', doctor.status === 0 && doctorObj && doctorObj.ok === true && doctorObj.name === 'shumeng-free' && doctorObj.version === '0.1.0',
    doctorObj ? `${doctorObj.name}@${doctorObj.version}` : doctor.stdout.slice(0, 80))

  const gates = run([...cli, 'gates'])
  let gateObj = null
  try { gateObj = JSON.parse(gates.stdout) } catch {}
  add('gates 判据自证可红', gates.status === 0 && gateObj && gateObj.ok === true && gateObj.count === 10,
    gateObj ? `${gateObj.count} 条 / falsifiable=${gateObj.falsifiable}` : gates.stdout.slice(0, 80))

  let cutOk = true
  const cutDetail = []
  for (const c of DROP) {
    const r = run([...cli, c])
    if (r.status !== 2 || !/未知命令/.test(r.stderr)) {
      cutOk = false
      cutDetail.push(`${c}:exit${r.status}`)
    }
  }
  add(`${DROP.length} 个进阶命令真实移除（exit 2）`, cutOk, cutDetail.join(',') || '全部未知命令')

  const selfcheck = run(['scripts/selfcheck.mjs'])
  let sc = null
  try { sc = JSON.parse(selfcheck.stdout) } catch {}
  add('包内 selfcheck ok', selfcheck.status === 0 && sc && sc.ok === true, sc ? `${sc.pass}/${sc.checks.length}` : selfcheck.stdout.slice(0, 80))

  const docs = ['SKILL.md', 'README.md', 'CHANGELOG.md', 'package.json']
    .map((f) => fs.readFileSync(path.join(STAGE, f), 'utf8')).join('\n')
  const claimHits = scanClaims(docs)
  add('免费版文档无无条款承诺', claimHits.length === 0, claimHits.slice(0, 3).join(' | '))
  add('免费版文档无旧价与付费口径', !/¥9|¥6|一次性买断|按月付费|付费版/.test(docs))

  const pass = checks.filter((c) => c.pass).length
  const fail = checks.length - pass
  console.log(JSON.stringify({ ok: fail === 0, pass, fail, checks }, null, 2))
  if (fail) process.exitCode = 1
}

main()
