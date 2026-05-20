# Site Auditor Agent Guide

## Project Purpose

Site Auditor opens URLs with Playwright, collects browser-side console and network findings, and writes CSV and HTML reports.

## Core Architecture Rule

For each URL, run navigation once per required browser and let analyzers reuse the same collected page events. Do not split console and network audits into separate page visits unless the user explicitly asks for that tradeoff.

## Current Shape

- `audit.js`: top-level orchestration, URL loop, browser lifecycle, CSV writing, and report generation.
- `src/collectors/`: browser session collection. Collectors attach analyzers to a page, navigate, settle the page, and return collected data.
- `src/analyzers/`: console and network event analyzers. These files summarize browser events into report-ready data.
- `src/modules/console/`: console HTML report rendering only.
- `src/modules/network/`: network HTML report rendering only.
- `src/shared/navigation.js`: navigation fallback and page scrolling behavior.
- `src/shared/utils.js`: formatting, escaping, timestamps, status helpers, and small shared utilities.
- `skills/`: project-local Codex skills. Load only the skill that matches the touched files.

## Development Rules

- Prefer module-scoped changes. Move code into `src/shared` only when at least two modules genuinely use it.
- Keep Playwright event collection out of report renderers.
- Keep navigation and page-settling behavior centralized in `src/shared/navigation.js` or the browser collector.
- Preserve CSV and HTML output contracts unless the README and report consumers are updated together.
- Ignore `reports/`, `node_modules/`, and generated artifacts unless the task is specifically about them.
- This repo uses CommonJS. Match the existing style.

## Skill Selection

- `audit.js` or `src/collectors/**` -> read `skills/audit-orchestration/SKILL.md`.
- `src/analyzers/console.js` or `src/modules/console/**` -> read `skills/console-reporting/SKILL.md`.
- `src/analyzers/network.js` or `src/modules/network/**` -> read `skills/network-reporting/SKILL.md`.
- `src/shared/navigation.js` -> read `skills/navigation/SKILL.md`.
- `.github/workflows/**` -> read `skills/ci-audit-workflow/SKILL.md`.
- `README.md`, docs, or this guide -> read `skills/docs-readme/SKILL.md`.

When a change touches multiple areas, load the smallest matching set of skills.

## Verification

- Run `npm run audit` for behavior changes when feasible.
- For CI-only changes, inspect `.github/workflows/audit.yml` and confirm Node, browser installation, and artifact assumptions.
- If full audits are too slow or environment-dependent, at least run `node --check` on changed JavaScript files.
