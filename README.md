# site-fix-agent

Local-first TypeScript CLI for running non-invasive, public-page website performance and QA audits. Built with Playwright, local Lighthouse, and `@axe-core/playwright` with zero paid APIs, zero telemetry, and strict safety guardrails.

## Prerequisites

- Node.js 20+ (tested on Node 24)
- Playwright Chromium browser (`npx playwright install chromium`)

## Setup

```bash
npm install
npx playwright install chromium
```

## Core Usage

Audit up to 5 public pages on a single host:

```bash
npm run audit -- --url https://example.com --pages 5
```

Outputs are written to `output/<hostname>/<timestamp>/`:
- `summary.html` — executive summary, prioritized findings, screenshots, and disclaimers
- `findings.csv` — structured findings list
- `raw.json` — full machine-readable audit output
- `screenshots/` — desktop (`1366x768`) and mobile (`390x844`) PNGs
- `lighthouse-mobile.html` & `lighthouse-desktop.html` — local Lighthouse reports

## Lead & Pipeline Management

```bash
npm run leads:import leads-inbox.csv
npm run leads:dedupe
npm run leads:queue
npm run pipeline:daily
```

## Safety & Scope Guardrails

- Public `GET` navigation only; never submits forms or attempts logins.
- Respects `robots.txt` by default and stays strictly on the target hostname.
- Maximum concurrency capped at 2 with configurable inter-page delay (`config/audit.example.json`).
- Automated accessibility checks (`@axe-core/playwright`) are clearly labeled as automated checks only — **not** formal WCAG certification.
- No security scanning, fuzzing, or vulnerability probing.

## Testing

```bash
npm test
```
