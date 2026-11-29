/**
 * 书梦 · 档位解析（license tiers）
 * ============================================================
 * 收费方式：**上架技能商店，由平台代收**。所以本地只做两件事：
 *   ① 解析出当前是哪一档（env > 包内标记文件 > 默认 free）；
 *   ② 把这一档"多了什么能力"显形给用户看（`doctor` 打印）。
 *
 * 纪律（写在这里防止后来人加"网络校验"）：
 *   · **不联网**：不发请求、不校验授权服务器、不检查更新；
 *   · **不硬锁**：free 档不阉割判据；缺标记一律按 free，不报错；
 *   · **不写系统位置**：只读包内 `LICENSE-STORE` 与 `SHUMENG_TIER`，不碰注册表/用户目录。
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
export const TIERS_FILE = path.join(HERE, '..', 'data', 'license-tiers.json')
export const STORE_MARKER = path.join(HERE, '..', 'LICENSE-STORE')

export function loadTiers(file = TIERS_FILE) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch {
    return null
  }
}

/**
 * 解析当前档位。
 * @param {{env?:object, marker?:string}} [o] 可注入，便于测试
 */
export function resolveTier(o = {}) {
  const env = o.env || process.env
  const marker = o.marker || STORE_MARKER
  const tiers = loadTiers(o.tiersFile)
  const known = tiers ? Object.keys(tiers.tiers) : ['free', 'store']

  const fromEnv = String(env.SHUMENG_TIER || '').trim().toLowerCase()
  if (fromEnv && known.includes(fromEnv)) {
    return { tier: fromEnv, via: 'env:SHUMENG_TIER', known, hardLock: false }
  }
  if (fs.existsSync(marker)) {
    return { tier: 'store', via: 'file:LICENSE-STORE', known, hardLock: false }
  }
  return { tier: 'free', via: 'default', known, hardLock: false }
}

/** 给 doctor 用的一行摘要（不联网、不判断是否付费合法） */
export function describeTier(o = {}) {
  const r = resolveTier(o)
  const tiers = loadTiers(o.tiersFile)
  const t = tiers && tiers.tiers ? tiers.tiers[r.tier] : null
  return {
    ...r,
    name: t ? t.name : r.tier,
    covers: t ? t.covers.length : 0,
    network: false,
    // 口径单一出处：档位表 resolution.note，不在代码里第二次写一遍商业描述
    note: (tiers && tiers.resolution && tiers.resolution.note) || '两档判据能力一致，缺标记按 free',
  }
}
