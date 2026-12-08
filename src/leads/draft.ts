import fs from 'node:fs/promises';
import path from 'node:path';
import { readLeadsCsv, writeLeadsCsv } from '../leads/import.js';
import type { AuditSummary, LeadRecord } from '../types.js';

export function buildOutreachDraft(lead: LeadRecord, summary: AuditSummary): string {
  const topFindings = summary.findings.slice(0, 2);
  const issueLines =
    topFindings.length > 0
      ? topFindings.map((f) => `- ${f.title}: ${f.evidence}`).join('\n')
      : `- ${lead.observed_issue || 'No major automated issues detected'}`;

  const companyName = lead.company || summary.hostname;

  return `# Outreach Draft — ${companyName}

- **Website:** ${lead.website}
- **Public Contact Page:** ${lead.contact_page || '(check website footer/contact page)'}
- **Audit Summary:** output/${summary.hostname}/${summary.timestamp}/summary.html
- **Status:** ${lead.status}

## Direct Founder / Business Version

Hi there — I was looking at ${companyName}'s public site (${lead.website}) and noticed ${topFindings.length || 1} reproducible technical issue(s):

${issueLines}

I run a small 48-hour Website Performance + QA Fix Sprint. I can send you the screenshots first; if the issues are worth fixing, my pilot is ₹2,999 (or US$49) and includes a 5-page review plus up to 2 authorized fixes. No subscription. If this isn't relevant, no need to reply.

## Agency White-Label Version

Hi there — I saw that ${companyName} builds and maintains client sites. I have a local QA tool that generates repeatable performance, broken-resource, browser-error, and basic automated-accessibility reports, and I handle the fixes as a white-label 48-hour sprint. I found a reproducible issue on ${lead.website} that I can show you without needing access. Pilot is $49 (or ₹2,999) for one site; no ongoing commitment. Interested in seeing the sample finding?
`;
}

export async function generateOutreachDrafts(
  pipelinePath: string,
  outputBaseDir = 'output'
): Promise<{ generated: number; draftPaths: string[] }> {
  const leads = await readLeadsCsv(pipelinePath);
  const draftPaths: string[] = [];
  const draftsDir = path.resolve(outputBaseDir, 'drafts');
  await fs.mkdir(draftsDir, { recursive: true });

  const updated = [...leads];
  for (let i = 0; i < updated.length; i++) {
    const lead = updated[i];
    if (lead.status !== 'AUDITED') continue;

    let hostname = '';
    try {
      hostname = new URL(lead.website).hostname;
    } catch {
      continue;
    }

    const hostDir = path.resolve(outputBaseDir, hostname);
    let latestSummary: AuditSummary | null = null;
    try {
      const runs = (await fs.readdir(hostDir)).sort().reverse();
      if (runs.length > 0) {
        const raw = await fs.readFile(path.join(hostDir, runs[0], 'raw.json'), 'utf8');
        latestSummary = JSON.parse(raw) as AuditSummary;
      }
    } catch {
      latestSummary = null;
    }

    if (!latestSummary) continue;

    const draftFile = path.join(draftsDir, `${hostname}.md`);
    await fs.writeFile(draftFile, buildOutreachDraft(lead, latestSummary), 'utf8');
    draftPaths.push(draftFile);

    updated[i] = {
      ...lead,
      status: 'DRAFT_READY',
      next_action: 'Human review & manual send'
    };
  }

  await writeLeadsCsv(pipelinePath, updated);
  return { generated: draftPaths.length, draftPaths };
}
