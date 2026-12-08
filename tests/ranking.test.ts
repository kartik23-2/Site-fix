import { describe, expect, it } from 'vitest';
import { buildFindingsFromAudit, rankFindings } from '../src/report/rank.js';
import type { Finding, PageAuditResult } from '../src/types.js';

describe('rankFindings', () => {
  it('orders findings by score descending then severity weight', () => {
    const input: Finding[] = [
      {
        id: 'F-001',
        category: 'meta-seo',
        severity: 'low',
        score: 30,
        pageUrl: 'https://example.com',
        title: 'Missing meta description',
        evidence: 'none',
        likelyImpact: 'snippet',
        recommendedFix: 'add meta',
        confidence: 'high'
      },
      {
        id: 'F-002',
        category: 'http-error',
        severity: 'critical',
        score: 98,
        pageUrl: 'https://example.com',
        title: 'Page failed',
        evidence: '500',
        likelyImpact: 'down',
        recommendedFix: 'fix server',
        confidence: 'high'
      },
      {
        id: 'F-003',
        category: 'console-error',
        severity: 'high',
        score: 78,
        pageUrl: 'https://example.com',
        title: 'JS error',
        evidence: 'TypeError',
        likelyImpact: 'broken UI',
        recommendedFix: 'guard null',
        confidence: 'high'
      }
    ];

    const ranked = rankFindings(input);
    expect(ranked.map((r) => r.id)).toEqual(['F-002', 'F-003', 'F-001']);
  });
});

describe('buildFindingsFromAudit', () => {
  it('generates findings for console errors, oversized images, and broken links', () => {
    const pages: PageAuditResult[] = [
      {
        url: 'http://127.0.0.1:4000/',
        status: 200,
        title: 'Test Home',
        metaDescription: 'Desc',
        hasViewportMeta: true,
        mobileOverflowPx: 0,
        oversizedImages: [{ src: 'http://127.0.0.1:4000/huge.png', bytes: 450000 }],
        consoleErrors: [{ pageUrl: 'http://127.0.0.1:4000/', type: 'console.error', text: 'Boom' }],
        failedResources: [],
        discoveredSameHostLinks: [],
        accessibilityIssues: [
          {
            pageUrl: 'http://127.0.0.1:4000/',
            ruleId: 'image-alt',
            impact: 'critical',
            description: 'Images must have alternate text',
            helpUrl: 'https://dequeuniversity.com/rules/axe/4.10/image-alt',
            nodesCount: 1,
            sampleSelector: 'img'
          }
        ],
        screenshots: []
      }
    ];

    const findings = buildFindingsFromAudit(
      pages,
      [
        {
          sourcePageUrl: 'http://127.0.0.1:4000/',
          targetUrl: 'http://127.0.0.1:4000/missing',
          linkText: 'Broken',
          status: 404,
          reason: 'HTTP 404'
        }
      ],
      { mobile: null, desktop: null }
    );

    expect(findings.some((f) => f.category === 'broken-link')).toBe(true);
    expect(findings.some((f) => f.category === 'console-error')).toBe(true);
    expect(findings.some((f) => f.category === 'performance-asset')).toBe(true);
    expect(findings.some((f) => f.category === 'accessibility-automated')).toBe(true);
  });
});
