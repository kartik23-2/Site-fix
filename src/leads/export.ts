import { readLeadsCsv, writeLeadsCsv } from './import.js';
import { rankLeadsForQueue } from './score.js';

export async function queueLeadsToPipeline(
  leadsPath: string,
  pipelinePath: string,
  limit = 10
): Promise<{ queued: number }> {
  const leads = await readLeadsCsv(leadsPath);
  const pipeline = await readLeadsCsv(pipelinePath);
  const existingSites = new Set(pipeline.map((p) => p.website.trim().toLowerCase()));

  const candidates = rankLeadsForQueue(leads).slice(0, limit);
  let queued = 0;

  for (const lead of candidates) {
    const key = lead.website.trim().toLowerCase();
    if (!key || existingSites.has(key)) continue;
    existingSites.add(key);
    pipeline.push({
      ...lead,
      status: lead.status === 'NEW' ? 'QUALIFIED' : lead.status,
      next_action: lead.next_action || 'Run local audit'
    });
    queued++;
  }

  await writeLeadsCsv(pipelinePath, pipeline);
  return { queued };
}
