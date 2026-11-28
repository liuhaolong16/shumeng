/**
 * 细纲层的**纯数据阈值表**（N-1052）
 * ================================
 * 为什么单独一个文件：`lib/gates.mjs` 是 **热加载模块**（HOT_LIBS），
 * 它 `import` 的是一个**已被 ESM 缓存的旧模块**时会拿不到新加导出 ——
 * 实测报 `does not provide an export named 'DETAIL_COVERAGE'`，
 * 而 `novel-spec.mjs` 早在宿主启动时就被缓存了，给它加新导出等于给宿主埋雷。
 *
 * **新文件没有旧缓存**，所以把这三张表放这里，gates 热加载后一定能读到。
 * `novel-spec.mjs` 仍 re-export 这三个名字，对外接口不变（detail-outline / 测试照旧）。
 *
 * 阈值来源：MZX 交付 74 章实测下探留出余量（见 docs/细纲层-落地说明.md）。
 */

/**
 * 细纲 11 格的**覆盖率下限**（不是「每章必填」）。
 * 实测：强度/字数 100%、节奏 88%、时空 81%、读者收获 78%、情绪 73%、
 * 钩子 39%、边界 32%、张力 27%、伏笔 20%、核心 5%。
 *
 * ⚠️ 覆盖率本身就是规格：钩子与边界**不许**强制每章都填 ——
 * 74 章每章都装钩子，读者到真正转折处就脱敏了。所以判「够不够」，不判「齐不齐」。
 */
export const DETAIL_COVERAGE = {
  节奏: { key: 'pacing', min: 0.85 },
  时空: { key: 'spaceTime', min: 0.80 },
  读者收获: { key: 'readerPayoff', min: 0.75 },
  情绪: { key: 'emotionArc', min: 0.70 },
  钩子: { key: 'hook', min: 0.35 },
  边界: { key: 'boundary', min: 0.30 },
  张力: { key: 'tension', min: 0.25 },
  伏笔: { key: 'plantForeshadowIds', min: 0.18 },
  核心: { key: 'summary', min: 0.05 },
}

/**
 * 强度曲线的三条硬规则。
 * 强度是这一章在全书响度曲线上的**位置**，不是这一章好不好看；
 * 所以必须成波，且先定曲线再填其余字段（顺序反了会得到「每章都不错、全书没起伏」）。
 */
export const INTENSITY_RULES = {
  peakMin: 9,        // ≥ 这个值算「峰」
  valleyMax: 5,      // ≤ 这个值算「谷」
  peaksPerAct: 2,    // 每卷至少两处峰
  tenPerBook: 2,     // 全书 10 分最多两处（多一处峰就不值钱）
  sameRunMax: 2,     // 卷内**不得连续三章同分**（连着 3 章同分 → 曲线变平）
  actMeanMin: 6,     // 整卷均值不得低于 6（防止后半程整体泄气）
}

/**
 * 字数预算：细纲合计不超过定版 112%，单章允许压 15%、不允许超。
 * 实测兑现率 85%（计划 224,000 → 实际落稿 190,239）；
 * 要求「必须写满」只会把水分挤进正文。
 */
export const WORDS_BUDGET = {
  totalRatioMax: 1.12,
  chapterDownRatio: 0.15,
}
