---
name: shumeng-en
display_name: "ShuMeng · Chinese Web Novel Engine"
description: "English mirror of SKILL.md for npm consumers. Use when working on Chinese long-form web fiction: premise scoring, opening-chapter acceptance, continuity ledgers, revision, and retention diagnosis. Not for storyboarding, cover art, or academic writing."
version: 0.3.1
author: "liuhaolong16"
license: MIT
---

# ShuMeng · Chinese Web Novel Engine

> Score before writing. Accept the opening before continuing. Keep ledgers during serialization. Locate the fault when readership drops.

This file is the **English orientation mirror**. The authoritative Chinese instruction set is `SKILL.md`.
All thresholds live in `data/*.json`; all gates are implemented once in `core/`; the CLI is `bin/shumeng.mjs`.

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

## License

MIT for code and documents. Third-party attributions: `NOTICE.md`.
Style-corpus samples: `data/style-corpus/NOTICE.md` (4 public-domain texts only; no licensed excerpts are distributed).
