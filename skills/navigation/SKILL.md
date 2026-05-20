---
name: navigation
description: Use when editing src/shared/navigation.js or page-settling behavior in the Site Auditor project. Covers Playwright goto fallback, scrolling, load-state assumptions, and timeout behavior.
---

# Navigation

## Scope

- Keep reusable navigation helpers in `src/shared/navigation.js`.
- Keep per-run timing constants in orchestration unless multiple files need them.

## Guardrails

- Preserve the timeout fallback that accepts a visibly loaded page when `domcontentloaded` eventually exists.
- Avoid strict `networkidle` as the only success condition; real sites often keep analytics, ads, polling, or streams open.
- Keep scrolling bounded so audits cannot hang forever.

## Verification

- Run `node --check src/shared/navigation.js`.
- Run `npm run audit` when changing navigation semantics.
