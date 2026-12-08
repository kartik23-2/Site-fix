import fs from 'node:fs/promises';
import path from 'node:path';
import type { AuditSummary, Finding, LighthouseMetrics } from '../types.js';

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderLighthouseCard(lh: LighthouseMetrics | null, label: string): string {
  if (!lh) {
    return `<div class="card"><h3>${escapeHtml(label)}</h3><p>Not run.</p></div>`;
  }
  if (lh.error) {
    return `<div class="card"><h3>${escapeHtml(label)}</h3><p class="muted">Unavailable: ${escapeHtml(lh.error)}</p></div>`;
  }
  const link = lh.reportRelativePath
    ? `<p><a href="${escapeHtml(lh.reportRelativePath)}">Open Lighthouse ${escapeHtml(lh.formFactor)} HTML report</a></p>`
    : '';
  return `
    <div class="card">
      <h3>${escapeHtml(label)}</h3>
      <ul>
        <li>Performance: <strong>${lh.performanceScore ?? 'n/a'}</strong>/100</li>
        <li>Accessibility (automated): <strong>${lh.accessibilityScore ?? 'n/a'}</strong>/100</li>
        <li>LCP: <strong>${lh.lcpMs !== null ? Math.round(lh.lcpMs) + ' ms' : 'n/a'}</strong></li>
        <li>CLS: <strong>${lh.cls !== null ? lh.cls.toFixed(3) : 'n/a'}</strong></li>
        <li>TBT: <strong>${lh.tbtMs !== null ? Math.round(lh.tbtMs) + ' ms' : 'n/a'}</strong></li>
      </ul>
      ${link}
    </div>
  `;
}

function renderFindingRow(f: Finding): string {
  return `
    <tr>
      <td><code>${escapeHtml(f.id)}</code></td>
      <td><span class="badge badge-${escapeHtml(f.severity)}">${escapeHtml(f.severity.toUpperCase())}</span></td>
      <td>${escapeHtml(f.category)}</td>
      <td><a href="${escapeHtml(f.pageUrl)}">${escapeHtml(f.pageUrl)}</a></td>
      <td>
        <strong>${escapeHtml(f.title)}</strong>
        <div class="evidence">${escapeHtml(f.evidence)}</div>
        <div class="muted">Impact: ${escapeHtml(f.likelyImpact)}</div>
        <div class="muted">Fix: ${escapeHtml(f.recommendedFix)} (Confidence: ${escapeHtml(f.confidence)})</div>
      </td>
    </tr>
  `;
}

export function renderHtmlSummary(summary: AuditSummary): string {
  const severityCounts = {
    critical: summary.findings.filter((f) => f.severity === 'critical').length,
    high: summary.findings.filter((f) => f.severity === 'high').length,
    medium: summary.findings.filter((f) => f.severity === 'medium').length,
    low: summary.findings.filter((f) => f.severity === 'low').length
  };

  const screenshotsHtml = summary.pages
    .flatMap((p) => p.screenshots)
    .map(
      (s) => `
      <figure class="shot">
        <img src="${escapeHtml(s.relativePath)}" alt="${escapeHtml(s.viewport)} screenshot of ${escapeHtml(s.pageUrl)}" />
        <figcaption>${escapeHtml(s.viewport)} — ${escapeHtml(s.pageUrl)}</figcaption>
      </figure>`
    )
    .join('\n');

  const findingsRows =
    summary.findings.length > 0
      ? summary.findings.map(renderFindingRow).join('\n')
      : '<tr><td colspan="5">No issues detected within the automated check scope.</td></tr>';

  const limitationsList = summary.limitations.map((l) => `<li>${escapeHtml(l)}</li>`).join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Site Fix Agent Audit Summary — ${escapeHtml(summary.hostname)}</title>
  <style>
    body { font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; margin: 0; padding: 24px; color: #111827; background: #f9fafb; line-height: 1.5; }
    .container { max-width: 1100px; margin: 0 auto; background: #ffffff; padding: 28px; border-radius: 10px; box-shadow: 0 1px 4px rgba(0,0,0,0.08); }
    h1, h2, h3 { margin-top: 0; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 16px; margin: 16px 0 24px; }
    .card { border: 1px solid #e5e7eb; border-radius: 8px; padding: 16px; background: #fcfcfd; }
    .notice { background: #eff6ff; border-left: 4px solid #2563eb; padding: 12px 16px; border-radius: 4px; margin: 16px 0; }
    table { width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 14px; }
    th, td { border: 1px solid #e5e7eb; padding: 10px; text-align: left; vertical-align: top; }
    th { background: #f3f4f6; }
    .badge { display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 11px; font-weight: 700; }
    .badge-critical { background: #fee2e2; color: #991b1b; }
    .badge-high { background: #ffedd5; color: #9a3412; }
    .badge-medium { background: #fef3c7; color: #92400e; }
    .badge-low { background: #e0f2fe; color: #075985; }
    .evidence { margin-top: 4px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; color: #374151; word-break: break-word; }
    .muted { color: #4b5563; font-size: 13px; margin-top: 4px; }
    .shots { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 16px; }
    .shot { margin: 0; border: 1px solid #e5e7eb; border-radius: 8px; padding: 8px; background: #fff; }
    .shot img { width: 100%; height: auto; border-radius: 4px; display: block; }
    .shot figcaption { font-size: 12px; color: #4b5563; margin-top: 6px; word-break: break-all; }
  </style>
</head>
<body>
  <div class="container">
    <h1>Technical QA &amp; Performance Audit Summary</h1>
    <p>
      <strong>Target:</strong> <a href="${escapeHtml(summary.targetUrl)}">${escapeHtml(summary.targetUrl)}</a><br />
      <strong>Audited at:</strong> ${escapeHtml(summary.startedAt)}<br />
      <strong>Pages audited:</strong> ${summary.pagesAudited} (limit ${summary.maxPages}, same-host only: ${summary.sameHostOnly ? 'yes' : 'no'})
    </p>

    <div class="notice">
      <strong>Scope &amp; Disclaimer:</strong> This report reflects automated public GET checks only (Playwright, local Lighthouse, and @axe-core/playwright).
      Automated accessibility findings are <strong>NOT</strong> a formal WCAG certification or manual screen-reader/keyboard audit.
      No security testing, vulnerability scanning, form submission, or login probing was performed.
    </div>

    <div class="grid">
      <div class="card">
        <h3>Findings Overview</h3>
        <ul>
          <li>Critical: <strong>${severityCounts.critical}</strong></li>
          <li>High: <strong>${severityCounts.high}</strong></li>
          <li>Medium: <strong>${severityCounts.medium}</strong></li>
          <li>Low: <strong>${severityCounts.low}</strong></li>
          <li>Total: <strong>${summary.findings.length}</strong></li>
        </ul>
      </div>
      ${renderLighthouseCard(summary.lighthouse.mobile, 'Lighthouse Mobile')}
      ${renderLighthouseCard(summary.lighthouse.desktop, 'Lighthouse Desktop')}
    </div>

    <h2>Prioritized Findings</h2>
    <table>
      <thead>
        <tr>
          <th>ID</th>
          <th>Severity</th>
          <th>Category</th>
          <th>Page</th>
          <th>Details</th>
        </tr>
      </thead>
      <tbody>
        ${findingsRows}
      </tbody>
    </table>

    <h2>Captured Screenshots</h2>
    <div class="shots">
      ${screenshotsHtml || '<p class="muted">No screenshots captured.</p>'}
    </div>

    <h2>What Was Not Tested / Limitations</h2>
    <ul>
      ${limitationsList}
    </ul>
  </div>
</body>
</html>`;
}

export async function writeHtmlSummary(outputRunDir: string, summary: AuditSummary): Promise<string> {
  const htmlPath = path.join(outputRunDir, 'summary.html');
  await fs.writeFile(htmlPath, renderHtmlSummary(summary), 'utf8');
  return htmlPath;
}
