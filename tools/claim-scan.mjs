#!/usr/bin/env node
/**
 * 「无条款支撑的承诺」+「定价漂移」全仓扫描（纯函数）
 * ============================================================
 * 背景：这类空头承诺已漏网四次——
 *   ① 顶层 COMMERCIAL.md / license-commercial.md；
 *   ② 运行时 data/license-tiers.json（会显示在 doctor 输出里）；
 *   ③ 随上架包分发的 references/monetization.md 及其 ref- 平铺副本；
 *   ④ **不进上架包**的 docs/store/01-listing.md 与 PUBLISHING.md（审核员读的正是这两份）。
 * 只扫 zip 不够：「随包文本 + 运行时数据 + 销售物料」三类必须进同一套纯函数扫描，
 * 且扫描器自身必须有负控，否则下一次仍会只修一半。
 *
 * 关键：否定语境（「不承诺 X」「已删除 X」「由平台决定」）是**界定**，不是宣称，
 * 必须豁免；但豁免词本身要能被负控验证，不能宽到把真宣称也放过去。
 */
import fs from 'node:fs'
import path from 'node:path'

/** 空头承诺：出现即需要有对应条款支撑，否则由门拉红 */
export const BOGUS_CLAIM_RE = /官方问题响应|官方响应|官方响应与售后边界|约定责任上限|责任上限|更新随平台推送|随平台推送(?:更新)?|随平台更新|随商店版提供|可随商品页提供书面版|由发布方在商品页提供书面版|当前\s*`?0\.x`?\s*版本内的更新|0\.x\s*版本内(?:的)?更新|免费档一次一本|免费档只给 3 个基础指标/
/** 否定 / 界定语境：整行豁免（不能含「不用」——负控里「随平台推送更新，不用自己 pull」必须红） */
export const NEGATION_RE = /不承诺|不约定|不设|不提供|不保证|发布方不|未承诺|不在本技能包|由开放平台决定|删除|残留|不得|禁止|无条款支撑|改为如实/
/** 旧定价（2026-11-29 18:14 起 ¥9 → ¥6）；(?:^|[^\d]) 防「59 元」这类数字尾误命中 */
export const STALE_PRICE_RE = /(?:^|[^\d])9\s*元|¥9(?![0-9])|"amount"\s*:\s*9(?![0-9])/
/** 开发者变更记录是历史快照，整份豁免；但仍在扫描集合里，供负控验证「豁免只作用于它」 */
export const HISTORY_DOCS = new Set(['CHANGELOG.md'])
/** 产物 / 依赖 / 第三方 / 临时目录不扫 */
export const EXCLUDED_DIR_RE = /^(?:dist|node_modules|vendor|_archive|coverage|\.git|\.tmp-)/

/**
 * @param {string} text 单份文档全文
 * @param {{excludeHistory?: boolean, file?: string}} [o]
 * @returns {Array<{line: number, text: string}>} 命中的宣称行（已剔除否定语境）
 */
export function scanClaims(text, o = {}) {
  if (o.excludeHistory) return [] // CHANGELOG 是开发者记录，整份豁免
  const hits = []
  text.split('\n').forEach((line, i) => {
    if (NEGATION_RE.test(line)) return
    if (BOGUS_CLAIM_RE.test(line)) hits.push({ line: i + 1, text: line.trim().slice(0, 120) })
  })
  return hits
}

/**
 * 收集全仓待扫文本：全部 .md + 运行时定价数据；排除产物、依赖、第三方与临时目录。
 * 返回的相对路径统一用 POSIX 分隔符，便于跨平台对拍。
 * @param {string} root 仓库根（或负控用的临时目录）
 * @returns {string[]}
 */
export function collectClaimTargets(root) {
  const out = []
  const walk = (dir, base) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const rel = base ? `${base}/${e.name}` : e.name
      if (e.isDirectory()) {
        if (e.name.startsWith('.') || EXCLUDED_DIR_RE.test(rel)) continue
        walk(path.join(dir, e.name), rel)
      } else if (/\.md$/i.test(e.name) || rel === 'data/license-tiers.json') {
        out.push(rel)
      }
    }
  }
  if (fs.existsSync(root)) walk(root, '')
  return out.sort()
}

/**
 * 全仓扫描：既扫不进包的销售物料，也扫运行时数据；历史记录只豁免、不漏出集合。
 * @param {string} root
 * @param {{targets?: string[]}} [o] 可注入文件列表，便于负控
 * @returns {{files: string[], hits: Array<{file:string,line:number,text:string}>, stale: Array<{file:string,line:number,text:string}>}}
 */
export function scanRepoClaims(root, o = {}) {
  const files = o.targets ?? collectClaimTargets(root)
  const hits = []
  const stale = []
  for (const f of files) {
    const p = path.join(root, f)
    if (!fs.existsSync(p) || !fs.statSync(p).isFile()) continue
    const text = fs.readFileSync(p, 'utf8')
    const history = HISTORY_DOCS.has(path.basename(f))
    for (const h of scanClaims(text, { excludeHistory: history })) hits.push({ file: f, ...h })
    if (history) continue
    text.split('\n').forEach((line, i) => {
      if (STALE_PRICE_RE.test(line)) stale.push({ file: f, line: i + 1, text: line.trim().slice(0, 120) })
    })
  }
  return { files, hits, stale }
}
