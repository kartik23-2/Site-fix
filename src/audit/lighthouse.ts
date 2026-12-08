import fs from 'node:fs/promises';
import path from 'node:path';
import * as chromeLauncher from 'chrome-launcher';
import lighthouse from 'lighthouse';
import { chromium } from 'playwright';
import type { LighthouseMetrics } from '../types.js';

async function runSingleLighthouse(
  url: string,
  formFactor: 'mobile' | 'desktop',
  outputRunDir: string
): Promise<LighthouseMetrics> {
  const reportFileName = `lighthouse-${formFactor}.html`;
  const reportPath = path.join(outputRunDir, reportFileName);

  let chrome: chromeLauncher.LaunchedChrome | undefined;
  try {
    const chromePath = process.env.CHROME_PATH || chromium.executablePath();
    chrome = await chromeLauncher.launch({
      chromePath,
      chromeFlags: [
        '--headless=new',
        '--no-sandbox',
        '--disable-gpu',
        '--disable-dev-shm-usage'
      ]
    });

    const runnerResult = await lighthouse(url, {
      port: chrome.port,
      output: 'html',
      logLevel: 'error',
      formFactor,
      screenEmulation:
        formFactor === 'desktop'
          ? {
              mobile: false,
              width: 1350,
              height: 940,
              deviceScaleFactor: 1,
              disabled: false
            }
          : undefined,
      throttlingMethod: 'simulate'
    });

    if (!runnerResult || !runnerResult.lhr) {
      throw new Error('Lighthouse returned an empty result.');
    }

    const htmlReport = Array.isArray(runnerResult.report)
      ? runnerResult.report[0]
      : runnerResult.report;

    if (typeof htmlReport === 'string' && htmlReport.length > 0) {
      await fs.writeFile(reportPath, htmlReport, 'utf8');
    }

    const { categories, audits } = runnerResult.lhr;
    const toPercent = (val?: number | null): number | null =>
      typeof val === 'number' ? Math.round(val * 100) : null;

    return {
      formFactor,
      performanceScore: toPercent(categories.performance?.score),
      accessibilityScore: toPercent(categories.accessibility?.score),
      bestPracticesScore: toPercent(categories['best-practices']?.score),
      seoScore: toPercent(categories.seo?.score),
      fcpMs: audits['first-contentful-paint']?.numericValue ?? null,
      lcpMs: audits['largest-contentful-paint']?.numericValue ?? null,
      cls: audits['cumulative-layout-shift']?.numericValue ?? null,
      tbtMs: audits['total-blocking-time']?.numericValue ?? null,
      reportRelativePath: reportFileName
    };
  } catch (err) {
    return {
      formFactor,
      performanceScore: null,
      accessibilityScore: null,
      bestPracticesScore: null,
      seoScore: null,
      fcpMs: null,
      lcpMs: null,
      cls: null,
      tbtMs: null,
      reportRelativePath: null,
      error: err instanceof Error ? err.message : String(err)
    };
  } finally {
    if (chrome) {
      try {
        await chrome.kill();
      } catch {
        // Ignore cleanup errors on Windows
      }
    }
  }
}

export async function runLighthouseAudits(
  url: string,
  outputRunDir: string
): Promise<{ mobile: LighthouseMetrics; desktop: LighthouseMetrics }> {
  const mobile = await runSingleLighthouse(url, 'mobile', outputRunDir);
  const desktop = await runSingleLighthouse(url, 'desktop', outputRunDir);
  return { mobile, desktop };
}
