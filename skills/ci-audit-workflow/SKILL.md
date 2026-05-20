---
name: ci-audit-workflow
description: Use when editing .github/workflows/** for the Site Auditor project. Covers scheduled/manual GitHub Actions audits, Node setup, Playwright browser installation, and report artifact upload.
---

# CI Audit Workflow

## Scope

- The audit workflow runs `npm run audit` and uploads `reports/`.
- The app uses `playwright-core`, so CI must provide compatible browsers and host dependencies.
- Local code launches Chrome with `channel: "chrome"` and attempts optional WebKit.

## Guardrails

- Keep artifact upload guarded with `if: always()` so failed audits still expose partial reports.
- Keep scheduled runs and manual dispatch unless the user asks otherwise.
- If browser installation changes, verify it matches the browser channels used by code.

## Verification

- Review `.github/workflows/audit.yml` syntax.
- Confirm dependency install uses lockfile-aware `npm ci`.
