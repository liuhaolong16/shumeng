---
name: shumeng-en
display_name: "ShuMeng · Chinese Web Novel Engine"
description: "English mirror of SKILL.md for npm consumers. Use when working on Chinese long-form web fiction: new-book setup, premise and title scoring, outlines and chapter specs, character cards, worldbooks, foreshadowing ledgers, drafting and continuation, de-AI-tone revision, per-chapter beat boarding with ending-hook candidates, style rule packs, golden-three-chapters acceptance, and retention-drop diagnosis. Covers a 15-dimension hit-rate model (Fanqie / Qimao / Qidian / Jinjiang platform profiles), a four-window 100-point opening scorecard with a five-dimension summary, a four-act beat board over six chapter archetypes, six style rule packs (de-AI tone, Fanqie fast pace, Qidian texture, battle hype, live dialogue, villain pressure), six continuity ledgers, red/blue adversarial review, layered AI-trace detection, and an 11-metric root-cause tree. Falsifiable gates, offline-first, zero runtime dependencies, no model calls inside this package. Not for storyboarding, cover art, image/video generation, PPT/doc layout, or academic writing."
version: 0.6.4
author: "liuhaolong16"
license: MIT
---

# ShuMeng · Chinese Web Novel Engine

> Score before writing. Accept the opening before continuing. Keep ledgers during serialization. Locate the fault when readership drops.

This file is the **English orientation mirror**. The authoritative Chinese instruction set is `SKILL.md`.
All thresholds live in `data/*.json`; all gates are implemented once in `core/`; the CLI is `bin/shumeng.mjs`.

> **Distribution scope**: this mirror ships in the GitHub repository and the npm tarball for developers.
> It is **not shipped in the store package** (`dist/shumeng-<version>.zip`) — the store package carries
> `SKILL.md` only. Do not look for `SKILL.en.md` inside an uploaded skill package.

## When to use

- Evaluating whether a premise is worth writing; naming, blurb, tags.
- Outlines, volume plans, chapter specs, character cards, worldbooks, foreshadowing ledgers.
- Drafting / continuing chapters, revision, de-AI-tone editing, pre-submission QA.
- Diagnosing retention drops, rescue decisions, whether to start a new book.

## When not to use

- Storyboarding, shot design, image/video generation (a different skill).
- Cover art, layout, PPT/document production.
- Academic, journalistic, or ad copywriting.

## Quick start (zero dependencies, Node >= 20.11)

```bash
node bin/shumeng.mjs doctor
node bin/shumeng.mjs hitrate --root examples/weak
node bin/shumeng.mjs opening --root examples/good
node bin/shumeng.mjs check    --root examples/good
node bin/shumeng.mjs trace    chapters/ch003.md
node bin/shumeng.mjs diagnose --root examples/good
node bin/shumeng.mjs lint
```

## Non-negotiables

1. No `hitrate.json` for a new book → do not start drafting.
2. Opening below the acceptance line and unfixed → do not continue.
3. A content gate can only be confirmed by a human, never by self-assessment.
4. `skipped` / `manual` / `pass:null` are **not** passes; they mean "not judged".

## Data contract

A book directory contains `form.json`, `hitrate.json`, `worldbook.json`, `characters/*.json`,
`relation_graph.json`, `clues_foreshadow.json`, `outline.json`, `chapters/chNNN.md`,
`story-ledger.json`, and optionally `metrics.json`. Missing inputs surface as `skipped`, never guessed.

## Verification

Run these from the repository root (they are deterministic and need no network):

```bash
node bin/shumeng.mjs doctor    # expect ok:true, version == package.json version
node bin/shumeng.mjs lint      # expect no C-grade blocker
npm test                       # expect 0 fail
npm run release:check          # field-level gate; FAIL blocks publishing
```

`doctor` prints `version`, `coreVersion`, the license tier and the public-domain corpus count.
If any command exits non-zero, do not publish. See `PUBLISHING.md` for the full release checklist
and `COMMERCIAL.md` for what the optional paid tier does and does not add.

## License

MIT for code and documents. Third-party attributions: `NOTICE.md`.
Style-corpus samples: `data/style-corpus/NOTICE.md` (4 public-domain texts only; no licensed excerpts are distributed).
