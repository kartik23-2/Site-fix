import type {
  BrokenLinkRecord,
  Finding,
  LighthouseMetrics,
  PageAuditResult,
  Severity
} from '../types.js';

const SEVERITY_WEIGHT: Record<Severity, number> = {
  critical: 100,
  high: 75,
  medium: 45,
  low: 20
};

export function rankFindings(findings: Finding[]): Finding[] {
  return [...findings].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return SEVERITY_WEIGHT[b.severity] - SEVERITY_WEIGHT[a.severity];
  });
}

export function buildFindingsFromAudit(
  pages: PageAuditResult[],
  brokenLinks: BrokenLinkRecord[],
  lighthouse: { mobile: LighthouseMetrics | null; desktop: LighthouseMetrics | null }
): Finding[] {
  const findings: Finding[] = [];
  let seq = 1;
  const nextId = () => `F-${String(seq++).padStart(3, '0')}`;

  for (const page of pages) {
    if (page.loadError && page.status === null) {
      findings.push({
        id: nextId(),
        category: 'http-error',
        severity: 'critical',
        score: 98,
        pageUrl: page.url,
        title: 'Page failed to load',
        evidence: page.loadError,
        likelyImpact: 'Visitors and search crawlers cannot access this page.',
        recommendedFix: 'Verify DNS, TLS, and server health for this URL.',
        confidence: 'high'
      });
      continue;
    }

    if (page.status !== null && (page.status < 200 || page.status >= 300)) {
      findings.push({
        id: nextId(),
        category: 'http-error',
        severity: page.status >= 500 ? 'critical' : 'high',
        score: page.status >= 500 ? 96 : 82,
        pageUrl: page.url,
        title: `Non-2xx HTTP response (${page.status})`,
        evidence: `GET ${page.url} returned HTTP ${page.status}`,
        likelyImpact: 'Users or crawlers hitting this URL receive an error or unexpected redirect.',
        recommendedFix: 'Fix routing/server handler so public pages return HTTP 200.',
        confidence: 'high'
      });
    }

    for (const err of page.consoleErrors) {
      findings.push({
        id: nextId(),
        category: 'console-error',
        severity: err.type === 'pageerror' ? 'high' : 'medium',
        score: err.type === 'pageerror' ? 78 : 60,
        pageUrl: page.url,
        title: `JavaScript ${err.type}`,
        evidence: err.text.slice(0, 240),
        likelyImpact: 'Uncaught or console errors can break interactive UI controls or tracking.',
        recommendedFix: 'Inspect the failing script in DevTools and guard null/undefined references.',
        confidence: 'high'
      });
    }

    for (const res of page.failedResources) {
      findings.push({
        id: nextId(),
        category: 'failed-resource',
        severity: res.resourceType === 'script' || res.resourceType === 'stylesheet' ? 'high' : 'medium',
        score: res.resourceType === 'script' || res.resourceType === 'stylesheet' ? 76 : 55,
        pageUrl: page.url,
        title: `Failed ${res.resourceType} resource`,
        evidence: `${res.resourceUrl} (${res.reason})`,
        likelyImpact: 'Missing assets degrade visual layout, functionality, or perceived trust.',
        recommendedFix: 'Restore the missing asset or update the reference URL.',
        confidence: 'high'
      });
    }

    if (!page.title) {
      findings.push({
        id: nextId(),
        category: 'meta-seo',
        severity: 'medium',
        score: 48,
        pageUrl: page.url,
        title: 'Missing <title> tag',
        evidence: 'document.title is empty',
        likelyImpact: 'Browser tabs, bookmarks, and search snippets lack a descriptive page title.',
        recommendedFix: 'Add a unique, descriptive <title> element in <head>.',
        confidence: 'high'
      });
    }

    if (!page.metaDescription) {
      findings.push({
        id: nextId(),
        category: 'meta-seo',
        severity: 'low',
        score: 30,
        pageUrl: page.url,
        title: 'Missing meta description',
        evidence: '<meta name="description"> not found or empty',
        likelyImpact: 'Search engines and link previews may generate suboptimal snippets.',
        recommendedFix: 'Add a concise <meta name="description" content="..."> in <head>.',
        confidence: 'high'
      });
    }

    if (!page.hasViewportMeta) {
      findings.push({
        id: nextId(),
        category: 'meta-seo',
        severity: 'high',
        score: 72,
        pageUrl: page.url,
        title: 'Missing mobile viewport meta tag',
        evidence: '<meta name="viewport"> not found',
        likelyImpact: 'Mobile browsers may render the desktop layout zoomed out.',
        recommendedFix: 'Add <meta name="viewport" content="width=device-width, initial-scale=1">.',
        confidence: 'high'
      });
    }

    if (page.mobileOverflowPx > 2) {
      findings.push({
        id: nextId(),
        category: 'mobile-overflow',
        severity: 'medium',
        score: 65,
        pageUrl: page.url,
        title: 'Horizontal overflow on mobile viewport (390px)',
        evidence: `scrollWidth exceeds innerWidth by ${page.mobileOverflowPx}px`,
        likelyImpact: 'Mobile visitors experience horizontal scrolling or clipped content.',
        recommendedFix: 'Constrain wide elements with max-width: 100% or responsive CSS rules.',
        confidence: 'medium'
      });
    }

    for (const img of page.oversizedImages) {
      const kb = Math.round(img.bytes / 1024);
      findings.push({
        id: nextId(),
        category: 'performance-asset',
        severity: img.bytes >= 1_000_000 ? 'high' : 'medium',
        score: img.bytes >= 1_000_000 ? 80 : 58,
        pageUrl: page.url,
        title: `Oversized image asset (${kb} KB)`,
        evidence: `${img.src} transferred ${kb} KB`,
        likelyImpact: 'Large unoptimized images slow down mobile page loads and LCP.',
        recommendedFix: 'Compress and serve responsive WebP/AVIF sizes with explicit width/height.',
        confidence: 'high'
      });
    }

    for (const axe of page.accessibilityIssues) {
      const isSerious = axe.impact === 'critical' || axe.impact === 'serious';
      findings.push({
        id: nextId(),
        category: 'accessibility-automated',
        severity: isSerious ? 'high' : 'medium',
        score: isSerious ? 68 : 42,
        pageUrl: page.url,
        title: `Automated a11y check: ${axe.ruleId} (${axe.impact})`,
        evidence: `${axe.description} — ${axe.nodesCount} node(s), e.g. ${axe.sampleSelector || 'n/a'}`,
        likelyImpact: 'May hinder assistive technology users (automated check only; not a WCAG certification).',
        recommendedFix: `Review ${axe.helpUrl} and remediate affected elements.`,
        confidence: 'medium'
      });
    }
  }

  for (const link of brokenLinks) {
    findings.push({
      id: nextId(),
      category: 'broken-link',
      severity: 'high',
      score: 79,
      pageUrl: link.sourcePageUrl,
      title: 'Broken same-site link',
      evidence: `Link "${link.linkText || link.targetUrl}" -> ${link.targetUrl} (${link.reason})`,
      likelyImpact: 'Visitors clicking this internal link hit an error page.',
      recommendedFix: 'Update the href to the valid destination or restore the target route.',
      confidence: 'high'
    });
  }

  for (const lh of [lighthouse.mobile, lighthouse.desktop]) {
    if (!lh) continue;
    if (lh.performanceScore !== null && lh.performanceScore < 70) {
      findings.push({
        id: nextId(),
        category: 'lighthouse',
        severity: lh.performanceScore < 50 ? 'high' : 'medium',
        score: lh.performanceScore < 50 ? 84 : 62,
        pageUrl: pages[0]?.url ?? '',
        title: `Low Lighthouse ${lh.formFactor} performance score (${lh.performanceScore}/100)`,
        evidence: `LCP: ${lh.lcpMs ? Math.round(lh.lcpMs) + 'ms' : 'n/a'}, CLS: ${lh.cls ?? 'n/a'}, TBT: ${lh.tbtMs ? Math.round(lh.tbtMs) + 'ms' : 'n/a'}`,
        likelyImpact: 'Slow initial load or layout shifts increase bounce risk on slower connections.',
        recommendedFix: 'Optimize largest above-the-fold assets, defer non-critical JS, and reserve image dimensions.',
        confidence: 'medium'
      });
    }
  }

  return rankFindings(findings);
}
