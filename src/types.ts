export type Severity = 'critical' | 'high' | 'medium' | 'low';

export type FindingCategory =
  | 'http-error'
  | 'failed-resource'
  | 'console-error'
  | 'broken-link'
  | 'meta-seo'
  | 'mobile-overflow'
  | 'performance-asset'
  | 'lighthouse'
  | 'accessibility-automated';

export interface AuditConfig {
  maxPages: number;
  concurrency: number;
  delayMs: number;
  timeoutMs: number;
  sameHostOnly: boolean;
  respectRobotsTxt: boolean;
  oversizedImageBytes: number;
  runLighthouse: boolean;
  outputDir: string;
  userAgent: string;
}

export interface Finding {
  id: string;
  category: FindingCategory;
  severity: Severity;
  score: number;
  pageUrl: string;
  title: string;
  evidence: string;
  likelyImpact: string;
  recommendedFix: string;
  confidence: 'high' | 'medium' | 'low';
}

export interface ConsoleErrorRecord {
  pageUrl: string;
  type: 'console.error' | 'pageerror';
  text: string;
}

export interface FailedResourceRecord {
  pageUrl: string;
  resourceUrl: string;
  resourceType: string;
  status: number | null;
  reason: string;
}

export interface BrokenLinkRecord {
  sourcePageUrl: string;
  targetUrl: string;
  linkText: string;
  status: number | null;
  reason: string;
}

export interface AccessibilityIssue {
  pageUrl: string;
  ruleId: string;
  impact: string;
  description: string;
  helpUrl: string;
  nodesCount: number;
  sampleSelector: string;
}

export interface PageScreenshot {
  pageUrl: string;
  viewport: 'desktop' | 'mobile';
  relativePath: string;
}

export interface PageAuditResult {
  url: string;
  status: number | null;
  loadError?: string;
  title: string;
  metaDescription: string;
  hasViewportMeta: boolean;
  mobileOverflowPx: number;
  oversizedImages: Array<{ src: string; bytes: number }>;
  consoleErrors: ConsoleErrorRecord[];
  failedResources: FailedResourceRecord[];
  discoveredSameHostLinks: string[];
  accessibilityIssues: AccessibilityIssue[];
  screenshots: PageScreenshot[];
}

export interface LighthouseMetrics {
  formFactor: 'mobile' | 'desktop';
  performanceScore: number | null;
  accessibilityScore: number | null;
  bestPracticesScore: number | null;
  seoScore: number | null;
  fcpMs: number | null;
  lcpMs: number | null;
  cls: number | null;
  tbtMs: number | null;
  reportRelativePath: string | null;
  error?: string;
}

export interface AuditSummary {
  targetUrl: string;
  hostname: string;
  timestamp: string;
  startedAt: string;
  completedAt: string;
  pagesAudited: number;
  maxPages: number;
  sameHostOnly: boolean;
  pages: PageAuditResult[];
  brokenLinks: BrokenLinkRecord[];
  lighthouse: {
    mobile: LighthouseMetrics | null;
    desktop: LighthouseMetrics | null;
  };
  findings: Finding[];
  limitations: string[];
}

export type PipelineStatus =
  | 'NEW'
  | 'QUALIFIED'
  | 'AUDITED'
  | 'DRAFT_READY'
  | 'CONTACTED'
  | 'REPLIED'
  | 'CALL/CHAT'
  | 'OFFER_SENT'
  | 'PAID'
  | 'DELIVERING'
  | 'DELIVERED'
  | 'LOST'
  | 'DO_NOT_CONTACT';

export interface LeadRecord {
  company: string;
  website: string;
  contact_page: string;
  source: string;
  observed_issue: string;
  audit_date: string;
  status: PipelineStatus;
  last_contact: string;
  next_action: string;
}
