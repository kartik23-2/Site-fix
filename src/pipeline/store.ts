import path from 'node:path';
import { readLeadsCsv, writeLeadsCsv } from '../leads/import.js';
import type { AuditConfig, LeadRecord } from '../types.js';

export async function getApprovedAuditQueue(pipelinePath: string, limit = 5): Promise<LeadRecord[]> {
  const rows = await readLeadsCsv(pipelinePath);
  return rows
    .filter((r) => r.status === 'QUALIFIED' && r.website.startsWith('http'))
    .slice(0, limit);
}

export async function markLeadAudited(
  pipelinePath: string,
  website: string,
  topIssue: string
): Promise<void> {
  const rows = await readLeadsCsv(pipelinePath);
  const today = new Date().toISOString().slice(0, 10);

  const updated = rows.map((row) => {
    if (row.website === website) {
      return {
        ...row,
        observed_issue: topIssue || row.observed_issue,
        audit_date: today,
        status: 'AUDITED' as const,
        next_action: 'Human review & draft outreach'
      };
    }
    return row;
  });

  await writeLeadsCsv(pipelinePath, updated);
}

export function resolveDataPath(fileName: string): string {
  return path.resolve(process.cwd(), 'data', fileName);
}

export function defaultAuditConfig(): AuditConfig {
  return {
    maxPages: 5,
    concurrency: 2,
    delayMs: 750,
    timeoutMs: 20000,
    sameHostOnly: true,
    respectRobotsTxt: true,
    oversizedImageBytes: 300000,
    runLighthouse: true,
    outputDir: 'output',
    userAgent:
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 site-fix-agent/0.1'
  };
}
