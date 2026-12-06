export type DataKind = 'synthetic' | 'actual';
export type Variant = 'A' | 'B';
export type UserRole = 'editor' | 'reviewer';
export type ReviewStatus = 'draft' | 'approved' | 'rejected';

export interface Brief {
  brief_id: string;
  product_id: string;
  product_name: string;
  audience: string;
  scenario: string;
  duration_sec: number;
  cta: string;
  ab_variable: string;
  variant_a_angle: string;
  variant_b_angle: string;
  brand_tone: string;
  material_license_note: string;
  data_kind: DataKind;
}

export interface Claim {
  claim_id: string;
  product_id: string;
  text: string;
  source_id: string;
  locator: string;
  approved: boolean;
  approver: string;
  source_version: string;
  data_kind: DataKind;
}

export interface Shot {
  shot_id: string;
  variant: Variant;
  start_sec: number;
  end_sec: number;
  visual: string;
  voice: string;
  subtitle: string;
  claim_ids: string[];
  cta: string | null;
}

export interface Metric {
  id: string;
  campaign_id: string;
  brief_id: string;
  variant: Variant;
  period: string;
  attribution_window: string;
  impressions: number;
  consults: number;
  handoffs: number;
  store_visits: number;
  data_kind: DataKind;
  notes: string;
}

export interface ForbiddenRule {
  id: string;
  category: '健康功效' | '酒類規範' | '價格優惠' | '絕對化宣稱' | '著作權／授權';
  term: string;
  reason: string;
  active: boolean;
}

export interface StoryboardVersion {
  version: number;
  created_at: string;
  author_role: UserRole;
  author_name: string;
  change_note: string;
  brief_id: string;
  ab_variable: string;
  variant_a_angle: string;
  variant_b_angle: string;
  shots_a: Shot[];
  shots_b: Shot[];
  review_status: ReviewStatus;
  reviewer_name: string | null;
  reviewed_at: string | null;
  review_notes: string;
  generation_source: 'synthetic_seed' | 'gemini' | 'manual_edit' | 'test_case';
}

export interface ValidationIssue {
  severity: 'error' | 'warning';
  code:
    | 'DURATION_RANGE'
    | 'DURATION_MISMATCH'
    | 'TIMELINE_GAP'
    | 'TIMELINE_START'
    | 'UNAPPROVED_CLAIM'
    | 'MISSING_CLAIM'
    | 'FORBIDDEN_TERM'
    | 'MISSING_CTA'
    | 'PROMPT_INJECTION_DETECTED';
  variant: Variant | 'BOTH';
  shot_id?: string;
  message: string;
}

export interface VariantValidationResult {
  variant: Variant;
  totalDuration: number;
  isContinuous: boolean;
  durationValid: boolean;
  citedApprovedClaims: string[];
  issues: ValidationIssue[];
}

export interface FullValidationResult {
  canExport: boolean;
  canApprove: boolean;
  variantA: VariantValidationResult;
  variantB: VariantValidationResult;
  allIssues: ValidationIssue[];
}

export interface GovernanceChecklist {
  direction_confirmed: boolean;
  audience_tone_confirmed: boolean;
  products_forbidden_confirmed: boolean;
  materials_license_confirmed: boolean;
  cta_metrics_confirmed: boolean;
  reviewer_confirmed: boolean;
  reviewer_name: string;
  editor_name: string;
  brand_tone_policy: string;
  material_policy: string;
  metrics_denominator_policy: string;
  attribution_window_policy: string;
}

export interface AuditEntry {
  id: string;
  timestamp: string;
  role: UserRole;
  actor: string;
  action: string;
  target: string;
  detail: string;
}

export interface MetricComputedRates {
  consultRate: number | null;
  handoffRate: number | null;
  visitPerImpressionRate: number | null;
  visitPerHandoffRate: number | null;
}
