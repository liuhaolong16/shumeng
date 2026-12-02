/**
 * 流水线进度状态（v3 · 0.6.0）
 * ==================================================================
 * 用户口径：写正文时**唯一该常驻的记忆**是「我自己做到哪了」，别的每章清空。
 * 于是这里只存一件很薄的东西：当前在第几步、哪一卷哪一章、回改几次、读者第几轮。
 *
 * 纪律：
 *   · 只写 `<书>/.pipeline-state.json`（点文件，不污染书目录的可读产物）。
 *   · 读不到 → `null`（调用方显形为 skipped，**不许当成"进度为零"**）。
 *   · 渲染成 ≤200 字一行，供 pack 的 `state` 槽注入。
 */
import fs from 'node:fs'
import path from 'node:path'

export const STATE_FILE = '.pipeline-state.json'
export const STATE_SCHEMA = 1
export const STATE_LINE_MAX = 200

export function statePath(dir) {
  return path.join(String(dir || ''), STATE_FILE)
}

export function readState(dir) {
  try {
    const j = JSON.parse(fs.readFileSync(statePath(dir), 'utf8').replace(/^\uFEFF/, ''))
    if (!j || typeof j !== 'object') return null
    return { schema: STATE_SCHEMA, ...j }
  } catch {
    return null
  }
}

/** 只覆盖传进来的字段，其余保留；原子写（先写 tmp 再 rename） */
export function writeState(dir, patch = {}) {
  const prev = readState(dir) || { schema: STATE_SCHEMA, createdAt: new Date().toISOString() }
  const next = { ...prev, ...patch, schema: STATE_SCHEMA, updatedAt: new Date().toISOString() }
  const file = statePath(dir)
  const tmp = `${file}.tmp`
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(tmp, JSON.stringify(next, null, 2), 'utf8')
  fs.renameSync(tmp, file)
  return next
}

/** 一行「我做到哪了」（≤200 字）。读不到返回 null，不编。 */
export function renderStateLine(state) {
  if (!state) return null
  const bits = [
    state.stage ? `当前步骤：${state.stage}` : '',
    state.volumeNo ? `第 ${state.volumeNo} 卷` : '',
    state.chapterNo ? `第 ${state.chapterNo} 章` : '',
    state.stage === 'chapter' && state.chapterNo ? '（本章待写/在写）' : '',
    state.lastDone ? `刚完成：${state.lastDone}` : '',
    state.reworkCount ? `本章回改 ${state.reworkCount} 次` : '',
    state.readerRound ? `读者第 ${state.readerRound} 轮` : '',
    state.reviewPending ? `待审查：${state.reviewPending}` : '',
  ].filter(Boolean)
  let line = bits.join('｜')
  if (!line) line = '进度未写入（pipeline-state 文件为空）'
  return line.length > STATE_LINE_MAX ? line.slice(0, STATE_LINE_MAX) + '…' : line
}
