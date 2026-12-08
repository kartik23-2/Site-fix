import { chromium } from 'playwright';
import type {
  AuditConfig,
  BrokenLinkRecord,
  ConsoleErrorRecord,
  FailedResourceRecord,
  PageAuditResult
} from '../types.js';
import { runAutomatedAccessibilityCheck } from './accessibility.js';
import { checkBrokenLinks, normalizeSameHostUrl, type DiscoveredLink } from './links.js';
import { capturePageScreenshots } from './screenshots.js';

interface RobotsRules {
  disallowPrefixes: string[];
}

async function fetchRobotsTxt(origin: string, userAgent: string, timeoutMs: number): Promise<RobotsRules> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), Math.min(timeoutMs, 5000));
    let res: Response;
    try {
      res = await fetch(`${origin}/robots.txt`, {
        method: 'GET',
        signal: controller.signal,
        headers: { 'User-Agent': userAgent }
      });
    } finally {
      clearTimeout(timer);
    }
    if (!res.ok) return { disallowPrefixes: [] };
    const text = await res.text();
    const lines = text.split(/\r?\n/);
    let applies = false;
    const disallowPrefixes: string[] = [];
    for (const rawLine of lines) {
      const line = rawLine.split('#')[0].trim();
      if (!line) continue;
      const lower = line.toLowerCase();
      if (lower.startsWith('user-agent:')) {
        const agent = line.slice('user-agent:'.length).trim();
        applies = agent === '*' || agent.toLowerCase().includes('site-fix-agent');
      } else if (applies && lower.startsWith('disallow:')) {
        const prefix = line.slice('disallow:'.length).trim();
        if (prefix) disallowPrefixes.push(prefix);
      }
    }
    return { disallowPrefixes };
  } catch {
    return { disallowPrefixes: [] };
  }
}

function isAllowedByRobots(urlStr: string, rules: RobotsRules): boolean {
  if (rules.disallowPrefixes.length === 0) return true;
  try {
    const parsed = new URL(urlStr);
    return !rules.disallowPrefixes.some((prefix) => parsed.pathname.startsWith(prefix));
  } catch {
    return true;
  }
}

export async function runBrowserCrawlAudit(
  startUrl: string,
  config: AuditConfig,
  outputRunDir: string
): Promise<{ pages: PageAuditResult[]; brokenLinks: BrokenLinkRecord[] }> {
  const parsedStart = new URL(startUrl);
  const targetHost = parsedStart.hostname;
  const maxPages = Math.max(1, Math.min(5, config.maxPages));
  const concurrency = Math.max(1, Math.min(2, config.concurrency));

  const robotsRules = config.respectRobotsTxt
    ? await fetchRobotsTxt(parsedStart.origin, config.userAgent, config.timeoutMs)
    : { disallowPrefixes: [] };

  const browser = await chromium.launch({ headless: true });
  const visited = new Set<string>();
  const queue: string[] = [parsedStart.toString()];
  const pages: PageAuditResult[] = [];
  const allDiscoveredLinks: DiscoveredLink[] = [];

  try {
    const context = await browser.newContext({
      userAgent: config.userAgent,
      viewport: { width: 1366, height: 768 }
    });

    async function auditSinglePage(url: string, pageIndex: number): Promise<PageAuditResult> {
      const page = await context.newPage();
      const consoleErrors: ConsoleErrorRecord[] = [];
      const failedResources: FailedResourceRecord[] = [];
      const resourceSizes = new Map<string, number>();

      page.on('console', (msg) => {
        if (msg.type() === 'error') {
          consoleErrors.push({
            pageUrl: url,
            type: 'console.error',
            text: msg.text()
          });
        }
      });

      page.on('pageerror', (err) => {
        consoleErrors.push({
          pageUrl: url,
          type: 'pageerror',
          text: err.message
        });
      });

      page.on('requestfailed', (req) => {
        failedResources.push({
          pageUrl: url,
          resourceUrl: req.url(),
          resourceType: req.resourceType(),
          status: null,
          reason: req.failure()?.errorText ?? 'requestfailed'
        });
      });

      page.on('response', async (res) => {
        const resUrl = res.url();
        const req = res.request();
        if (res.status() >= 400 && resUrl !== url) {
          failedResources.push({
            pageUrl: url,
            resourceUrl: resUrl,
            resourceType: req.resourceType(),
            status: res.status(),
            reason: `HTTP ${res.status()}`
          });
        }
        if (req.resourceType() === 'image') {
          const contentLength = res.headers()['content-length'];
          if (contentLength && /^\d+$/.test(contentLength)) {
            resourceSizes.set(resUrl, Number(contentLength));
          } else {
            try {
              const buf = await res.body();
              resourceSizes.set(resUrl, buf.byteLength);
            } catch {
              // Ignore body read failures on redirects/aborts
            }
          }
        }
      });

      let status: number | null = null;
      let loadError: string | undefined;

      try {
        // Strict GET navigation only; never submit forms or attempt logins
        const response = await page.goto(url, {
          waitUntil: 'networkidle',
          timeout: config.timeoutMs
        });
        status = response ? response.status() : null;
      } catch (err) {
        loadError = err instanceof Error ? err.message : String(err);
      }

      if (loadError && status === null) {
        await page.close();
        return {
          url,
          status: null,
          loadError,
          title: '',
          metaDescription: '',
          hasViewportMeta: false,
          mobileOverflowPx: 0,
          oversizedImages: [],
          consoleErrors,
          failedResources,
          discoveredSameHostLinks: [],
          accessibilityIssues: [],
          screenshots: []
        };
      }

      // Extract metadata, links, and image sources
      const domInfo = await page.evaluate(() => {
        const title = document.title?.trim() ?? '';
        const metaDescEl = document.querySelector('meta[name="description"]');
        const metaDescription = metaDescEl?.getAttribute('content')?.trim() ?? '';
        const hasViewportMeta = Boolean(document.querySelector('meta[name="viewport"]'));
        const anchors = Array.from(document.querySelectorAll('a[href]')).map((a) => ({
          href: a.getAttribute('href') ?? '',
          text: (a.textContent ?? '').trim().slice(0, 80)
        }));
        const imageSrcs = Array.from(document.querySelectorAll('img')).map((img) => img.currentSrc || img.src);
        return { title, metaDescription, hasViewportMeta, anchors, imageSrcs };
      });

      // Mobile overflow check at 390px width
      await page.setViewportSize({ width: 390, height: 844 });
      const mobileOverflowPx = await page.evaluate(() => {
        return Math.max(0, document.documentElement.scrollWidth - window.innerWidth);
      });

      // Reset to desktop for screenshots & axe
      const screenshots = await capturePageScreenshots(page, url, pageIndex, outputRunDir);
      const accessibilityIssues = await runAutomatedAccessibilityCheck(page, url);

      const oversizedImages: Array<{ src: string; bytes: number }> = [];
      for (const src of new Set(domInfo.imageSrcs)) {
        const bytes = resourceSizes.get(src);
        if (typeof bytes === 'number' && bytes >= config.oversizedImageBytes) {
          oversizedImages.push({ src, bytes });
        }
      }

      const discoveredSameHostLinks: string[] = [];
      for (const anchor of domInfo.anchors) {
        const normalized = normalizeSameHostUrl(anchor.href, url, targetHost, config.sameHostOnly);
        if (normalized) {
          discoveredSameHostLinks.push(normalized);
          allDiscoveredLinks.push({
            sourcePageUrl: url,
            targetUrl: normalized,
            linkText: anchor.text
          });
        }
      }

      await page.close();

      return {
        url,
        status,
        loadError,
        title: domInfo.title,
        metaDescription: domInfo.metaDescription,
        hasViewportMeta: domInfo.hasViewportMeta,
        mobileOverflowPx,
        oversizedImages,
        consoleErrors,
        failedResources,
        discoveredSameHostLinks: Array.from(new Set(discoveredSameHostLinks)),
        accessibilityIssues,
        screenshots
      };
    }

    let pageCounter = 0;
    while (queue.length > 0 && pages.length < maxPages) {
      const batch: string[] = [];
      while (batch.length < concurrency && queue.length > 0 && pages.length + batch.length < maxPages) {
        const nextUrl = queue.shift()!;
        if (visited.has(nextUrl)) continue;
        if (config.respectRobotsTxt && !isAllowedByRobots(nextUrl, robotsRules)) continue;
        visited.add(nextUrl);
        batch.push(nextUrl);
      }

      if (batch.length === 0) break;

      const batchResults = await Promise.all(
        batch.map((u) => auditSinglePage(u, pageCounter++))
      );

      for (const result of batchResults) {
        pages.push(result);
        for (const link of result.discoveredSameHostLinks) {
          if (!visited.has(link) && !queue.includes(link)) {
            queue.push(link);
          }
        }
      }

      if (queue.length > 0 && pages.length < maxPages && config.delayMs > 0) {
        await new Promise((r) => setTimeout(r, config.delayMs));
      }
    }

    await context.close();
  } finally {
    await browser.close();
  }

  const brokenLinks = await checkBrokenLinks(allDiscoveredLinks, {
    concurrency,
    delayMs: config.delayMs,
    timeoutMs: config.timeoutMs,
    userAgent: config.userAgent
  });

  return { pages, brokenLinks };
}
