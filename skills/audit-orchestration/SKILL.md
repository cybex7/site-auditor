---
name: audit-orchestration
description: Use when editing audit.js or src/collectors/** in the Site Auditor project. Covers browser lifecycle, URL loops, single-pass collection, analyzer composition, CSV writing, and report generation.
---

# Audit Orchestration

## Guardrails

- Preserve single-pass collection: one navigation per URL per required browser, with console and network analyzers sharing collected page events.
- Keep browser lifecycle and report writing in `audit.js`.
- Keep page event attachment and page-settling collection in `src/collectors/`.
- Do not move report HTML rendering into orchestration.
- Do not add a generic analyzer registry unless a third analyzer or runtime analyzer selection makes it necessary.

## Expected Flow

1. Read URLs from `urls.txt`.
2. Launch Chrome and optional WebKit.
3. For each URL, collect browser data once per browser.
4. Map collected data into console and network CSV row shapes.
5. Write CSV files and module-specific HTML reports.

## Verification

- Prefer `npm run audit` for behavior changes.
- If browser execution is not feasible, run `node --check audit.js` and `node --check` on changed collector/analyzer files.
