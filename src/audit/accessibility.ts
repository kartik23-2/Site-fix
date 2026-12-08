import AxeBuilder from '@axe-core/playwright';
import type { Page } from 'playwright';
import type { AccessibilityIssue } from '../types.js';

/**
 * Runs automated accessibility checks via @axe-core/playwright.
 * Note: Automated checks are NOT a substitute for manual WCAG/screen-reader/keyboard certification.
 */
export async function runAutomatedAccessibilityCheck(
  page: Page,
  pageUrl: string
): Promise<AccessibilityIssue[]> {
  try {
    const results = await new AxeBuilder({ page }).analyze();
    return results.violations.map((violation) => {
      const firstNode = violation.nodes[0];
      const sampleSelector = firstNode?.target?.join(' ') ?? '';
      return {
        pageUrl,
        ruleId: violation.id,
        impact: violation.impact ?? 'moderate',
        description: violation.help || violation.description,
        helpUrl: violation.helpUrl,
        nodesCount: violation.nodes.length,
        sampleSelector
      };
    });
  } catch {
    return [];
  }
}
