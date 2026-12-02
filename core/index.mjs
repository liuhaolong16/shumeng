/**
 * 书梦 · 核心出口（barrel）
 * ============================================================
 * 对外只暴露这一层：宿主（CLI / 插件 / 别的语言移植）都从这里拿能力，
 * 不要直接 import 内部文件，否则改目录结构就是破坏性变更。
 *
 * 纪律：本文件**只做 re-export，不写实现**。
 * 命名冲突的地方显式别名（例如 platforms 与 prose-meter 都有 RULES）。
 */

export const CORE_VERSION = '0.6.3'

/* ── 阶段机 / 字段注册表 ── */
export {
  NOVEL_STAGES,
  NOVEL_RULES,
  NOVEL_DELIVERABLES,
  STAGE_NEXT,
  STAGE_PIPELINE,
  pipelineStages,
  pauseStages,
  CHAPTER_FIELDS,
  CHAPTER_FIELDS_ORDERED,
  CHAPTER_GATE_FIELDS,
  CHAPTER_KEY_ALIAS,
  CHAPTER_LEN_PRESETS,
  CHAPTER_OPTIONAL_KEYS,
  CHAPTER_REQUIRED_KEYS,
  FIELD_LEVELS,
  HOOK_KIND_ALIASES,
  PACING_KINDS,
  chapterLenPreset,
  normalizeHookKind,
  novelSpecSummary,
  renderChapterFields,
  validateNovelSpec,
} from './stages.mjs'

/* ── 钩子：规范 5 型 + 选型 ── */
export {
  END_HOOK_TYPES,
  HOOK_TYPES,
  PLATFORM_HOOKS,
  checkHookPlan,
  listHookTypes,
  pickHookTypes,
} from './hooks.mjs'

/* ── 钩子库 / 金手指库 ── */
export {
  ENDING_HOOKS,
  GOLDFINGERS,
  GOLDFINGER_ELEMENTS,
  OPENING_HOOKS,
  buildGoldfingerBlock,
  buildHookBlock,
  checkGoldfinger,
} from './hook-library.mjs'

/* ── 网文平台参数（创作口径的唯一真源） ── */
export {
  NOVEL_PLATFORMS,
  OPENINGS,
  PLATFORM_IDS,
  RULES as PLATFORM_RULES,
  buildNovelPlatformBlock,
  checkNovelPlatform,
  detectOpening,
  pickOpening,
} from './platforms.mjs'

/* ── AI 味指数（0–10，十二项） ── */
export { AI_METRICS, aiIndex, measureAiMetrics } from './metrics/ai-index.mjs'

/* ── 文面质检（必删词 / 句式 / 分级） ── */
export {
  HUMAN_REVIEW,
  PROSE_RULES,
  X_NEVER_CHANGE,
  ZERO_FREQ,
  checkProse,
  checkProseWithStyle,
  isInDialogue,
  listProseRules,
} from './metrics/prose-qc.mjs'

/* ── 爽点节拍 ── */
export { ARC_SIGNALS, BEAT_SIGNALS, checkPleasureBeats, shouldHavePayoff } from './beats.mjs'

/* ── 词句与段落度量 ── */
export {
  COURSE_THRESHOLDS,
  RULES as METER_RULES,
  THRESHOLDS,
  buildProseMeterBlock,
  matchEmotionNarration,
  meterChapterFile,
  meterProblems,
  meterProse,
  splitParagraphs,
  splitSentences,
  stripChapterMeta,
} from './prose-meter.mjs'

/* ── 立项命中率（15 维 / 否决与天花板 / 势能） ── */
export {
  loadHitrateModel,
  validateModel,
  assessApplicability,
  scoreHitrate,
  checkMomentum,
} from './hitrate.mjs'

/* ── 开篇验收（四窗口 / 100 分卡 / 12 类低留存） ── */
export {
  stripMeta,
  head,
  checkWindows,
  detectLowRetention,
  LOW_RETENTION,
  OPENING_MODULES,
  scoreOpening,
} from './opening.mjs'

/* ── 爽点导演板（写前填空器：四幕 + 六块章型积木 + 断章三选一） ── */
export {
  ACTS as BEAT_ACTS,
  BOARD_BLOCKS,
  SELF_CHECK as BEAT_SELF_CHECK,
  buildBeatBoard,
  checkBeatBoard,
  pickHookCandidates,
  renderBeatBoard,
} from './beat-board.mjs'

/* ── 开篇 5 维摘要（既有 8 分项的投影，不新造分） ── */
export { BRIEF_DIMS, briefOpening, renderBrief } from './opening-brief.mjs'

/* 0.4.1：进度看板（长期跟进这一段；只产文件，跨会话记忆归宿主） */
export {
  PROGRESS_SCHEMA,
  REVIEW_ITEMS,
  ABSENT_SPAN_DEFAULT,
  stripMarkup,
  pureCount,
  buildProgressBoard,
  renderProgressMarkdown,
} from './progress-board.mjs'

/* 0.4.2：族谱与跨代校验（亲属边 → 世代分层 + 四条跨代判据） */
export {
  LINEAGE_SCHEMA,
  PARENT_UP,
  PARENT_DOWN,
  SPOUSE,
  KIN_OTHER,
  buildLineage,
  renderLineageMermaid,
  renderLineageMarkdown,
} from './lineage.mjs'

/* ── 风格法则包（六个口吻的必做/禁做；只引用 profile 名，不复制阈值） ── */
export {
  REQUIRED_PACKS as STYLE_REQUIRED_PACKS,
  OWNERS as STYLE_OWNERS,
  checkStylePack,
  checkStylePacks,
  loadProfileIds,
  loadStylePacks,
  pickPacks,
  buildStyleBlock,
} from './style-pack.mjs'

/* ── 派生索引库（不是第二真相；删掉不丢信息） ── */
export {
  INDEX_DIR,
  JSON_FILE,
  SQLITE_FILE,
  probeSqlite,
  buildIndex,
  serializeIndex,
  queryIndex,
  indexStats,
  collectBooks,
  rebuildIndex,
  readIndex,
  isStale,
  sqlQuery,
} from './db.mjs'

/* ── 数据诊断（只出建议，不判红） ── */
export {
  loadDiagnosisConfig,
  ALIASES,
  parseNumber,
  normalizeMetrics,
  stageOf,
  tierOf,
  diagnose,
} from './diagnose.mjs'

/* ── 赛道雷达（男 14 / 女 9） ── */
export {
  loadTracks,
  STATES,
  STATE_LABEL,
  CHANNEL_LABEL,
  freshness,
  listTracks,
  getTrack,
  pickTrack,
  renderTrack,
  distribution,
} from './tracks.mjs'

/* ── 门引擎（四态 + 负控 + 一票否决） ── */
export {
  GATE_STATES,
  VETO_RULES,
  normalizeResult,
  defineGate,
  createGateSet,
  runGates,
  auditFalsifiable,
  checkVetoes,
} from './gate.mjs'

/* ── 内置门集合（结构性判据，随包发布） ── */
export { SHUMENG_GATES, buildShumengGateSet, runShumengGates } from './gates.mjs'

/* ── 2026-11-27 吸收 fiction-polish-distill 的三项方法（只吸收思想，未收录原文） ── */
export { loadTraceLayers, splitDialogue, traceLayers, topFixes } from './trace-layers.mjs'
export { REVIEW_KINDS, runReview, reviewSummary } from './review-arena.mjs'
export { trackEntities, breakLines } from './entities.mjs'

/* ── 2026-11-29 工业化：技能体检量表（确定性 JSON，判不了的显式 null） ── */
export { measureSkill, measureFile, parseDescription, stableStringify } from './measure.mjs'

/* ── 2026-11-29 文体门：把「Skill 越写越蠢」的判据做成可失败检查 ── */
export { lintSkill, LINT_LIMITS, TEXTBOOK_WORDS } from './skill-lint.mjs'

/* ── 2026-11-29 商店档位（只解析与显示，不联网不硬锁） ── */
export { loadTiers, resolveTier, describeTier, TIERS_FILE, STORE_MARKER } from './license.mjs'

/* ── 小说线 v2：九步引擎（建立在 v1 阶段机之上，不替换既有门/钩子/平台/诊断） ── */
export {
  FIVE_BASE, BUDGET_RATIO, BUDGET_FLOOR, VOLUME_SYNOPSIS_RANGE,
  SHORT_STORY_LIMIT, EPIC_CHARS, EPIC_VOLUMES, TAG_FIELDS, STAGES9, NINE,
  stageById, stageOrder, pickWorkflow, countText, budgetFor, budgetBoard,
  readBookArtifacts, bookScale, checkPipelineBook, renderPipeline,
} from './pipeline9.mjs'
export { PACK_BUDGET, SLOT_RULES, buildPack, renderPack, buildTagIndex } from './context-router.mjs'
export {
  PLAN_ITEMS, PLAN_COVERAGE, PLAN_MAX_QUESTIONS,
  extractPlan, mergePlan, renderProjectPlan, checkPlanGate,
} from './planning.mjs'
export {
  REVIEW_KINDS as V2_REVIEW_KINDS,
  REVIEW_INJECT as V2_REVIEW_INJECT,
  REVIEW_FORBID as V2_REVIEW_FORBID,
  REVIEW_QUESTIONS as V2_REVIEW_QUESTIONS,
  buildReviewContract, renderReviewPrompt, reviewLoopState,
} from './review-contract.mjs'
export {
  MODES, buildRunbook, nextAction, renderRunbook, dispatchHint,
} from './orchestration.mjs'

/* 0.6.0：自由度预算 / 进度状态 / 审查执行器（v3 补的三件） */
export {
  AUTONOMY_RATIO,
  AUTONOMY_FLOOR,
  AUTONOMY_SCOPE,
  HARD_SLOTS,
  autonomyChars,
  renderAutonomyBlock,
  checkAutonomyPack,
} from './autonomy.mjs'
export { STATE_FILE, STATE_SCHEMA, STATE_LINE_MAX, statePath, readState, writeState, renderStateLine } from './pipeline-state.mjs'
export {
  REVIEW_SCHEMA,
  REVIEW_KINDS_P9,
  REVIEW_LOOP_LIMITS,
  KIND_META,
  VERDICTS,
  nextReviewAction,
  parseReviewReply,
  applyReviewResult,
  renderDispatch,
} from './review-runner.mjs'

/* 0.6.1：事件级大纲（吸收 StoryWriter 的事件↔事件关系机制，只取机制不引依赖） */
export {
  EVENT_SCHEMA,
  EVENT_ID_RE,
  eventEdges,
  buildEventGraph,
  contextForEvent,
  renderEventGraph,
} from './event-graph.mjs'
