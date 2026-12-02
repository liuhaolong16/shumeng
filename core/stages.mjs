/**
 * 小说线单一注册表（N-1036 P1）
 * ============================
 * 存在的理由：小说线原来散在 78 个 lib 模块、两套工具注册、十来个重叠检查器里。
 * 每加一个字段要改 5 个文件（normalize / 别名 / prompt / 门 / 文档），漏一个就「存了没用」。
 *
 * 🔴 铁律：**这里只放声明与交叉引用，不放实现**。
 *   - 字段：声明类型/档位/别名 → outline.mjs 据此归一化、chapter-brief 据此渲染
 *   - 交付物：声明 id/路径/生产者 → novel-deliverables 据此点缺
 *   - 阶段：声明 id/门/技能 → 面板与审计据此算「这一步还缺什么」
 *   判据本身的 check 函数仍留在 gates.mjs（改动面小、能逐条回滚）；
 *   本文件只登记 **门 id**，由 tools/novel-spec-audit.mjs 核对「登记的门真的存在」。
 *
 * 新增一个东西的标准动作：
 *   字段 → CHAPTER_FIELDS push 一条；交付物 → NOVEL_DELIVERABLES push 一条；
 *   阶段 → NOVEL_STAGES push 一条；判据 → gates.mjs 加门 + NOVEL_STAGE_GATES 里挂 id。
 * 之后跑 `node test/novel-spec.test.mjs` 与 `node tools/novel-spec-audit.mjs`。
 */

/* ─────────────────────────── 1. 章纲字段 ─────────────────────────── */

/**
 * 字段档位（决定「缺了算红还是算 warn」）：
 *   required  必备且一直必备（章号/标题/要点/三组 ID）
 *   gate      新书必备、旧书只 warn（MZX 那 6 个可机检字段）
 *   optional  有就存，没有不管（goal/conflict/turn/hook/thread/scenes/钩子链）
 */
export const FIELD_LEVELS = ['required', 'gate', 'optional']

/** 必备字段（旧书也要求） */
export const CHAPTER_REQUIRED_KEYS = [
  'no', 'title', 'summary', 'plantForeshadowIds', 'payoffForeshadowIds', 'castIds',
]

/** 节奏档位（pacing.kind） */
export const PACING_KINDS = ['升级', '喘息', '递进', '回落', '收束']

/**
 * 钩子类型（章末）——真源是 lib/hook-formulas.mjs 的 END_HOOK_TYPES。
 * 这里只放「中文/俗写 → id」的映射，不做第二份枚举（枚举改那里，这里跟着走）。
 * 2026-11-19 从 MZX 交付的 74 章反推：他们用「反转型/情感型/预告型/悬念型」，
 * 其中「预告型」是我们原来没有的第 5 型（已补进 END_HOOK_TYPES 的 teaser）。
 */
export const HOOK_KIND_ALIASES = {
  悬念: 'suspense', 悬念型: 'suspense', 悬念截断: 'suspense',
  反转: 'twist', 反转型: 'twist', 反转截断: 'twist', 反转型截断: 'twist',
  情感: 'emotion', 情感型: 'emotion', 情绪: 'emotion', 情绪型: 'emotion', 情绪截断: 'emotion',
  互动: 'interactive', 互动型: 'interactive', 互动截断: 'interactive',
  预告: 'teaser', 预告型: 'teaser', 预告截断: 'teaser', 节目单: 'teaser',
}

/** 中文/俗写 → hookKind id；认不出返回原串（交给门去判红，不静默丢） */
export function normalizeHookKind(raw) {
  const s = String(raw ?? '').trim()
  if (!s) return ''
  if (HOOK_KIND_ALIASES[s]) return HOOK_KIND_ALIASES[s]
  const lower = s.toLowerCase()
  if (HOOK_KIND_ALIASES[lower]) return HOOK_KIND_ALIASES[lower]
  return s
}

/**
 * 章粒度档位（2026-11-19 吸收 MZX 的 74 章 × 2500–3600 字）。
 * 注意：**不改** `lib/chapter-target.mjs` 的 `defaultChapterChars`（中/长/超长 → 5000 有测试钉住）；
 * 这里只是"某平台推荐档"，由调用方显式选用。
 */
export const CHAPTER_LEN_PRESETS = [
  { id: 'tomato-long', label: '番茄长篇·短章', per: [2500, 3600], fallback: 3000, platform: 'fanqie' },
  { id: 'general-long', label: '通用长篇', per: [4000, 6000], fallback: 5000, platform: '' },
  { id: 'short-story', label: '短故事', per: [1200, 2000], fallback: 1500, platform: '' },
]

/** 按平台挑章粒度档；没有平台档就返回 null（调用方回落到按类型的默认值） */
export function chapterLenPreset(platform = '') {
  const p = String(platform || '').trim().toLowerCase()
  if (!p) return null
  return CHAPTER_LEN_PRESETS.find((x) => x.platform && x.platform === p) || null
}

/**
 * 章级字段表。键名即 JSON 键；alias 是中英宽容输入。
 * order 决定渲染进提示词与章节纲要表的先后。
 */
export const CHAPTER_FIELDS = {
  /* —— 已有：2026-11-09 批次加的可选结构字段（保持原样，level=optional） —— */
  goal: { type: 'string', level: 'optional', alias: '目标', order: 10, doc: '这一章主角要办成什么（一个具体结果）' },
  conflict: { type: 'string', level: 'optional', alias: '冲突', order: 11, doc: '谁挡着他、挡的方式' },
  turn: { type: 'string', level: 'optional', alias: '转折', order: 12, doc: '在哪里翻了一次' },
  hook: { type: 'string', level: 'optional', alias: '钩子', order: 13, doc: '章末把什么留到下一章' },
  thread: { type: 'string', level: 'optional', alias: '线', order: 14, doc: '这一章推进哪条线' },
  scenes: { type: 'stringArray', level: 'optional', alias: '场景', order: 15, doc: '本章场景名（数组/顿号分隔），供场景一致性门用' },
  actId: { type: 'string', level: 'optional', alias: '卷', order: 16, doc: '所属卷 id' },
  hookId: { type: 'string', level: 'optional', alias: '钩子ID', order: 17, doc: '钩子链 id（hook-chain 维护）' },
  hookKind: {
    /* 2026-11-19（N-1038）：原来只是自由文本（'悬念/危机/反转…'）。
     * 现在挂到 hook-formulas 的 END_HOOK_TYPES 上：值必须是那 5 个 id 之一，
     * 中文写法（悬念/反转/情感/互动/预告）在归一化时映射成 id。
     * **没有新增字段**——`hookKind` 本来就是钩子类型，再开一个 `hookType` 就是重名。 */
    type: 'hookKind', level: 'optional', alias: '钩子型', order: 18,
    doc: '章末钩子类型（suspense/twist/emotion/interactive/teaser；中文亦可）',
  },
  hookPays: { type: 'string', level: 'optional', alias: '接住', order: 19, doc: '本章接住前面哪一章的钩子' },
  hookSetsUp: { type: 'string', level: 'optional', alias: '引出', order: 20, doc: '本章埋给后面哪一章' },
  /* beats 保持 string：2026-11-11 批次就是这么存的（String(v) 原样保留多句节拍），
   * 改成 stringArray 会让老书读写往返变型 —— 想数组化请等有 book 迁一次再改。 */
  beats: { type: 'string', level: 'optional', alias: '节拍', order: 21, doc: '场景节拍（动作链）' },
  hookAuto: { type: 'boolean', level: 'optional', alias: '钩子自动', order: 22, doc: '钩子是从 summary 末句猜的（猜的不拿来判自己）' },
  hookFrom: { type: 'string', level: 'optional', alias: '钩子来源', order: 23, doc: '钩子取自哪里' },

  /* —— 2026-11-19 MZX 吸收：6 个可机检字段（level=gate，新书必填、旧书 warn） —— */
  intensity: {
    type: 'int', level: 'gate', alias: '强度', order: 30, min: 1, max: 10,
    doc: '爽感/张力打分 1–10（数字，可做分布统计）',
  },
  words: {
    /* 2026-11-19（N-1044）：从 optional 升 gate —— 细纲文档表 2 把「字数」定为 100% 必填，
     * 因为它是派活预算（允许压 15%、不允许超），缺了就算不出该给多少篇幅。 */
    type: 'int', level: 'gate', alias: '字数', order: 30.5, min: 800, max: 8000,
    doc: '本章目标字数（变长章节奏用；不填则用全书的 wordsPerChapter）',
  },
  /* 2026-11-19（N-1044）：细纲 11 格里**唯一缺的那一格**。
   * 与 `scenes` 的区别：scenes 是场景名数组（供场景一致性门比对方位），
   * spaceTime 是「时间 / 天气 / 地点」三件套，用于正文开篇第一句的落点（C8 校验月份与天气）。
   * level 用 optional 而不是 gate：文档把时空定为「高频 ≥80%」而非每章必填，
   * 覆盖率交给 novel-outline-detail 门判，不塞进「每章必填」语义。 */
  spaceTime: {
    type: 'string', level: 'optional', alias: '时空', order: 29,
    doc: '时间，天气，地点；第二场景 —— 如「十月第二个周五，阴天，教室后墙光荣栏；傍晚走廊窗角」',
  },
  tension: {
    type: 'stringArray', level: 'gate', alias: '张力', order: 31, max: 3,
    doc: '三条对峙线，每条写「谁要什么 / 谁挡 / 代价」',
  },
  emotionArc: {
    type: 'stringArray', level: 'gate', alias: '情绪', order: 32, max: 4, sep: '→',
    doc: '情绪三段箭头，如「屈辱麻木→剧痛清醒→狂傲冷厉」',
  },
  boundary: {
    type: 'stringArray', level: 'gate', alias: '边界', order: 33, max: 6,
    doc: '本章**不写什么**（负面清单，防跑题）',
  },
  pacing: {
    type: 'pacing', level: 'gate', alias: '节奏', order: 34,
    doc: '本章定位 {kind: 升级|喘息|递进|回落|收束, next: 下一章应做什么}',
  },
  readerPayoff: {
    type: 'string', level: 'gate', alias: '读者收获', order: 35,
    doc: '读者视角的收获 + 未答问题（含问句，供钩子核对）',
  },
}

/** 派生：可选键清单（保持 outline.mjs 原导出名，外部引用不受影响） */
export const CHAPTER_OPTIONAL_KEYS = Object.keys(CHAPTER_FIELDS)
/** 派生：中文别名表 */
export const CHAPTER_KEY_ALIAS = Object.fromEntries(
  Object.entries(CHAPTER_FIELDS).filter(([, v]) => v.alias).map(([k, v]) => [k, v.alias]),
)
/** 派生：新书必备字段（gate 档） */
export const CHAPTER_GATE_FIELDS = Object.entries(CHAPTER_FIELDS)
  .filter(([, v]) => v.level === 'gate').map(([k]) => k)
/** 派生：按 order 排序的字段（渲染用） */
export const CHAPTER_FIELDS_ORDERED = Object.entries(CHAPTER_FIELDS)
  .sort((a, b) => (a[1].order || 999) - (b[1].order || 999))

/* ───────────────────── 1b. 细纲（N-1052）的阈值表 ───────────────────── */

/**
 * 三张阈值表（覆盖率 / 强度曲线 / 字数预算）的**定义搬到了 `lib/detail-rules.mjs`**。
 *
 * 为什么搬走：`lib/gates.mjs` 是热加载模块（HOT_LIBS），它 import 这个文件时命中的是
 * **宿主启动时缓存的旧版本** —— 给它加新导出会让热加载报
 * `does not provide an export named 'DETAIL_COVERAGE'`，运行中的门直接崩。
 * 新文件没有旧缓存，所以数据放新文件、这里只 re-export，对外接口一字不变。
 */
export { DETAIL_COVERAGE, INTENSITY_RULES, WORDS_BUDGET } from './detail-rules.mjs'

/* ─────────────────────────── 2. 阶段（工作流） ─────────────────────────── */

/**
 * 小说线六阶段 + 交付。`gate` 是必须过的门 id（可多个），`skill` 是这一步该读的技能。
 * 面板「小说状态条」与 audit 都读这张表。
 */
export const NOVEL_STAGES = [
  /* 2026-11-27 书梦：立项从「写设定」前面拆出来。
   * 产物 hitrate.json 是**准入卡**不是交付物；独立包用 sm-hitrate，宿主用 novel-hitrate-pass（同语义两个实现，各自有负控）。 */
  { id: 'pitch', name: '立项', order: 0.5, gate: ['novel-hitrate-pass'], skill: 'shumeng', artifact: 'hitrate.json' },
  { id: 'form', name: '创作设定', order: 1, gate: [], skill: null, artifact: 'form.json' },
  { id: 'worldbook', name: '世界书', order: 2, gate: ['novel-worldbook-complete'], skill: 'novel-craft', artifact: 'worldbook.json' },
  { id: 'characters', name: '角色卡', order: 3, gate: ['novel-charcard-fit'], skill: null, artifact: 'characters/*.json' },
  { id: 'relations', name: '关系图', order: 4, gate: ['novel-relation-graph-complete', 'novel-relation-conflict'], skill: null, artifact: 'relation_graph.json' },
  { id: 'foreshadow', name: '伏笔', order: 5, gate: ['novel-foreshadow-recycle'], skill: null, artifact: 'clues_foreshadow.json' },
  /* 2026-12-02（九步 v3）：线索链之后、大纲之前的**故事简介**。
   * 它由前四件（世界书/角色卡/关系图/线索链）推出，又是大纲唯一的全书坐标；
   * 口径：正文总字数 1/100 且 ≥500 字（净字数）。判据在 p9（shumeng budget），这里不重复注册。 */
  { id: 'synopsis', name: '故事简介', order: 5.5, gate: [], skill: 'novel-craft', artifact: 'synopsis.json' },
  { id: 'outline', name: '大纲', order: 6, gate: ['novel-outline-ratio', 'novel-acts-structure', 'novel-outline-fields', 'novel-hook-rotation'], skill: 'novel-craft', artifact: 'outline.json' },
  /* 2026-11-19（N-1044）：大纲之后、正文之前的**细纲**一层。
   * 它不产新文件 —— 细纲就是 outline.json 里 chapters[] 的强度/字数/时空/钩子/边界…用满
   * （再开第二个文件就是两份真相）。这一层的产物是**正文生成器的直接输入**，不是给人读的文档。 */
  { id: 'detail', name: '细纲', order: 6.5, gate: ['novel-outline-detail'], skill: 'novel-craft', artifact: 'outline.json（chapters[] 的强度/字数/时空/钩子/边界…）' },
  /* 2026-12-02（九步 v3）：细纲之后的**卷纲**与**章纲**。
   * 卷纲 = 本卷大纲（本卷正文 1/10，≥3000 字）+ 卷简介 500–1000 字 + 场景/人物/线索三标签；
   * 章纲 = 本章大纲（本章正文 1/5，≥500 字）+ 三标签。
   * 短篇（<8 万字且不分卷）跳过卷纲，由「细纲·本段」顶上 —— 记 skipped，不记 pass。 */
  { id: 'volume', name: '卷纲', order: 6.6, gate: [], skill: 'novel-craft', artifact: 'volumes/*.json' },
  { id: 'chapterplan', name: '章纲', order: 6.7, gate: [], skill: 'novel-craft', artifact: 'chapterplans/*.json' },
  { id: 'chapter', name: '写正文', order: 7, gate: ['novel-text-anchor', 'novel-text-relation-anchor', 'novel-timeline-anchor', 'novel-knowledge-fill', 'novel-state-ledger', 'novel-seam-bridge', 'novel-chapter-integrity', 'novel-chapter-duplicate', 'novel-prose-quality', 'novel-opening-score'], skill: 'novel-writing-skill', artifact: 'chapters/*.md' },
  { id: 'deliver', name: '交付', order: 8, gate: ['novel-deliverables'], skill: 'pagekin-novel-gates', artifact: 'exports/' },
]

/**
 * 阶段 → 「可执行推进步」的投影（2026-11-27：三份顺序表合一）
 * ============================================================
 * 之前有三份：本文件的 NOVEL_STAGES、`tools/aigc.mjs` 的 PIPELINE、`lib/auto-mode.mjs` 的 PAUSE_POINTS。
 * 三份各写一遍 → 加阶段必漏一处。现在**只在这里写映射**，两个消费者都从本表派生：
 *   - `pipelineStages()` → CLI 编排的六步（有产物、可执行、顺序即依赖）
 *   - `pauseStages()`    → 全自动模式的暂停点（六步里需要人确认的那几步）
 *
 * 为什么 `step: null` 的也算阶段却不进流水线：**立项 / 设定 / 细纲是「检查与准入」**，
 * 不产新文件、也不该占一个可执行步（pitch 的产物 hitrate.json 是准入卡，不是交付物）。
 * 面板按 NOVEL_STAGES 展示 10 个阶段，CLI 按 pipelineStages() 推 6 步——粒度不同，真相一份。
 */
export const STAGE_PIPELINE = {
  pitch: { step: null, key: 'pitch', presentKey: 'hitrate', kind: 'boolean' },
  form: { step: null, key: 'form', presentKey: 'form', kind: 'boolean' },
  worldbook: { step: 1, key: 'worldbook', presentKey: 'worldbook', kind: 'boolean', pause: true, pauseId: 'worldbook', pauseLabel: '世界书' },
  characters: { step: 2, key: 'characters', presentKey: 'characters', kind: 'count', pause: true, pauseId: 'characters', pauseLabel: '角色卡' },
  relations: { step: 3, key: 'relation', presentKey: 'relationGraph', kind: 'boolean', pause: true, pauseId: 'relations', pauseLabel: '角色关系图' },
  foreshadow: { step: 4, key: 'foreshadow', presentKey: 'cluesStructured', kind: 'boolean', pause: true, pauseId: 'foreshadow', pauseLabel: '线索链 + 伏笔' },
  synopsis: { step: 5, key: 'synopsis', presentKey: 'synopsisStructured', kind: 'boolean', pause: true, pauseId: 'synopsis', pauseLabel: '故事简介' },
  outline: { step: 6, key: 'outline', presentKey: 'outlineStructured', kind: 'boolean', pause: true, pauseId: 'outline', pauseLabel: '大纲' },
  detail: { step: null, key: 'detail', presentKey: 'outlineStructured', kind: 'boolean' },
  volume: { step: 7, key: 'volume', presentKey: 'volumesStructured', kind: 'count', pause: true, pauseId: 'volume', pauseLabel: '卷纲' },
  chapterplan: { step: 8, key: 'chapterplan', presentKey: 'chapterplansStructured', kind: 'count', pause: true, pauseId: 'chapterplan', pauseLabel: '章纲' },
  chapter: { step: 9, key: 'chapters', presentKey: 'chapters', kind: 'count', pause: true, pauseId: 'chapter1', pauseLabel: '正文首章' },
  deliver: { step: null, key: 'deliver', presentKey: 'exportFiles', kind: 'count' },
}

/** CLI 编排的推进步（有产物、按依赖排序） */
export function pipelineStages() {
  return NOVEL_STAGES
    .filter((s) => STAGE_PIPELINE[s.id] && Number.isInteger(STAGE_PIPELINE[s.id].step))
    .slice()
    .sort((a, b) => STAGE_PIPELINE[a.id].step - STAGE_PIPELINE[b.id].step)
    .map((s) => ({
      step: STAGE_PIPELINE[s.id].step,
      key: STAGE_PIPELINE[s.id].key,
      presentKey: STAGE_PIPELINE[s.id].presentKey,
      kind: STAGE_PIPELINE[s.id].kind,
      label: s.name,
      stage: s.id,
      gate: (s.gate || [])[0] || '',
      artifact: s.artifact,
    }))
}

/** 全自动模式的暂停点（只取六步里需要人确认的） */
export function pauseStages() {
  return NOVEL_STAGES
    .filter((s) => STAGE_PIPELINE[s.id] && STAGE_PIPELINE[s.id].pause)
    .slice()
    .sort((a, b) => STAGE_PIPELINE[a.id].step - STAGE_PIPELINE[b.id].step)
    .map((s) => ({
      id: STAGE_PIPELINE[s.id].pauseId,
      label: STAGE_PIPELINE[s.id].pauseLabel,
      kind: 'step',
      step: STAGE_PIPELINE[s.id].step,
      stage: s.id,
    }))
}

/** 每个阶段的「下一步该做什么」——面板与交接账本共用一句话 */
export const STAGE_NEXT = {
  pitch: '先算立项卡：aigc_shumeng action=hitrate（独立跑 node skills/shumeng/bin/shumeng.mjs hitrate）；<75 不许进正文',
  form: '先定形态：aigc_form_write 写 form.json',
  worldbook: 'aigc_worldbook_write 落八大模块（≥3000 中文字、关键场景 ≥3）',
  characters: 'aigc_charcard_write 至少 2 张卡（主+次）',
  relations: 'aigc_relation_write（nodes 自动、只给 edges）',
  foreshadow: 'aigc_foreshadow_write（每条带 plantedAt + plannedPayoffAt）',
  outline: 'aigc_outline_write（每章 6 个 gate 字段 + 三组 ID）',
  detail: 'aigc_novel_detail action=plan 按弧（6–8 章）出细纲：先定这一弧的强度曲线，再逐章填其余字段',
  chapter: 'aigc_chapter_generate 逐章写，写完跑 aigc_gate_run',
  deliver: 'aigc_novel_deliver build（四件套）',
}

/* ─────────────────────────── 3. 交付物（四件套） ─────────────────────────── */

export const NOVEL_DELIVERABLES = {
  text: {
    id: 'text', name: '正文', required: true, producer: 'aigc_chapter_write',
    path: 'chapters/chNNN.md', check: 'words',
  },
  engineeringDoc: {
    id: 'engineeringDoc', name: '创作工程文档', required: true, producer: 'aigc_novel_deliver',
    path: 'exports/<书>_创作工程文档.md', check: 'docx-headings',
    note: '人读镜像（12 节 + 逐章纲要）；设定版 .docx 另走 aigc_export_novel_doc 的旧通道',
  },
  selfCheck: {
    id: 'selfCheck', name: '自检报告', required: true, producer: 'aigc_novel_deliver',
    path: 'exports/<书>_自检报告.md', check: 'nonempty',
  },
  overcheck: {
    id: 'overcheck', name: '过检版', required: false, producer: 'aigc_novel_overcheck',
    path: 'text/overcheck/chNNN.md', check: 'guardrail',
    note: '仅在用户显式 confirm 时产出；原稿不动；头部带用途声明',
  },
}

/* ─────────────────────────── 4. 判据登记（只登记 id，不写实现） ─────────────────────────── */

/**
 * 小说域判据清单。实现仍在 lib/gates.mjs（逐条可回滚），这里只做**登记与归属**，
 * 让 audit 能回答：「这条门属于哪个阶段 / 有没有人用 / 有没有登记」。
 * level: red = 可直接判红；warn = 只提醒；defer  = 存量豁免后只记账。
 */
export const NOVEL_RULES = [
  /* 2026-11-27（书梦）：三条新门。实现唯一在 skills/shumeng/core/，插件只读盘分级。 */
  { id: 'novel-hitrate-pass', stage: 'pitch', level: 'red', since: '2026-11-27' },
  { id: 'novel-opening-score', stage: 'chapter', level: 'red', since: '2026-11-27' },
  { id: 'novel-hook-rotation', stage: 'outline', level: 'red', since: '2026-11-27' },
  { id: 'novel-worldbook-complete', stage: 'worldbook', level: 'red' },
  { id: 'novel-charcard-fit', stage: 'characters', level: 'red' },
  { id: 'novel-relation-graph-complete', stage: 'relations', level: 'red' },
  { id: 'novel-relation-conflict', stage: 'relations', level: 'red' },
  { id: 'novel-foreshadow-recycle', stage: 'foreshadow', level: 'red' },
  { id: 'novel-outline-ratio', stage: 'outline', level: 'red' },
  { id: 'novel-acts-structure', stage: 'outline', level: 'red' },
  { id: 'novel-outline-fields', stage: 'outline', level: 'red', since: '2026-11-19' },
  /* 2026-11-19（N-1044）：细纲的全书级分布（覆盖率 / 强度曲线 / 字数预算）。
   * 与 novel-outline-fields 分工：那条判**单章取值合法**，这条判**全书分布合理**。 */
  { id: 'novel-outline-detail', stage: 'detail', level: 'red', since: '2026-11-19' },
  { id: 'novel-text-anchor', stage: 'chapter', level: 'red' },
  { id: 'novel-text-relation-anchor', stage: 'chapter', level: 'red' },
  { id: 'novel-timeline-anchor', stage: 'chapter', level: 'red' },
  { id: 'novel-knowledge-fill', stage: 'chapter', level: 'red' },
  { id: 'novel-state-ledger', stage: 'chapter', level: 'red' },
  { id: 'novel-seam-bridge', stage: 'chapter', level: 'red' },
  { id: 'novel-chapter-integrity', stage: 'chapter', level: 'red' },
  { id: 'novel-chapter-duplicate', stage: 'chapter', level: 'red' },
  { id: 'novel-prose-quality', stage: 'chapter', level: 'red' },
  { id: 'novel-style-fit', stage: 'chapter', level: 'warn' },
  { id: 'novel-para-flow', stage: 'chapter', level: 'warn' },
  { id: 'novel-org-naming', stage: 'chapter', level: 'warn' },
  /* 注意：**没有** novel-brief-wiring 这条门。
   * 「字段有没有真的进提示词」是代码接线问题，用 test/novel-chapter-fields.test.mjs 第 [6][7] 节证明
   * （真跑 buildChapterBrief + renderBrief，并做「清掉字段就必须消失」的负控）。
   * 做成运行时门的话，它得扫源码，打包后路径不稳，反而会假绿。 */
  { id: 'novel-deliverables', stage: 'deliver', level: 'red', since: '2026-11-19' },
]

/* ─────────────────────────── 5. 一致性自检（纯函数） ─────────────────────────── */

/**
 * 注册表自身的内部一致性（不碰磁盘）。
 * 返回 { ok, errors[] }，供 test 与 audit 共用。
 */
export function validateNovelSpec(spec = null) {
  const S = spec || { CHAPTER_FIELDS, NOVEL_STAGES, NOVEL_RULES, NOVEL_DELIVERABLES, PACING_KINDS }
  const fields = S.CHAPTER_FIELDS || {}
  const stages = S.NOVEL_STAGES || []
  const rules = S.NOVEL_RULES || []
  const deliverables = S.NOVEL_DELIVERABLES || {}
  const errors = []
  const ids = new Set()
  for (const [k, f] of Object.entries(fields)) {
    if (!FIELD_LEVELS.includes(f.level)) errors.push(`字段 ${k} 的 level 非法：${f.level}`)
    if (!Number.isFinite(f.order)) errors.push(`字段 ${k} 缺 order`)
    if (ids.has(f.order)) errors.push(`字段 ${k} 的 order 重复：${f.order}`)
    ids.add(f.order)
    if (f.type === 'pacing' && !Array.isArray(S.PACING_KINDS)) errors.push('PACING_KINDS 必须是数组')
  }
  for (const s of stages) {
    if (!s.id || !s.name) errors.push(`阶段缺 id/name：${JSON.stringify(s)}`)
  }
  const stageIds = new Set(stages.map((s) => s.id))
  for (const r of rules) {
    if (!stageIds.has(r.stage)) errors.push(`判据 ${r.id} 的 stage 不存在：${r.stage}`)
    if (!['red', 'warn', 'defer'].includes(r.level)) errors.push(`判据 ${r.id} 的 level 非法：${r.level}`)
    if (!stages.some((s) => (s.gate || []).includes(r.id)) && r.level === 'red') {
      errors.push(`判据 ${r.id} 是红门但没挂到任何阶段的 gate 上（面板会漏报）`)
    }
  }
  for (const d of Object.values(deliverables)) {
    if (!d.path) errors.push(`交付物 ${d.id} 缺 path`)
    if (!d.producer) errors.push(`交付物 ${d.id} 缺 producer`)
  }
  return { ok: errors.length === 0, errors }
}

/** 面板/文档用：把一段章节数据渲染成 11 字段中文块（MZX 风格） */
export function renderChapterFields(c = {}) {
  const L = []
  const num = Number(c.intensity)
  if (Number.isFinite(num)) L.push('强度：' + num)
  const w = Number(c.words)
  if (Number.isFinite(w) && w > 0) L.push('字数：' + Math.floor(w))
  const push = (label, v) => { if (v !== undefined && v !== null && String(v).trim()) L.push(label + '：' + String(v).trim()) }
  push('核心', c.summary)
  push('时空', c.spaceTime)
  if (Array.isArray(c.tension) && c.tension.length) L.push('张力：' + c.tension.join('｜'))
  if (Array.isArray(c.emotionArc) && c.emotionArc.length) L.push('情绪：' + c.emotionArc.join('→'))
  push('钩子', c.hook)
  const plant = (c.plantForeshadowIds || []).join('、') || '无'
  const payoff = (c.payoffForeshadowIds || []).join('、') || '无'
  L.push('伏笔：[埋：' + plant + ']｜[收：' + payoff + ']')
  if (Array.isArray(c.boundary) && c.boundary.length) L.push('边界：' + c.boundary.join('；'))
  if (c.pacing && c.pacing.kind) L.push('节奏：' + c.pacing.kind + (c.pacing.next ? '，下一章应：' + c.pacing.next : ''))
  push('读者收获', c.readerPayoff)
  return L.join('\n')
}

/** 注册表摘要（面板/文档/交接账本共用一段） */
export function novelSpecSummary() {
  return {
    fields: Object.keys(CHAPTER_FIELDS).length,
    gateFields: CHAPTER_GATE_FIELDS.length,
    stages: NOVEL_STAGES.length,
    rules: NOVEL_RULES.length,
    deliverables: Object.keys(NOVEL_DELIVERABLES).length,
  }
}
