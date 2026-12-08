import fs from 'node:fs/promises';
import path from 'node:path';

export async function initDeliveryFolder(
  targetHostname: string,
  baseDir = 'delivery'
): Promise<string> {
  const safeHost = targetHostname.replace(/[^a-zA-Z0-9._-]/g, '_');
  const root = path.resolve(baseDir, safeHost);

  await fs.mkdir(path.join(root, 'before', 'screenshots'), { recursive: true });
  await fs.mkdir(path.join(root, 'after', 'screenshots'), { recursive: true });
  await fs.mkdir(path.join(root, 'patch'), { recursive: true });

  const readme = `# Delivery Package — ${targetHostname}

## Contents
- \`executive-summary.html\` — Prioritized findings, before/after comparison, and scope notes
- \`findings.csv\` — Full machine-readable findings list
- \`before/\` — Initial Lighthouse mobile/desktop reports and screenshots
- \`after/\` — Post-fix Lighthouse mobile/desktop reports and screenshots
- \`patch/changes.diff\` — Git diff or patch instructions for implemented fixes

## Scope & Limitations
- Covers up to 5 public pages and up to 2 authorized low-risk fixes.
- Automated accessibility checks (@axe-core/playwright) are NOT formal WCAG certification.
- No security testing, penetration testing, or guaranteed Lighthouse scores.
`;

  await fs.writeFile(path.join(root, 'README.md'), readme, 'utf8');
  await fs.writeFile(path.join(root, 'patch', 'changes.diff'), '# Add git diff or patch instructions here\n', 'utf8');

  return root;
}
