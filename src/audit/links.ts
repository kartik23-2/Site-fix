import type { BrokenLinkRecord } from '../types.js';

export interface DiscoveredLink {
  sourcePageUrl: string;
  targetUrl: string;
  linkText: string;
}

export function normalizeSameHostUrl(rawHref: string, baseUrl: string, targetHost: string, sameHostOnly: boolean): string | null {
  try {
    const trimmed = rawHref.trim();
    if (
      !trimmed ||
      trimmed.startsWith('#') ||
      trimmed.startsWith('mailto:') ||
      trimmed.startsWith('tel:') ||
      trimmed.startsWith('javascript:')
    ) {
      return null;
    }
    const resolved = new URL(trimmed, baseUrl);
    if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') {
      return null;
    }
    if (sameHostOnly && resolved.hostname !== targetHost) {
      return null;
    }
    resolved.hash = '';
    return resolved.toString();
  } catch {
    return null;
  }
}

export async function checkBrokenLinks(
  links: DiscoveredLink[],
  options: {
    concurrency: number;
    delayMs: number;
    timeoutMs: number;
    userAgent: string;
  }
): Promise<BrokenLinkRecord[]> {
  const uniqueTargets = new Map<string, DiscoveredLink>();
  for (const link of links) {
    if (!uniqueTargets.has(link.targetUrl)) {
      uniqueTargets.set(link.targetUrl, link);
    }
  }

  const queue = Array.from(uniqueTargets.values());
  const broken: BrokenLinkRecord[] = [];
  const workerCount = Math.max(1, Math.min(2, options.concurrency));

  async function worker(): Promise<void> {
    while (queue.length > 0) {
      const item = queue.shift();
      if (!item) break;

      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), options.timeoutMs);
        let response: Response;
        try {
          response = await fetch(item.targetUrl, {
            method: 'GET',
            redirect: 'follow',
            signal: controller.signal,
            headers: {
              'User-Agent': options.userAgent
            }
          });
        } finally {
          clearTimeout(timer);
        }

        if (response.status >= 400) {
          broken.push({
            sourcePageUrl: item.sourcePageUrl,
            targetUrl: item.targetUrl,
            linkText: item.linkText,
            status: response.status,
            reason: `HTTP ${response.status} ${response.statusText}`.trim()
          });
        }
      } catch (err) {
        broken.push({
          sourcePageUrl: item.sourcePageUrl,
          targetUrl: item.targetUrl,
          linkText: item.linkText,
          status: null,
          reason: err instanceof Error ? err.message : 'Request failed'
        });
      }

      if (options.delayMs > 0) {
        await new Promise((r) => setTimeout(r, Math.min(options.delayMs, 500)));
      }
    }
  }

  await Promise.all(Array.from({ length: workerCount }, () => worker()));
  return broken;
}
