import fs from 'node:fs/promises';
import path from 'node:path';
import { stringify } from 'csv-stringify/sync';
import type { Finding } from '../types.js';

export function findingsToCsv(findings: Finding[]): string {
  const rows = findings.map((f) => ({
    id: f.id,
    severity: f.severity,
    score: f.score,
    category: f.category,
    page_url: f.pageUrl,
    title: f.title,
    evidence: f.evidence,
    likely_impact: f.likelyImpact,
    recommended_fix: f.recommendedFix,
    confidence: f.confidence
  }));

  return stringify(rows, {
    header: true,
    columns: [
      'id',
      'severity',
      'score',
      'category',
      'page_url',
      'title',
      'evidence',
      'likely_impact',
      'recommended_fix',
      'confidence'
    ]
  });
}

export async function writeFindingsCsv(outputRunDir: string, findings: Finding[]): Promise<string> {
  const csvPath = path.join(outputRunDir, 'findings.csv');
  await fs.writeFile(csvPath, findingsToCsv(findings), 'utf8');
  return csvPath;
}
