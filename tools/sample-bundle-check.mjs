/**
 * 「随包样例」资源门（纯函数）· 供两套校验器与测试共用
 * ============================================================
 * 背景：开放平台审核 2026-11-29 23:56 判「内置文件缺失」——
 * `modules/11-deliver.md` 写了「随包样例」但包内没有 examples/。
 * 规则：引用了的资源必须真实存在，不能用文字替代文件。
 *
 * 本模块只读、无 IO；输入是「包内相对路径集合」与两份文档正文。
 */

export const SAMPLE_FILES = [
  'examples/README.md',
  'examples/good-form.json',
  'examples/good-outline.json',
  'examples/good-chapter-001.md',
  'examples/weak-form.json',
  'examples/weak-chapter-001.md',
]

/** 引用锚点：必须是路径式引用，旧版「node bin/shumeng.mjs examples」不算 */
export const SAMPLE_REF_RE = /`examples\/README\.md`/

export const SAMPLE_TITLE = '随包样例'

/**
 * @param {Set<string>} fileSet 包内相对路径集合（如 examples/README.md）
 * @param {string} deliverText modules/11-deliver.md 正文
 * @param {string} indexText examples/README.md 正文
 */
export function checkSampleBundle(fileSet, deliverText = '', indexText = '') {
  const has = (f) => Boolean(fileSet && fileSet.has(f))
  const missing = SAMPLE_FILES.filter((f) => !has(f))
  const refOk = SAMPLE_REF_RE.test(deliverText)
  const titleOk = indexText.includes(SAMPLE_TITLE)
  const sampleJsonOk = ['examples/good-form.json', 'examples/good-outline.json', 'examples/weak-form.json']
    .every((f) => has(f))
  return {
    ok: missing.length === 0 && refOk && titleOk && sampleJsonOk,
    missing,
    refOk,
    titleOk,
    sampleJsonOk,
    detail: `样例 ${SAMPLE_FILES.length - missing.length}/${SAMPLE_FILES.length}；引用可解析=${refOk}；索引标题=${titleOk}`,
  }
}
