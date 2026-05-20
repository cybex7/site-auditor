---
name: console-reporting
description: Use when editing console audit analysis or src/modules/console/** in the Site Auditor project. Covers console/pageerror collection summaries and console HTML report rendering.
---

# Console Reporting

## Scope

- Console analyzer logic belongs in `src/analyzers/console.js`.
- Console HTML rendering belongs in `src/modules/console/generate-html-report.js`.
- Console findings include `console` events with type `error` and `pageerror` runtime exceptions.

## Guardrails

- Do not perform Playwright navigation from console report modules.
- Preserve output fields: `URL`, `Status`, `Error Count`, and `Error Details`.
- Keep browser labels explicit when combining Chrome and Safari-like results.
- Escape user/page-derived strings before rendering HTML.

## Verification

- Run `node --check` on changed JavaScript files.
- Run `npm run audit` when changing collection behavior or output contracts.
