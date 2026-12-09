import fs from 'node:fs/promises';
import path from 'node:path';
import { parse } from 'csv-parse/sync';
import { stringify } from 'csv-stringify/sync';
import type { LeadRecord, PipelineStatus } from '../types.js';

export const LEAD_COLUMNS: Array<keyof LeadRecord> = [
  'company',
  'website',
  'contact_page',
  'source',
  'observed_issue',
  'audit_date',
  'status',
  'last_contact',
  'next_action'
];

export const VALID_STATUSES: PipelineStatus[] = [
  'NEW',
  'QUALIFIED',
  'AUDITED',
  'DRAFT_READY',
  'CONTACTED',
  'REPLIED',
  'CALL/CHAT',
  'OFFER_SENT',
  'PAID',
  'DELIVERING',
  'DELIVERED',
  'LOST',
  'DO_NOT_CONTACT'
];

export function normalizeWebsiteKey(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl.trim().startsWith('http') ? rawUrl.trim() : `https://${rawUrl.trim()}`);
    return parsed.hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return rawUrl.trim().toLowerCase();
  }
}

export async function readLeadsCsv(filePath: string): Promise<LeadRecord[]> {
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    if (!raw.trim()) return [];
    const records = parse(raw, {
      bom: true,
      columns: true,
      skip_empty_lines: true,
      trim: true
    }) as Array<Record<string, string>>;

    return records.map((row) => {
      const rawStatus = (row.status || 'NEW').toUpperCase() as PipelineStatus;
      const status = VALID_STATUSES.includes(rawStatus) ? rawStatus : 'NEW';
      return {
        company: row.company ?? '',
        website: row.website || row.url || '',
        contact_page: row.contact_page ?? row.public_contact_page ?? '',
        source: row.source ?? row.source_url ?? '',
        observed_issue: row.observed_issue ?? row.public_evidence ?? row.confirmed_findings ?? '',
        audit_date: row.audit_date ?? '',
        status,
        last_contact: row.last_contact ?? '',
        next_action: row.next_action ?? ''
      };
    });
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
      return [];
    }
    throw err;
  }
}

export async function writeLeadsCsv(filePath: string, leads: LeadRecord[]): Promise<void> {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  const csv = stringify(leads, { header: true, columns: LEAD_COLUMNS });
  await fs.writeFile(filePath, csv, 'utf8');
}

export async function importLeadsFile(inboxPath: string, targetLeadsPath: string): Promise<{ added: number; total: number }> {
  const incoming = await readLeadsCsv(inboxPath);
  const existing = await readLeadsCsv(targetLeadsPath);
  const seen = new Set(existing.map((l) => normalizeWebsiteKey(l.website)));

  let added = 0;
  for (const lead of incoming) {
    if (!lead.website) continue;
    const key = normalizeWebsiteKey(lead.website);
    if (seen.has(key)) continue;
    seen.add(key);
    existing.push(lead);
    added++;
  }

  await writeLeadsCsv(targetLeadsPath, existing);
  return { added, total: existing.length };
}

export async function dedupeLeadsFile(leadsPath: string): Promise<{ removed: number; remaining: number }> {
  const existing = await readLeadsCsv(leadsPath);
  const seen = new Set<string>();
  const deduped: LeadRecord[] = [];

  for (const lead of existing) {
    const key = normalizeWebsiteKey(lead.website);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    deduped.push(lead);
  }

  await writeLeadsCsv(leadsPath, deduped);
  return { removed: existing.length - deduped.length, remaining: deduped.length };
}
