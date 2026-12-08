import fs from 'node:fs/promises';
import path from 'node:path';
import { Command } from 'commander';
import { runBrowserCrawlAudit } from './audit/browser.js';
import { runLighthouseAudits } from './audit/lighthouse.js';
import { queueLeadsToPipeline } from './leads/export.js';
import { generateOutreachDrafts } from './leads/draft.js';
import { dedupeLeadsFile, importLeadsFile } from './leads/import.js';
import { initDeliveryFolder } from './pipeline/delivery.js';
import { defaultAuditConfig, getApprovedAuditQueue, markLeadAudited, resolveDataPath } from './pipeline/store.js';
import { writeFindingsCsv } from './report/csv.js';
import { writeHtmlSummary } from './report/html.js';
import { buildFindingsFromAudit } from './report/rank.js';
import type { AuditConfig, AuditSummary } from './types.js';

async function loadConfig(configPath?: string): Promise<AuditConfig> {
  const base = defaultAuditConfig();
  if (!configPath) return base;
  const raw = await fs.readFile(path.resolve(configPath), 'utf8');
  const parsed = JSON.parse(raw) as Partial<AuditConfig>;
  return {
    ...base,
    ...parsed,
    concurrency: Math.max(1, Math.min(2, parsed.concurrency ?? base.concurrency)),
    maxPages: Math.max(1, Math.min(5, parsed.maxPages ?? base.maxPages))
  };
}

export async function runAuditCommand(options: {
  url: string;
  pages?: number;
  config?: string;
  output?: string;
  noLighthouse?: boolean;
}): Promise<{ outputRunDir: string; summary: AuditSummary }> {
  const config = await loadConfig(options.config);
  if (typeof options.pages === 'number' && Number.isFinite(options.pages)) {
    config.maxPages = Math.max(1, Math.min(5, options.pages));
  }
  if (options.output) {
    config.outputDir = options.output;
  }
  if (options.noLighthouse) {
    config.runLighthouse = false;
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(options.url);
    if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
      throw new Error('Only http:// and https:// URLs are supported.');
    }
  } catch (err) {
    throw new Error(`Invalid URL "${options.url}": ${err instanceof Error ? err.message : String(err)}`);
  }

  const startedAt = new Date().toISOString();
  const timestamp = startedAt.replace(/[:.]/g, '-');
  const hostname = parsedUrl.hostname || 'unknown-host';
  const outputRunDir = path.resolve(config.outputDir, hostname, timestamp);
  await fs.mkdir(outputRunDir, { recursive: true });

  const { pages, brokenLinks } = await runBrowserCrawlAudit(parsedUrl.toString(), config, outputRunDir);

  const rootLoaded = pages[0] && !pages[0].loadError;
  const lighthouse =
    config.runLighthouse && rootLoaded
      ? await runLighthouseAudits(parsedUrl.toString(), outputRunDir)
      : { mobile: null, desktop: null };

  const findings = buildFindingsFromAudit(pages, brokenLinks, lighthouse);
  const completedAt = new Date().toISOString();

  const summary: AuditSummary = {
    targetUrl: parsedUrl.toString(),
    hostname,
    timestamp,
    startedAt,
    completedAt,
    pagesAudited: pages.length,
    maxPages: config.maxPages,
    sameHostOnly: config.sameHostOnly,
    pages,
    brokenLinks,
    lighthouse,
    findings,
    limitations: [
      'Public GET navigation only: no forms submitted, no logins attempted, no private/authenticated routes tested.',
      'Automated accessibility findings use @axe-core/playwright only and do NOT constitute WCAG certification or manual screen-reader/keyboard testing.',
      'No security testing, penetration testing, parameter fuzzing, or vulnerability scanning was performed.',
      'Lighthouse scores depend on local hardware, network conditions, and third-party scripts and are not guaranteed targets.'
    ]
  };

  await fs.writeFile(path.join(outputRunDir, 'raw.json'), JSON.stringify(summary, null, 2), 'utf8');
  await writeFindingsCsv(outputRunDir, findings);
  await writeHtmlSummary(outputRunDir, summary);

  return { outputRunDir, summary };
}

const program = new Command();

program
  .name('site-fix-agent')
  .description('Local-first website QA and performance auditing CLI')
  .version('0.1.0');

program
  .command('audit')
  .requiredOption('--url <url>', 'Public HTTP/HTTPS URL to audit')
  .option('--pages <number>', 'Maximum pages to audit (1-5)', (v) => Number.parseInt(v, 10), 5)
  .option('--config <path>', 'Path to audit JSON config')
  .option('--output <dir>', 'Output directory', 'output')
  .option('--no-lighthouse', 'Skip Lighthouse run')
  .action(async (opts) => {
    const { outputRunDir, summary } = await runAuditCommand({
      url: opts.url,
      pages: opts.pages,
      config: opts.config,
      output: opts.output,
      noLighthouse: opts.lighthouse === false
    });
    console.log(`Audit complete for ${summary.targetUrl}`);
    console.log(`Pages audited: ${summary.pagesAudited} | Findings: ${summary.findings.length}`);
    console.log(`Artifacts written to: ${outputRunDir}`);
  });

program
  .command('leads:import')
  .argument('<file>', 'CSV file to import into data/leads.csv')
  .action(async (file: string) => {
    const res = await importLeadsFile(path.resolve(file), resolveDataPath('leads.csv'));
    console.log(`Imported ${res.added} new lead(s). Total leads: ${res.total}`);
  });

program
  .command('leads:dedupe')
  .action(async () => {
    const res = await dedupeLeadsFile(resolveDataPath('leads.csv'));
    console.log(`Removed ${res.removed} duplicate(s). Remaining leads: ${res.remaining}`);
  });

program
  .command('leads:queue')
  .option('--limit <number>', 'Max leads to queue', (v) => Number.parseInt(v, 10), 10)
  .action(async (opts) => {
    const res = await queueLeadsToPipeline(resolveDataPath('leads.csv'), resolveDataPath('pipeline.csv'), opts.limit);
    console.log(`Queued ${res.queued} lead(s) into data/pipeline.csv`);
  });

program
  .command('pipeline:daily')
  .option('--limit <number>', 'Max approved QUALIFIED leads to audit', (v) => Number.parseInt(v, 10), 5)
  .action(async (opts) => {
    const pipelinePath = resolveDataPath('pipeline.csv');
    const queue = await getApprovedAuditQueue(pipelinePath, opts.limit);
    if (queue.length === 0) {
      console.log('No QUALIFIED leads in data/pipeline.csv to audit.');
      return;
    }
    for (const lead of queue) {
      console.log(`Auditing approved lead: ${lead.company} (${lead.website})`);
      const { summary } = await runAuditCommand({ url: lead.website, pages: 5 });
      const topIssue = summary.findings[0]?.title ?? 'No critical issues detected';
      await markLeadAudited(pipelinePath, lead.website, topIssue);
    }
    console.log(`Completed daily audit run for ${queue.length} approved lead(s).`);
  });

program
  .command('outreach:draft')
  .option('--output <dir>', 'Audit output directory', 'output')
  .action(async (opts) => {
    const res = await generateOutreachDrafts(resolveDataPath('pipeline.csv'), opts.output);
    console.log(`Generated ${res.generated} human-review outreach draft(s).`);
    for (const p of res.draftPaths) {
      console.log(` - ${p}`);
    }
  });

program
  .command('delivery:init')
  .argument('<hostname>', 'Client hostname for delivery package')
  .option('--dir <dir>', 'Base delivery directory', 'delivery')
  .action(async (hostname: string, opts) => {
    const dir = await initDeliveryFolder(hostname, opts.dir);
    console.log(`Initialized delivery package at ${dir}`);
  });

// Only parse CLI args when executed directly (not when imported in tests)
const isMain = process.argv[1] && path.resolve(process.argv[1]).endsWith(path.join('src', 'cli.ts'));
if (isMain) {
  program.parseAsync(process.argv).catch((err) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exitCode = 1;
  });
}
