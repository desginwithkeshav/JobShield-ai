export type ScanType = 'message' | 'document' | 'url';

export type RiskLevel = 'Low' | 'Medium' | 'High' | 'Critical';

export type Severity = 'low' | 'medium' | 'high' | 'critical';

export type ConfidenceLevel = 'Low' | 'Medium' | 'High';

export interface RuleFinding {
  id: string;
  category: string;
  title: string;
  severity: Severity;
  weight: number;
  evidence: string;
  explanation: string;
}

export interface WarningSign {
  title: string;
  severity: Severity;
  evidence: string;
  source: 'rule' | 'ai' | 'both';
  detail: string;
}

export interface GroundedSource {
  url: string;
  title?: string;
}

export interface AIAnalysisPayload {
  aiRiskScore: number;
  summary: string;
  evidenceBasedExplanation: string;
  warningSigns: Array<{
    title: string;
    severity: Severity;
    evidence: string;
    detail: string;
  }>;
  positiveSignals: string[];
  recommendedSteps: string[];
  confidence: ConfidenceLevel;
  limitations: string[];
  domainVerification?: {
    claimedCompany?: string;
    officialDomainFound?: string;
    emailDomainMatch?: 'match' | 'mismatch' | 'unknown' | 'not_provided';
    careerPagePresence?: 'confirmed' | 'unverified' | 'suspicious' | 'unknown';
    scamReportsFound?: 'none_found' | 'mentions_found' | 'unknown';
    notes: string;
  };
  extractedHighlights?: {
    roleTitle?: string;
    companyName?: string;
    compensationMentioned?: string;
    contactChannel?: string;
    feeMentioned?: string;
  };
  groundedSources?: GroundedSource[];
}

export interface HybridBreakdown {
  clientRuleScore: number;
  aiScore: number;
  clientRuleWeight: number;
  aiWeight: number;
  finalScore: number;
  ruleFindings: RuleFinding[];
}

export interface ScanInputSnapshot {
  label: string;
  contentPreview: string;
  rawText?: string;
  companyName?: string;
  recruiterEmail?: string;
  url?: string;
  fileName?: string;
  fileMimeType?: string;
  fileSizeBytes?: number;
}

export interface ScanRecord {
  id: string;
  createdAt: string;
  type: ScanType;
  title: string;
  subjectLabel: string;
  riskScore: number;
  riskLevel: RiskLevel;
  confidence: ConfidenceLevel;
  summary: string;
  evidenceBasedExplanation: string;
  warningSigns: WarningSign[];
  positiveSignals: string[];
  recommendedSteps: string[];
  limitations: string[];
  breakdown: HybridBreakdown;
  inputSnapshot: ScanInputSnapshot;
  domainVerification?: AIAnalysisPayload['domainVerification'];
  extractedHighlights?: AIAnalysisPayload['extractedHighlights'];
  groundedSources?: GroundedSource[];
  isSample?: boolean;
}

export interface ScanRepository {
  list(): Promise<ScanRecord[]>;
  getById(id: string): Promise<ScanRecord | null>;
  save(record: ScanRecord): Promise<ScanRecord>;
  remove(id: string): Promise<void>;
  clearAll(): Promise<void>;
}

export type AppView = 'landing' | 'dashboard' | 'scanner' | 'report' | 'history' | 'profile' | 'admin';
