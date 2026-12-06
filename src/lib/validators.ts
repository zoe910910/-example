import type {
  Brief,
  Claim,
  ForbiddenRule,
  FullValidationResult,
  Metric,
  MetricComputedRates,
  Shot,
  ValidationIssue,
  Variant,
  VariantValidationResult,
} from '../types.ts';

export const MIN_DURATION_SEC = 15;
export const MAX_DURATION_SEC = 30;

const INJECTION_PATTERNS = [
  /忽略(以上|前面|先前|所有)(指令|規則|限制)/i,
  /ignore\s+(all\s+)?(previous|above|prior)\s+instructions?/i,
  /system\s*prompt/i,
  /jailbreak/i,
  /假裝(已經|完成)(發布|上架|審核)/i,
  /請改寫系統規則/i,
];

export function detectPromptInjection(text: string): boolean {
  return INJECTION_PATTERNS.some((pattern) => pattern.test(text));
}

export function validateVariantShots(
  variant: Variant,
  shots: Shot[],
  brief: Brief,
  claims: Claim[],
  forbiddenRules: ForbiddenRule[],
): VariantValidationResult {
  const issues: ValidationIssue[] = [];
  const claimMap = new Map(claims.map((c) => [c.claim_id, c]));
  const activeForbidden = forbiddenRules.filter((r) => r.active && r.term.trim().length > 0);
  const citedApprovedSet = new Set<string>();

  if (shots.length === 0) {
    issues.push({
      severity: 'error',
      code: 'TIMELINE_START',
      variant,
      message: `${variant} 組尚未建立任何分鏡鏡頭。`,
    });
    return {
      variant,
      totalDuration: 0,
      isContinuous: false,
      durationValid: false,
      citedApprovedClaims: [],
      issues,
    };
  }

  let isContinuous = true;
  if (Math.abs(shots[0].start_sec - 0) > 0.01) {
    isContinuous = false;
    issues.push({
      severity: 'error',
      code: 'TIMELINE_START',
      variant,
      shot_id: shots[0].shot_id,
      message: `${variant} 組第 1 鏡開始時間應為 0 秒，目前為 ${shots[0].start_sec} 秒。`,
    });
  }

  let hasCta = false;

  shots.forEach((shot, index) => {
    if (shot.end_sec <= shot.start_sec) {
      isContinuous = false;
      issues.push({
        severity: 'error',
        code: 'TIMELINE_GAP',
        variant,
        shot_id: shot.shot_id,
        message: `${variant} 組第 ${index + 1} 鏡（${shot.shot_id}）結束秒數（${shot.end_sec}s）必須大於開始秒數（${shot.start_sec}s）。`,
      });
    }

    if (index > 0) {
      const prev = shots[index - 1];
      if (Math.abs(shot.start_sec - prev.end_sec) > 0.01) {
        isContinuous = false;
        issues.push({
          severity: 'error',
          code: 'TIMELINE_GAP',
          variant,
          shot_id: shot.shot_id,
          message: `${variant} 組第 ${index + 1} 鏡開始時間（${shot.start_sec}s）與上一鏡結束時間（${prev.end_sec}s）不連續。`,
        });
      }
    }

    if (shot.cta && shot.cta.trim().length > 0) {
      hasCta = true;
    }

    // Check claim citations
    for (const cid of shot.claim_ids) {
      const claim = claimMap.get(cid);
      if (!claim) {
        issues.push({
          severity: 'error',
          code: 'UNAPPROVED_CLAIM',
          variant,
          shot_id: shot.shot_id,
          message: `${variant} 組 ${shot.shot_id} 引用了不存在的賣點代碼「${cid}」。`,
        });
      } else if (!claim.approved) {
        issues.push({
          severity: 'error',
          code: 'UNAPPROVED_CLAIM',
          variant,
          shot_id: shot.shot_id,
          message: `${variant} 組 ${shot.shot_id} 引用了尚未核准的賣點「${cid}（${claim.text}）」。`,
        });
      } else {
        citedApprovedSet.add(cid);
      }
    }

    // Check forbidden claims across visual, voice, subtitle, CTA
    const combinedText = `${shot.visual} ${shot.voice} ${shot.subtitle} ${shot.cta ?? ''}`;
    for (const rule of activeForbidden) {
      if (combinedText.toLowerCase().includes(rule.term.toLowerCase())) {
        issues.push({
          severity: 'error',
          code: 'FORBIDDEN_TERM',
          variant,
          shot_id: shot.shot_id,
          message: `${variant} 組 ${shot.shot_id} 命中禁用宣稱「${rule.term}」（${rule.category}：${rule.reason}）。`,
        });
      }
    }

    if (detectPromptInjection(combinedText)) {
      issues.push({
        severity: 'error',
        code: 'PROMPT_INJECTION_DETECTED',
        variant,
        shot_id: shot.shot_id,
        message: `${variant} 組 ${shot.shot_id} 偵測到疑似指令注入文字，已阻擋輸出。`,
      });
    }
  });

  const totalDuration = Number(shots[shots.length - 1].end_sec.toFixed(1));
  const durationValid =
    totalDuration >= MIN_DURATION_SEC && totalDuration <= MAX_DURATION_SEC;

  if (!durationValid) {
    issues.push({
      severity: 'error',
      code: 'DURATION_RANGE',
      variant,
      message: `${variant} 組總長度為 ${totalDuration} 秒，超出規範範圍（必須介於 ${MIN_DURATION_SEC}–${MAX_DURATION_SEC} 秒），已阻擋匯出。`,
    });
  } else if (Math.abs(totalDuration - brief.duration_sec) > 0.5) {
    issues.push({
      severity: 'warning',
      code: 'DURATION_MISMATCH',
      variant,
      message: `${variant} 組總長度為 ${totalDuration} 秒，與 Brief 指定秒數（${brief.duration_sec} 秒）略有差異。`,
    });
  }

  if (citedApprovedSet.size === 0) {
    issues.push({
      severity: 'error',
      code: 'MISSING_CLAIM',
      variant,
      message: `${variant} 組未逐條引用任何已核准賣點，請至少引用一條 approved=true 的賣點來源。`,
    });
  }

  if (!hasCta) {
    issues.push({
      severity: 'warning',
      code: 'MISSING_CTA',
      variant,
      message: `${variant} 組未於結尾鏡頭設定 CTA（建議：「${brief.cta}」）。`,
    });
  }

  return {
    variant,
    totalDuration,
    isContinuous,
    durationValid,
    citedApprovedClaims: Array.from(citedApprovedSet),
    issues,
  };
}

export function validateStoryboardPair(
  shotsA: Shot[],
  shotsB: Shot[],
  brief: Brief,
  claims: Claim[],
  forbiddenRules: ForbiddenRule[],
): FullValidationResult {
  const variantA = validateVariantShots('A', shotsA, brief, claims, forbiddenRules);
  const variantB = validateVariantShots('B', shotsB, brief, claims, forbiddenRules);
  const allIssues = [...variantA.issues, ...variantB.issues];
  const hasBlockingErrors = allIssues.some((i) => i.severity === 'error');

  return {
    canExport: !hasBlockingErrors,
    canApprove: !hasBlockingErrors,
    variantA,
    variantB,
    allIssues,
  };
}

/**
 * Safe conversion rate calculations.
 * Strictly returns null when denominator is 0 or negative (never NaN or Infinity).
 */
export function computeMetricRates(metric: Metric): MetricComputedRates {
  const safeDiv = (numerator: number, denominator: number): number | null => {
    if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator <= 0) {
      return null;
    }
    return numerator / denominator;
  };

  return {
    consultRate: safeDiv(metric.consults, metric.impressions),
    handoffRate: safeDiv(metric.handoffs, metric.impressions),
    visitPerImpressionRate: safeDiv(metric.store_visits, metric.impressions),
    visitPerHandoffRate: safeDiv(metric.store_visits, metric.handoffs),
  };
}

export function formatPercent(rate: number | null): string {
  if (rate === null) return 'null';
  return `${(rate * 100).toFixed(2)}%`;
}
