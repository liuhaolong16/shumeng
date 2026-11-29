#!/usr/bin/env node
/**
 * SKILL.en.md 英文镜像 · 字段级校验（纯函数，可被校验器与测试共用）
 * ============================================================
 * 背景：交接文档 §五 P3 登记「SKILL.en.md 未纳入 store 校验，英文镜像的
 * description / 版本靠碰巧一致」。它是 npm 包面的英文入口，不随上架 zip 分发，
 * 但会随 npm 包交到开发者手里；版本漂移、误路由、混入本机路径都无人拦截。
 *
 * 设计：本模块只做纯判定，不读磁盘、不写文件、不打印。
 * - validate-store-package.mjs 调用 checkEnMirror() 把判据铺进默认门；
 * - test/en-mirror.test.mjs 用同一函数造负控，确保每扇门都真的能红。
 *
 * 用法（命令行自检）：node tools/en-mirror-check.mjs
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

/** 极简 YAML 标量读取（只取 key: value，够校验元数据用） */
export function yamlScalar(text, key) {
  const m = text.match(new RegExp(`^${key}:\\s*(.+)$`, 'm'))
  if (!m) return null
  let v = m[1].trim()
  if (v.length >= 2 && ((v[0] === '"' && v.at(-1) === '"') || (v[0] === "'" && v.at(-1) === "'"))) v = v.slice(1, -1)
  return v
}

export function frontmatter(text) {
  const parts = text.split('---')
  return parts.length >= 3 ? parts[1] : ''
}

export const SECRET_RE = /(github_pat_[A-Za-z0-9_]{20,}|ghp_[A-Za-z0-9]{20,}|sk-[A-Za-z0-9]{20,}|xox[baprs]-[A-Za-z0-9-]{10,}|-----BEGIN [A-Z ]*PRIVATE KEY-----)/g
export const ABS_RE = /([A-Za-z]:\\(Users|home|AIGC|workbudy)|(?:^|\s)\/Users\/|(?:^|\s)\/home\/[a-z])/gm

/**
 * @param {object} input
 * @param {string} input.text      SKILL.en.md 全文
 * @param {string} input.version   源仓 package.json 的 version
 * @param {string[]} input.npmFiles  package.json 的 files 字段
 * @param {string} input.author    主 SKILL.md 的 author
 * @param {string} input.license   主 SKILL.md 的 license
 * @returns {Array<{name: string, pass: boolean, detail: string}>}
 */
export function checkEnMirror({ text = '', version = '', npmFiles = [], author = '', license = '' } = {}) {
  const out = []
  const add = (name, pass, detail = '') => out.push({ name, pass: Boolean(pass), detail: String(detail) })
  const fm = frontmatter(text)

  add('英文镜像存在且非空', text.trim().length > 0, `${text.length} 字符`)
  add('英文镜像 frontmatter 可解析', fm.trim().length > 0, `${fm.length} 字符`)
  if (!fm.trim()) return out

  const name = yamlScalar(fm, 'name')
  const ver = yamlScalar(fm, 'version')
  const desc = yamlScalar(fm, 'description') || ''
  const aut = yamlScalar(fm, 'author') || ''
  const lic = yamlScalar(fm, 'license') || ''

  add('英文镜像 name 为 ASCII kebab-case', /^[a-z0-9]+(-[a-z0-9]+)*$/.test(name || ''), name || '(空)')
  // 若镜像也叫 shumeng，宿主可能把它当成第二个同名技能命中，造成误路由
  add('英文镜像 name 不与主技能撞名', name === 'shumeng-en', `${name} → 期望 shumeng-en（镜像专用 slug）`)
  add('英文镜像 version 语义化', /^\d+\.\d+\.\d+$/.test(ver || ''), ver || '(空)')
  add('英文镜像 version 与源仓一致', ver === version, `${ver} → 期望 ${version}`)
  add('英文镜像 author 与主技能一致', aut === author, `${aut} → 期望 ${author}`)
  add('英文镜像 license 与主技能一致', lic === license, `${lic} → 期望 ${license}`)

  add('英文镜像 description 含「何时用」', /Use when|Use for|When to use|适用于/i.test(desc))
  add('英文镜像 description 含「何时不用」', /Not for|Does not|不适用于/i.test(desc), desc.slice(0, 120))
  add('英文镜像 description 声明镜像身份', /mirror/i.test(desc), '未声明 mirror，买家可能误以为是独立技能')

  add('英文镜像含 When to use 章节', /^##\s+When to use\b/im.test(text))
  add('英文镜像含 When not to use 章节', /^##\s+When not to use\b/im.test(text))
  add('英文镜像含可复跑的 Verification 章节', /^##\s+Verification\b/im.test(text) && /node bin\/shumeng\.mjs doctor/.test(text))
  add('英文镜像声明权威中文源 SKILL.md', /authoritative Chinese instruction set|SKILL\.md/.test(text))
  add('英文镜像说明「不随上架包分发」', /not (?:shipped|distributed) (?:in|with) the (?:store|upload)|不随上架包|not in the store package/i.test(text))

  const secrets = [...text.matchAll(SECRET_RE)].map((m) => m[0].slice(0, 12))
  add('英文镜像无硬编码密钥', secrets.length === 0, secrets.join(', '))
  const abs = [...text.matchAll(ABS_RE)].map((m) => m[0].trim().slice(0, 24))
  add('英文镜像无本机绝对路径', abs.length === 0, abs.join(', '))

  add('npm files 收录 SKILL.en.md', npmFiles.includes('SKILL.en.md'), `${npmFiles.length} 条 files`)
  return out
}

/* 命令行自检：只在直接运行时执行，import 时零副作用 */
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
  const pkg = JSON.parse(fs.readFileSync(path.join(repo, 'package.json'), 'utf8'))
  const skill = fs.readFileSync(path.join(repo, 'SKILL.md'), 'utf8')
  const en = fs.readFileSync(path.join(repo, 'SKILL.en.md'), 'utf8')
  const sfm = frontmatter(skill)
  const checks = checkEnMirror({
    text: en,
    version: pkg.version,
    npmFiles: pkg.files || [],
    author: yamlScalar(sfm, 'author') || '',
    license: yamlScalar(sfm, 'license') || '',
  })
  const fail = checks.filter((c) => !c.pass)
  console.log(JSON.stringify({ ok: fail.length === 0, pass: checks.length - fail.length, fail: fail.length, failed: fail.map((c) => c.name) }, null, 2))
  if (fail.length) process.exit(1)
}
