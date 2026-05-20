---
name: network-reporting
description: Use when editing network audit analysis or src/modules/network/** in the Site Auditor project. Covers request failure, bad status, slow request, pending request summaries, and network HTML report rendering.
---

# Network Reporting

## Scope

- Network analyzer logic belongs in `src/analyzers/network.js`.
- Network HTML rendering belongs in `src/modules/network/generate-html-report.js`.
- Network findings include `requestfailed`, `response` statuses >= 400, slow requests, and unresolved pending requests.

## Guardrails

- Do not create a separate page visit for network analysis.
- Preserve output fields unless docs and consumers are updated together.
- Keep slow-request and pending-request thresholds configurable from orchestration.
- Exclude long-lived websocket and eventsource requests from pending-request waiting.
- Escape user/page-derived strings before rendering HTML.

## Verification

- Run `node --check` on changed JavaScript files.
- Run `npm run audit` when changing event collection, counts, or issue grouping.
