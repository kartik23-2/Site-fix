import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildOutreachDraft } from '../src/leads/draft.js';
import { readLeadsCsv } from '../src/leads/import.js';
import { initDeliveryFolder } from '../src/pipeline/delivery.js';
import type { AuditSummary, LeadRecord } from '../src/types.js';

describe('outreach draft and delivery scaffold', () => {
  it('builds personalized outreach draft with concrete evidence and pilot price', () => {
    const lead: LeadRecord = {
      company: 'Acme SaaS',
      website: 'https://acme.example.com',
      contact_page: 'https://acme.example.com/contact',
      source: 'public',
      observed_issue: 'Slow hero image',
      audit_date: '2026-12-08',
      status: 'AUDITED',
      last_contact: '',
      next_action: ''
    };
    const summary: AuditSummary = {
      targetUrl: 'https://acme.example.com',
      hostname: 'acme.example.com',
      timestamp: '2026-12-08T10-00-00-000Z',
      startedAt: '2026-12-08T10:00:00.000Z',
      completedAt: '2026-12-08T10:01:00.000Z',
      pagesAudited: 3,
      maxPages: 5,
      sameHostOnly: true,
      pages: [],
      brokenLinks: [],
      lighthouse: { mobile: null, desktop: null },
      findings: [
        {
          id: 'F-001',
          category: 'performance-asset',
          severity: 'high',
          score: 80,
          pageUrl: 'https://acme.example.com',
          title: 'Oversized image asset (1200 KB)',
          evidence: 'hero.png transferred 1200 KB',
          likelyImpact: 'Slow LCP',
          recommendedFix: 'Compress to WebP',
          confidence: 'high'
        }
      ],
      limitations: []
    };

    const draft = buildOutreachDraft(lead, summary);
    expect(draft).toContain('Acme SaaS');
    expect(draft).toContain('Oversized image asset (1200 KB)');
    expect(draft).toContain('₹2,999');
    expect(draft).toContain('US$49');
  });

  it('creates expected delivery folder structure', async () => {
    const tmpBase = await fs.mkdtemp(path.join(os.tmpdir(), 'sfa-delivery-'));
    const root = await initDeliveryFolder('acme.example.com', tmpBase);

    const readme = await fs.readFile(path.join(root, 'README.md'), 'utf8');
    const diff = await fs.readFile(path.join(root, 'patch', 'changes.diff'), 'utf8');
    expect(readme).toContain('acme.example.com');
    expect(diff).toContain('git diff');

    await fs.rm(tmpBase, { recursive: true, force: true });
  });

  it('parses UTF-8 BOM CSV with confirmed_findings and source_url columns', async () => {
    const tmpBase = await fs.mkdtemp(path.join(os.tmpdir(), 'sfa-leads-'));
    const csvPath = path.join(tmpBase, 'inbox.csv');
    await fs.writeFile(
      csvPath,
      '\uFEFFcompany,website,confirmed_findings,status,contact_page,source_url\nAcme,https://acme.example,Contrast issue,completed,https://acme.example/contact,https://source.example\n',
      'utf8'
    );

    const leads = await readLeadsCsv(csvPath);
    expect(leads).toHaveLength(1);
    expect(leads[0].company).toBe('Acme');
    expect(leads[0].website).toBe('https://acme.example');
    expect(leads[0].observed_issue).toBe('Contrast issue');
    expect(leads[0].status).toBe('NEW');
    expect(leads[0].source).toBe('https://source.example');

    await fs.rm(tmpBase, { recursive: true, force: true });
  });
});
