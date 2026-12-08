import { describe, expect, it } from 'vitest';
import { findingsToCsv } from '../src/report/csv.js';
import { renderHtmlSummary } from '../src/report/html.js';
import type { AuditSummary } from '../src/types.js';

describe('HTML and CSV report generation', () => {
  const sampleSummary: AuditSummary = {
    targetUrl: 'http://127.0.0.1:4123/',
    hostname: '127.0.0.1',
    timestamp: '2026-12-08T12-00-00-000Z',
    startedAt: '2026-12-08T12:00:00.000Z',
    completedAt: '2026-12-08T12:00:05.000Z',
    pagesAudited: 1,
    maxPages: 5,
    sameHostOnly: true,
    pages: [],
    brokenLinks: [],
    lighthouse: { mobile: null, desktop: null },
    findings: [
      {
        id: 'F-001',
        category: 'console-error',
        severity: 'high',
        score: 78,
        pageUrl: 'http://127.0.0.1:4123/',
        title: 'JavaScript console.error',
        evidence: 'Uncaught <script> test & error',
        likelyImpact: 'UI breakage',
        recommendedFix: 'Fix JS error',
        confidence: 'high'
      }
    ],
    limitations: ['Automated checks only; NOT WCAG certification.']
  };

  it('escapes HTML entities and includes WCAG disclaimer in summary.html', () => {
    const html = renderHtmlSummary(sampleSummary);
    expect(html).toContain('NOT</strong> a formal WCAG certification');
    expect(html).toContain('Uncaught &lt;script&gt; test &amp; error');
    expect(html).not.toContain('<script> test');
  });

  it('produces valid CSV headers and finding rows', () => {
    const csv = findingsToCsv(sampleSummary.findings);
    expect(csv).toContain('id,severity,score,category,page_url,title,evidence,likely_impact,recommended_fix,confidence');
    expect(csv).toContain('F-001,high,78,console-error');
  });
});
