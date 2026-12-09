# Zero-Cost 10-Day Execution Plan (Dec 8 – Dec 18, 2026)

**Primary Objective:** Secure at least **1 paid pilot (cash received)** by **December 18, 2026** with **$0 upfront spend** and **no paid LLM/SaaS APIs**.

---

## 1. Offer Structure & Positioning

### Primary Offer: 48-Hour Website Performance + QA Fix Sprint
- **Pilot Price (First 3 Customers):** `₹2,999` (India UPI/bank transfer) or `US$49` (international)
- **Target Buyers:** Small SaaS companies, web/software agencies (white-label or direct), and technically operated small businesses with public marketing sites.
- **Scope:**
  - Audit up to **5 public pages** (speed/Lighthouse, failed resources, JS console errors, broken same-host links, mobile overflow, title/meta tags, and automated accessibility checks).
  - Deliver prioritized findings + reproducible evidence (`summary.html`, `findings.csv`, screenshots, Lighthouse mobile & desktop reports).
  - Implement up to **2 low-risk fixes** + re-test within 48 hours of receiving authorized source/CMS access (or provide tested patch instructions / `changes.diff` if no access is granted).
  - One-time pilot; no recurring subscription.
- **Explicit Disclaimers:** No claim of formal WCAG certification, manual screen-reader/keyboard audit, penetration testing, security testing, SEO guarantees, or guaranteed Lighthouse scores.

### Fallback Offer (Activated on Dec 14 Pivot Trigger if Needed)
- **48-Hour Google Sheets / Apps Script Automation Sprint:** `₹3,999` / `US$59`
- **Scope:** Automate one clearly defined repetitive spreadsheet workflow using formulas and/or Apps Script with validation, dry-run/error handling, and a short handoff README. No third-party paid connectors.

---

## 2. Requirements From Your Side (Human-Only Actions)

The CLI and coding agents handle local auditing, report generation, drafting, and code fixes. You handle:

1. **Update Contact Email & Deploy Landing Page:**
   - Replace `mailto:hello@example.com` in `landing/index.html` (line 32) with your real contact email.
   - Deploy `landing/` via Netlify Free (auto-configured by `netlify.toml`, commercial use permitted, hard monthly limit with no auto-charge) to get a live `*.netlify.app` URL.
2. **Confirm Payment Path:**
   - **India:** Bank-account UPI or direct bank transfer (verify your account permits business receipts).
   - **International:** Direct bank transfer or a fee-after-sale checkout (Lemon Squeezy / Gumroad / Ko-fi — account for published transaction fees).
   - Always verify payment status yourself before starting paid remediation.
3. **Configure the 3 ChatGPT Plus Scheduled Tasks (`Asia/Kolkata`):**
   - **08:00 — Morning Lead Scout** (up to 15 new candidate businesses/day, CSV format)
   - **12:30 — Market/Bounty Watcher** (only genuinely funded, open, zero-cost coding bounties)
   - **18:00 — Evening Demand Monitor** (public performance/QA/Sheets buying signals posted within 72h; zero-cost channels prioritized)
4. **Daily Review & Manual Outreach:**
   - Paste scout results into `leads-inbox.csv`.
   - Review `output/drafts/<hostname>.md` and **manually send** personalized messages via published contact pages, email, or manual LinkedIn (never automate LinkedIn/Reddit/GitHub messaging).
5. **Client Scope & Access Handling:**
   - Send a short one-page written scope before collecting pilot payment.
   - Grant coding agents access only to authorized client repositories/files.
   - Review every fix and `changes.diff` before delivering.

---

## 3. Daily Local CLI Workflow

Run from `site-fix-agent/`:

```powershell
# 1. Import, deduplicate, and queue newly scouted leads
npm run leads:import leads-inbox.csv
npm run leads:dedupe
npm run leads:queue

# 2. Audit up to 5 QUALIFIED leads locally (GET-only, same-host, max concurrency 2)
npm run pipeline:daily

# 3. Generate human-review outreach drafts in output/drafts/<hostname>.md
npm run outreach:draft

# 4. Single-site ad-hoc audit
npm run audit -- --url https://example.com --pages 5

# 5. Scaffold customer delivery folder once a pilot is paid
npm run delivery:init example.com
```

---

## 4. Day-by-Day Execution Schedule (Dec 8 – Dec 18)

| Date | Build & Delivery | Acquisition & Revenue | Status |
| :--- | :--- | :--- | :--- |
| **Dec 8 (Day 1)** | Build `site-fix-agent` MVP, unit tests, landing page, `outreach:draft`, `delivery:init`, `netlify.toml`; verify on local fixture + dead URL; push to GitHub. | Define offer and prepare scheduled-task prompts. | Done |
| **Dec 9 (Day 2)** | Update email in `landing/index.html`; deploy `landing/` to Netlify; test `leads:import` -> `pipeline:daily` -> `outreach:draft` on first batch. | Configure 3 ChatGPT scheduled tasks; identify 15 prospects; audit 5–10 locally. | In Progress |
| **Dec 10 (Day 3)** | Confirm audit + report takes `<10 min` active time per site; refine report templates only if needed. **Pivot Check 1.** | Audit 8–10 prospects; send first **5 personalized messages** with real screenshot/finding proof. | Pending |
| **Dec 11 (Day 4)** | Fix any edge cases observed during live prospect audits. | Audit 8–10 prospects; send **5–8 new messages**; reply immediately to any responses. | Pending |
| **Dec 12 (Day 5)** | Prepare one-page scope & test `npm run delivery:init` workflow. **Pivot Check 2.** | Follow up **once** on Dec 10 leads; send **5–8 new messages**. | Pending |
| **Dec 13 (Day 6)** | **Hard MVP feature freeze** — stop adding tool features. | Review funnel metrics in `data/daily_metrics.csv`; audit weekend batch. | Pending |
| **Dec 14 (Day 7)** | Fulfill any paid pilot immediately (24–48h target). **Pivot Check 3 (Sheets fallback).** | Send **5–8 new messages** prioritizing web/SaaS agencies; activate Sheets offer if triggered. | Pending |
| **Dec 15 (Day 8)** | Capture `after/` Lighthouse + screenshots and build `delivery/` package for active clients. | Ask satisfied pilot buyer for anonymized case-study/testimonial permission; send 5–8 messages. | Pending |
| **Dec 16 (Day 9)** | Reuse proven fixes/templates for any new pilot; no speculative engineering. | Final concentrated outreach to highest-fit audited prospects. | Pending |
| **Dec 17 (Day 10)** | Complete open pilot deliveries; send payment instructions/invoices where applicable. | Send one final polite follow-up on open `OFFER_SENT` / `CALL/CHAT` threads. | Pending |
| **Dec 18 (Day 11)** | Re-test and deliver all completed pilots; verify `delivery/` packages. | Record **cash actually received** in `data/customers.csv` separately from booked/open leads. | Pending |

---

## 5. Activity Targets, Pipeline States & Pivot Rules

### Daily Activity Targets (Process Goals, Not Forecasts)
- **New candidate businesses found:** 15 / day
- **Candidates locally audited:** 8–10 / day
- **Qualified candidates retained:** 5 / day
- **Human-approved personalized messages sent:** 5–8 / day
- **Follow-ups:** Maximum **1** per prospect
- **10-day target:** 5+ sales conversations -> **1+ paid pilot (`₹2,999` / `US$49`)**

### Allowed Pipeline States (`data/pipeline.csv`)
`NEW` -> `QUALIFIED` -> `AUDITED` -> `DRAFT_READY` -> `CONTACTED` -> `REPLIED` -> `CALL/CHAT` -> `OFFER_SENT` -> `PAID` -> `DELIVERING` -> `DELIVERED` | `LOST` | `DO_NOT_CONTACT`

*(A prospect is booked only after explicit acceptance, and cash is counted only once money reaches your bank/UPI/payment balance.)*

### Pivot Triggers
1. **Day 3 (Dec 10):** If generating a credible sample report takes `>10 min` active work per site, pause sales tweaks and fix the audit pipeline first. Otherwise, start selling immediately.
2. **Day 5 (Dec 12):** If `>=15` qualified personalized messages receive **0 replies**, tighten positioning to **one concrete observed problem + one pilot offer** (do not slash price below viable delivery effort).
3. **Day 7 (Dec 14):** If `>=25–30` qualified contacts produce **0 genuine buying discussions**, allocate 50% of acquisition effort to the **48-Hour Google Sheets / Apps Script Automation Sprint (`₹3,999` / `US$59`)**.

---

## 6. Safety & Compliance Guardrails

- **Public GET Only:** Never submit forms, probe logins, bypass `robots.txt`, fuzz parameters, or scan for vulnerabilities.
- **Low Rate & Same-Host:** Max concurrency `2`, configurable delay between pages (`750ms` default), strict same-host crawl.
- **No Unsolicited Automation:** Never auto-send messages on LinkedIn, GitHub, Reddit, or web contact forms.
- **No Paid APIs or Hidden Spend:** Uses local Node.js, TypeScript, Playwright, Lighthouse, and `@axe-core/playwright` only.
