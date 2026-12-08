import type { LeadRecord } from '../types.js';

export function scoreLead(lead: LeadRecord): number {
  let score = 0;
  if (lead.website) score += 20;
  if (lead.contact_page) score += 25;
  if (lead.observed_issue) score += 30;
  if (lead.status === 'QUALIFIED') score += 15;
  if (lead.status === 'NEW') score += 10;
  if (lead.status === 'DO_NOT_CONTACT' || lead.status === 'LOST') score = -100;
  return score;
}

export function rankLeadsForQueue(leads: LeadRecord[]): LeadRecord[] {
  return [...leads]
    .filter((l) => l.status === 'NEW' || l.status === 'QUALIFIED')
    .sort((a, b) => scoreLead(b) - scoreLead(a));
}
