---
name: docs-readme
description: Use when editing README.md, AGENTS.md, or project skill files for the Site Auditor project. Covers keeping documentation aligned with current audit architecture and output contracts.
---

# Docs And README

## Guardrails

- Keep README aligned with the actual execution model: browser data is collected once per URL per browser, then reused for console and network reports.
- Document generated report paths without encouraging agents to read generated reports by default.
- Update setup instructions when browser launch or CI browser installation changes.
- Keep agent guidance short and route detailed instructions into scoped skills.

## Verification

- Cross-check docs against `audit.js`, `src/collectors/`, and `package.json`.
