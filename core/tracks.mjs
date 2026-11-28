/**
 * 书梦 · 赛道雷达（男 14 / 女 9）
 * ============================================================
 * 出处：tomato `references/genre-atlas-2026.md`（赛道卡、热度三态、新人适配）。
 * 数据在 `data/tracks.json`，本文件只做查表与判定，不写死任何卡片。
 *
 * 纪律：热度是**快照**。过期（reviewAfter）只打「未核验」，不拿它判红。
 */

import fs from 'node:fs'

let _tracks = null
export function loadTracks(data = null) {
  if (data) return data
  if (!_tracks) _tracks = JSON.parse(fs.readFileSync(new URL('../data/tracks.json', import.meta.url), 'utf8').replace(/^\uFEFF/, ''))
  return _tracks
}

export const STATES = Object.freeze(['hot', 'balanced', 'blue'])
export const STATE_LABEL = Object.freeze({ hot: '过热', balanced: '均衡', blue: '蓝海' })
export const CHANNEL_LABEL = Object.freeze({ m: '男频', f: '女频' })

/** 是否过期（只提示，不判红） */
export function freshness(tracks = loadTracks(), today = new Date().toISOString().slice(0, 10)) {
  const due = tracks.reviewAfter || ''
  const stale = Boolean(due && due < today)
  return { stale, reviewAfter: due, label: stale ? '未核验' : '在复查期内' }
}

export function listTracks({ channel = '', state = '' } = {}, tracks = loadTracks()) {
  return (tracks.cards || []).filter((c) => (!channel || c.channel === channel) && (!state || c.state === state))
}

export function getTrack(id, tracks = loadTracks()) {
  return (tracks.cards || []).find((c) => c.id === id) || null
}

/** 按频道 + 新人友好度挑赛道（新人优先 balanced/blue，且 newbie ≥3） */
export function pickTrack({ channel = 'm', state = '', minNewbie = 3 } = {}, tracks = loadTracks()) {
  const pool = listTracks({ channel, state }, tracks).filter((c) => (c.newbie || 0) >= minNewbie)
  const order = { blue: 0, balanced: 1, hot: 2 }
  return pool.sort((a, b) => (order[a.state] - order[b.state]) || (b.newbie - a.newbie))[0] || null
}

/** 赛道卡渲染：给人看的一段（不含阈值，只给结构与避雷） */
export function renderTrack(card) {
  if (!card) return ''
  return [
    `赛道：${card.name}（${CHANNEL_LABEL[card.channel] || card.channel}·${STATE_LABEL[card.state] || card.state}）`,
    `核心爽点：${card.sell}`,
    `新人适配：${'★'.repeat(Math.max(0, Math.min(5, card.newbie || 0)))}`,
    `避雷：${card.avoid}`,
    `配方槽位：${(card.formula || []).join(' / ')}`,
  ].join('\n')
}

/** 分布：给「这个频道的蓝海在哪」这类问题一个入口 */
export function distribution(tracks = loadTracks()) {
  const out = {}
  for (const c of tracks.cards || []) {
    const key = `${CHANNEL_LABEL[c.channel] || c.channel}·${STATE_LABEL[c.state] || c.state}`
    out[key] = (out[key] || 0) + 1
  }
  return Object.fromEntries(Object.entries(out).sort((a, b) => b[1] - a[1]))
}
