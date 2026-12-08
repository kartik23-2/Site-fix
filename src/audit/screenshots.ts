import fs from 'node:fs/promises';
import path from 'node:path';
import type { Page } from 'playwright';
import type { PageScreenshot } from '../types.js';

export function sanitizePageSlug(pageUrl: string, index: number): string {
  try {
    const parsed = new URL(pageUrl);
    const raw = (parsed.pathname === '/' ? 'home' : parsed.pathname)
      .replace(/^\/+|\/+$/g, '')
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .slice(0, 50);
    return `${String(index + 1).padStart(2, '0')}-${raw || 'page'}`;
  } catch {
    return `${String(index + 1).padStart(2, '0')}-page`;
  }
}

export async function capturePageScreenshots(
  page: Page,
  pageUrl: string,
  pageIndex: number,
  outputRunDir: string
): Promise<PageScreenshot[]> {
  const screenshotsDir = path.join(outputRunDir, 'screenshots');
  await fs.mkdir(screenshotsDir, { recursive: true });

  const slug = sanitizePageSlug(pageUrl, pageIndex);
  const results: PageScreenshot[] = [];

  // Desktop viewport
  await page.setViewportSize({ width: 1366, height: 768 });
  const desktopFile = `${slug}-desktop.png`;
  await page.screenshot({
    path: path.join(screenshotsDir, desktopFile),
    fullPage: false
  });
  results.push({
    pageUrl,
    viewport: 'desktop',
    relativePath: `screenshots/${desktopFile}`
  });

  // Mobile viewport
  await page.setViewportSize({ width: 390, height: 844 });
  const mobileFile = `${slug}-mobile.png`;
  await page.screenshot({
    path: path.join(screenshotsDir, mobileFile),
    fullPage: false
  });
  results.push({
    pageUrl,
    viewport: 'mobile',
    relativePath: `screenshots/${mobileFile}`
  });

  return results;
}
