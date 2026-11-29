#!/usr/bin/env node
/**
 * 随包文档「无条款支撑的承诺」扫描（纯函数）
 * ============================================================
 * 背景：这类空头承诺已漏网三次——
 *   ① 顶层 COMMERCIAL.md / license-commercial.md；
 *   ② 运行时 data/license-tiers.json（会显示在 doctor 输出里）；
 *   ③ 随上架包分发的 references/monetization.md 及其 ref- 平铺副本。
 * 只扫顶层文档不够。这里把判据抽成纯函数，由 validate-store-package.mjs
 * 扫包内全部 md，并由 test/commercial-facts.test.mjs 用负控证明门能红。
 *
 * 关键：否定语境（「不承诺 X」「已删除 X」「由平台决定」）是**界定**，不是宣称，
 * 必须豁免；但豁免词本身要能被负控验证，不能宽到把真宣称也放过去。
 */
export const BOGUS_CLAIM_RE = /官方问题响应|官方响应与售后边界|约定责任上限|更新随平台推送|随平台推送(?:更新)?|随商店版提供|免费档一次一本|免费档只给 3 个基础指标/
export const NEGATION_RE = /不承诺|不约定|不在本技能包|由开放平台决定|删除|残留|不得|禁止|无条款支撑|改为如实/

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
