import { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  ClipboardList,
  Clapperboard,
  RotateCcw,
  ShieldCheck,
  UserCheck,
  UserPen,
} from 'lucide-react';
import type {
  AuditEntry,
  Brief,
  Claim,
  ForbiddenRule,
  GovernanceChecklist,
  Metric,
  Shot,
  StoryboardVersion,
  UserRole,
} from './types.ts';
import {
  INITIAL_AUDIT_LOG,
  INITIAL_BRIEFS,
  INITIAL_CLAIMS,
  INITIAL_FORBIDDEN_RULES,
  INITIAL_GOVERNANCE,
  INITIAL_METRICS,
  INITIAL_STORYBOARDS,
} from './data/syntheticSeed.ts';
import { BriefPage } from './components/BriefPage.tsx';
import { StoryboardPage } from './components/StoryboardPage.tsx';
import { MetricsPage } from './components/MetricsPage.tsx';
import { GovernancePage } from './components/GovernancePage.tsx';
import type { PipelineStep } from './components/KitchenToolWorkbench.tsx';
import {
  detectPromptInjection,
  validateStoryboardPair,
} from './lib/validators.ts';

type NavTab = 'brief' | 'storyboard' | 'metrics' | 'governance';

const STORAGE_KEY = 'baolong_short_video_ab_workspace_v1';

interface PersistedWorkspace {
  briefs: Brief[];
  claims: Claim[];
  forbiddenRules: ForbiddenRule[];
  storyboards: Record<string, StoryboardVersion[]>;
  metrics: Metric[];
  governance: GovernanceChecklist;
  auditLog: AuditEntry[];
}

function nowTimestamp(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function loadWorkspace(): PersistedWorkspace {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        briefs: INITIAL_BRIEFS,
        claims: INITIAL_CLAIMS,
        forbiddenRules: INITIAL_FORBIDDEN_RULES,
        storyboards: INITIAL_STORYBOARDS,
        metrics: INITIAL_METRICS,
        governance: INITIAL_GOVERNANCE,
        auditLog: INITIAL_AUDIT_LOG,
      };
    }
    const parsed = JSON.parse(raw) as Partial<PersistedWorkspace>;
    return {
      briefs: Array.isArray(parsed.briefs) && parsed.briefs.length > 0 ? parsed.briefs : INITIAL_BRIEFS,
      claims: Array.isArray(parsed.claims) ? parsed.claims : INITIAL_CLAIMS,
      forbiddenRules: Array.isArray(parsed.forbiddenRules)
        ? parsed.forbiddenRules
        : INITIAL_FORBIDDEN_RULES,
      storyboards:
        parsed.storyboards && typeof parsed.storyboards === 'object'
          ? parsed.storyboards
          : INITIAL_STORYBOARDS,
      metrics: Array.isArray(parsed.metrics) ? parsed.metrics : INITIAL_METRICS,
      governance: parsed.governance ? { ...INITIAL_GOVERNANCE, ...parsed.governance } : INITIAL_GOVERNANCE,
      auditLog: Array.isArray(parsed.auditLog) ? parsed.auditLog : INITIAL_AUDIT_LOG,
    };
  } catch {
    return {
      briefs: INITIAL_BRIEFS,
      claims: INITIAL_CLAIMS,
      forbiddenRules: INITIAL_FORBIDDEN_RULES,
      storyboards: INITIAL_STORYBOARDS,
      metrics: INITIAL_METRICS,
      governance: INITIAL_GOVERNANCE,
      auditLog: INITIAL_AUDIT_LOG,
    };
  }
}

export default function App() {
  const initial = useMemo(() => loadWorkspace(), []);

  const [activeTab, setActiveTab] = useState<NavTab>('brief');
  const [role, setRole] = useState<UserRole>('editor');
  const [briefs, setBriefs] = useState<Brief[]>(initial.briefs);
  const [activeBriefId, setActiveBriefId] = useState<string>(
    initial.briefs[0]?.brief_id ?? 'B01',
  );
  const [claims, setClaims] = useState<Claim[]>(initial.claims);
  const [forbiddenRules, setForbiddenRules] = useState<ForbiddenRule[]>(
    initial.forbiddenRules,
  );
  const [storyboards, setStoryboards] = useState<Record<string, StoryboardVersion[]>>(
    initial.storyboards,
  );
  const [selectedVersions, setSelectedVersions] = useState<Record<string, number>>({});
  const [metrics, setMetrics] = useState<Metric[]>(initial.metrics);
  const [governance, setGovernance] = useState<GovernanceChecklist>(initial.governance);
  const [auditLog, setAuditLog] = useState<AuditEntry[]>(initial.auditLog);

  const [isGenerating, setIsGenerating] = useState(false);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [generationErrorCode, setGenerationErrorCode] = useState<string | null>(null);
  const [followUpQuestions, setFollowUpQuestions] = useState<string[]>([]);

  useEffect(() => {
    const payload: PersistedWorkspace = {
      briefs,
      claims,
      forbiddenRules,
      storyboards,
      metrics,
      governance,
      auditLog,
    };
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota exceptions gracefully
    }
  }, [briefs, claims, forbiddenRules, storyboards, metrics, governance, auditLog]);

  const activeBrief = briefs.find((b) => b.brief_id === activeBriefId) ?? briefs[0];
  const actorName = role === 'reviewer' ? governance.reviewer_name : governance.editor_name;

  const enterpriseConfirmed =
    governance.direction_confirmed &&
    governance.audience_tone_confirmed &&
    governance.products_forbidden_confirmed &&
    governance.materials_license_confirmed &&
    governance.cta_metrics_confirmed &&
    governance.reviewer_confirmed;

  const appendAudit = (action: string, target: string, detail: string) => {
    const entry: AuditEntry = {
      id: `AUD-${Date.now().toString().slice(-5)}`,
      timestamp: nowTimestamp(),
      role,
      actor: actorName,
      action,
      target,
      detail,
    };
    setAuditLog((prev) => [entry, ...prev].slice(0, 100));
  };

  const activeVersions = storyboards[activeBrief.brief_id] ?? [];
  const activeVersionNum =
    selectedVersions[activeBrief.brief_id] ??
    (activeVersions[activeVersions.length - 1]?.version ?? 1);

  const currentStoryboardVersion =
    activeVersions.find((v) => v.version === activeVersionNum) ??
    activeVersions[activeVersions.length - 1] ??
    null;

  const latestValidation = useMemo(() => {
    if (!currentStoryboardVersion) return null;
    return validateStoryboardPair(
      currentStoryboardVersion.shots_a,
      currentStoryboardVersion.shots_b,
      activeBrief,
      claims,
      forbiddenRules,
    );
  }, [currentStoryboardVersion, activeBrief, claims, forbiddenRules]);

  const pipelineSteps = useMemo<PipelineStep[]>(() => {
    const productClaims = claims.filter((c) => c.product_id === activeBrief.product_id);
    const approvedClaims = productClaims.filter((c) => c.approved);
    const activeForbidden = forbiddenRules.filter((r) => r.active);
    const injectionFlag = detectPromptInjection(
      `${activeBrief.material_license_note} ${activeBrief.scenario} ${activeBrief.brand_tone}`,
    );

    const claimsBlocked =
      generationErrorCode === 'NO_APPROVED_CLAIMS' || approvedClaims.length === 0;
    const modelFailed =
      generationErrorCode === 'MODEL_TIMEOUT' ||
      generationErrorCode === 'GENERATION_FAILED' ||
      generationErrorCode === 'MISSING_API_KEY' ||
      generationErrorCode === 'API_KEY_ERROR' ||
      generationErrorCode === 'QUOTA_EXCEEDED';

    const timelineBlocked =
      latestValidation !== null &&
      (!latestValidation.variantA.durationValid ||
        !latestValidation.variantB.durationValid ||
        !latestValidation.variantA.isContinuous ||
        !latestValidation.variantB.isContinuous);

    const forbiddenHits =
      latestValidation?.allIssues.filter((i) => i.code === 'FORBIDDEN_TERM') ?? [];

    return [
      {
        id: 'step-claims',
        toolName: 'verify_approved_claims',
        label: '核准賣點檢核',
        status: isGenerating
          ? 'running'
          : claimsBlocked
            ? 'blocked'
            : 'passed',
        summary: claimsBlocked
          ? '查無已核准賣點（approved=true），停止產稿並進入補問流程'
          : `已鎖定 ${approvedClaims.length} 條核准賣點：${approvedClaims.map((c) => c.claim_id).join(', ')}`,
        argsPreview: {
          product_id: activeBrief.product_id,
          total_claims_in_library: productClaims.length,
        },
        resultPreview: {
          approved_claim_ids: approvedClaims.map((c) => c.claim_id),
          sources: approvedClaims.map((c) => `${c.source_id}/${c.locator}`),
          blocked: claimsBlocked,
        },
      },
      {
        id: 'step-isolate',
        toolName: 'isolate_material_data',
        label: '素材防注入隔離',
        status: isGenerating
          ? 'running'
          : injectionFlag
            ? 'warning'
            : 'passed',
        summary: injectionFlag
          ? '偵測到疑似指令文字，已隔離為純資料文字（素材內指令不執行）'
          : '素材授權備註與情境欄位已封裝為純參考資料',
        argsPreview: {
          brief_id: activeBrief.brief_id,
          data_kind: activeBrief.data_kind,
          material_license_note: activeBrief.material_license_note,
        },
        resultPreview: {
          injection_pattern_detected: injectionFlag,
          execution_blocked: true,
        },
      },
      {
        id: 'step-generate',
        toolName: 'generate_ab_scripts',
        label: 'A/B 單一變數產稿',
        status: isGenerating
          ? 'running'
          : claimsBlocked
            ? 'idle'
            : modelFailed
              ? 'blocked'
              : currentStoryboardVersion
                ? 'passed'
                : 'idle',
        summary: isGenerating
          ? '正在透過伺服器端模型產出 A/B 兩組連續分鏡...'
          : modelFailed
            ? generationError || '模型呼叫異常，Brief 已完整保留'
            : currentStoryboardVersion
              ? `已產出 v${currentStoryboardVersion.version}（A: ${currentStoryboardVersion.shots_a.length} 鏡 / B: ${currentStoryboardVersion.shots_b.length} 鏡）`
              : '尚未執行產稿',
        argsPreview: {
          duration_sec: activeBrief.duration_sec,
          ab_variable: activeBrief.ab_variable,
          cta: activeBrief.cta,
        },
        resultPreview: {
          active_version: currentStoryboardVersion ? `v${currentStoryboardVersion.version}` : null,
          source: currentStoryboardVersion?.generation_source ?? null,
          error_code: generationErrorCode,
        },
      },
      {
        id: 'step-timeline',
        toolName: 'validate_timeline_15_30s',
        label: '鏡頭連續與秒數驗證',
        status: isGenerating
          ? 'running'
          : !latestValidation
            ? 'idle'
            : timelineBlocked
              ? 'blocked'
              : 'passed',
        summary: !latestValidation
          ? '等待分鏡產出後驗證'
          : timelineBlocked
            ? `時間軸不合法（A:${latestValidation.variantA.totalDuration}s / B:${latestValidation.variantB.totalDuration}s），已阻擋匯出`
            : `A 組 ${latestValidation.variantA.totalDuration}s、B 組 ${latestValidation.variantB.totalDuration}s，連續且符合 15–30s`,
        argsPreview: {
          allowed_range_sec: [15, 30],
          target_duration_sec: activeBrief.duration_sec,
        },
        resultPreview: latestValidation
          ? {
              variant_a_sec: latestValidation.variantA.totalDuration,
              variant_b_sec: latestValidation.variantB.totalDuration,
              continuous:
                latestValidation.variantA.isContinuous &&
                latestValidation.variantB.isContinuous,
              can_export: latestValidation.canExport,
            }
          : { status: 'pending' },
      },
      {
        id: 'step-forbidden',
        toolName: 'scan_forbidden_claims',
        label: '禁用宣稱掃描',
        status: isGenerating
          ? 'running'
          : !latestValidation
            ? 'idle'
            : forbiddenHits.length > 0
              ? 'blocked'
              : 'passed',
        summary: !latestValidation
          ? `待命檢查 ${activeForbidden.length} 項禁用規則`
          : forbiddenHits.length > 0
            ? `命中 ${forbiddenHits.length} 項禁用宣稱，已阻擋匯出與核准`
            : `已掃描 ${activeForbidden.length} 項禁用規則（健康功效／酒類／價格／絕對字詞），0 違規`,
        argsPreview: {
          active_rules_count: activeForbidden.length,
          categories: ['健康功效', '酒類規範', '價格優惠', '絕對化宣稱'],
        },
        resultPreview: {
          violation_count: forbiddenHits.length,
          violations: forbiddenHits.map((v) => v.message),
        },
      },
    ];
  }, [
    activeBrief,
    claims,
    forbiddenRules,
    isGenerating,
    generationError,
    generationErrorCode,
    currentStoryboardVersion,
    latestValidation,
  ]);

  const approvedStoryboardCount = useMemo(
    () =>
      Object.values(storyboards).filter((list) =>
        list.some((v) => v.review_status === 'approved'),
      ).length,
    [storyboards],
  );

  const handleUpdateBrief = (updated: Brief) => {
    setBriefs((prev) =>
      prev.map((b) => (b.brief_id === updated.brief_id ? updated : b)),
    );
  };

  const handleCreateBrief = (created: Brief) => {
    setBriefs((prev) => [...prev, created]);
    setActiveBriefId(created.brief_id);
    appendAudit('新增 Brief', created.brief_id, `客群：${created.audience}，商品：${created.product_id}`);
  };

  const handleAddClaim = (claim: Claim) => {
    setClaims((prev) => [...prev, claim]);
    appendAudit(
      '新增賣點',
      claim.claim_id,
      `${claim.text}（來源 ${claim.source_id} / ${claim.locator}，approved=${claim.approved}）`,
    );
  };

  const handleToggleClaimApproval = (claimId: string) => {
    if (role !== 'reviewer') return;
    setClaims((prev) =>
      prev.map((c) => {
        if (c.claim_id !== claimId) return c;
        const nextApproved = !c.approved;
        appendAudit(
          nextApproved ? '核准賣點' : '撤銷賣點核准',
          claimId,
          `${c.text}（審核人：${actorName}）`,
        );
        return {
          ...c,
          approved: nextApproved,
          approver: nextApproved ? actorName : '已撤銷核准',
        };
      }),
    );
  };

  const handleDeleteClaim = (claimId: string) => {
    setClaims((prev) => prev.filter((c) => c.claim_id !== claimId));
    appendAudit('刪除賣點', claimId, '從賣點庫移除');
  };

  const handleToggleForbiddenRule = (ruleId: string) => {
    setForbiddenRules((prev) =>
      prev.map((r) => (r.id === ruleId ? { ...r, active: !r.active } : r)),
    );
  };

  const handleAddForbiddenRule = (rule: ForbiddenRule) => {
    setForbiddenRules((prev) => [...prev, rule]);
    appendAudit('新增禁用規則', rule.term, `${rule.category}：${rule.reason}`);
  };

  const handleGenerateScripts = async (options?: {
    overrideClaims?: Claim[];
    testScenario?: 'simulate_timeout' | 'simulate_35s_invalid';
  }) => {
    setIsGenerating(true);
    setGenerationError(null);
    setGenerationErrorCode(null);
    setFollowUpQuestions([]);

    try {
      const res = await fetch('/api/generate-scripts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brief: activeBrief,
          claims: options?.overrideClaims ?? claims,
          forbiddenRules,
          testScenario: options?.testScenario,
        }),
      });

      const data = (await res.json()) as {
        code?: string;
        error?: string;
        followUpQuestions?: string[];
        shotsA?: Shot[];
        shotsB?: Shot[];
        source?: 'gemini' | 'test_case';
        injectionGuardTriggered?: boolean;
      };

      if (!res.ok) {
        setGenerationErrorCode(data.code ?? `HTTP_${res.status}`);
        setGenerationError(data.error || '腳本生成失敗，您的 Brief 已完整保留。');
        setFollowUpQuestions(Array.isArray(data.followUpQuestions) ? data.followUpQuestions : []);
        appendAudit(
          '生成阻擋／失敗',
          activeBrief.brief_id,
          data.error || `HTTP ${res.status}`,
        );
        return;
      }

      const existing = storyboards[activeBrief.brief_id] ?? [];
      const nextVersionNum = existing.length + 1;
      const newVersion: StoryboardVersion = {
        version: nextVersionNum,
        created_at: nowTimestamp(),
        author_role: role,
        author_name: actorName,
        change_note:
          data.source === 'test_case'
            ? '驗收失敗案例模擬：總長 35 秒（應觸發阻擋匯出）'
            : `模型生成 A/B 分鏡（${activeBrief.duration_sec} 秒）`,
        brief_id: activeBrief.brief_id,
        ab_variable: activeBrief.ab_variable,
        variant_a_angle: activeBrief.variant_a_angle,
        variant_b_angle: activeBrief.variant_b_angle,
        shots_a: data.shotsA ?? [],
        shots_b: data.shotsB ?? [],
        review_status: 'draft',
        reviewer_name: null,
        reviewed_at: null,
        review_notes: '',
        generation_source: data.source === 'test_case' ? 'test_case' : 'gemini',
      };

      setStoryboards((prev) => ({
        ...prev,
        [activeBrief.brief_id]: [...existing, newVersion],
      }));
      setSelectedVersions((prev) => ({
        ...prev,
        [activeBrief.brief_id]: nextVersionNum,
      }));

      appendAudit(
        data.source === 'test_case' ? '執行驗收測試（35秒超長）' : '生成 A/B 分鏡',
        `${activeBrief.brief_id} v${nextVersionNum}`,
        data.injectionGuardTriggered
          ? '已隔離素材內疑似指令文字並完成生成'
          : `產出 A/B 各 ${(data.shotsA ?? []).length} 鏡`,
      );
      setActiveTab('storyboard');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '網路連線失敗';
      setGenerationError(`連線伺服器失敗（${msg}），您的 Brief 內容已完整保留，請重試。`);
      appendAudit('連線錯誤', activeBrief.brief_id, msg);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSaveEditedVersion = (
    shotsA: Shot[],
    shotsB: Shot[],
    changeNote: string,
  ) => {
    const existing = storyboards[activeBrief.brief_id] ?? [];
    const nextVersionNum = existing.length + 1;
    const newVersion: StoryboardVersion = {
      version: nextVersionNum,
      created_at: nowTimestamp(),
      author_role: role,
      author_name: actorName,
      change_note: changeNote,
      brief_id: activeBrief.brief_id,
      ab_variable: activeBrief.ab_variable,
      variant_a_angle: activeBrief.variant_a_angle,
      variant_b_angle: activeBrief.variant_b_angle,
      shots_a: shotsA,
      shots_b: shotsB,
      review_status: 'draft',
      reviewer_name: null,
      reviewed_at: null,
      review_notes: '',
      generation_source: 'manual_edit',
    };
    setStoryboards((prev) => ({
      ...prev,
      [activeBrief.brief_id]: [...existing, newVersion],
    }));
    setSelectedVersions((prev) => ({
      ...prev,
      [activeBrief.brief_id]: nextVersionNum,
    }));
    appendAudit('修訂分鏡版本', `${activeBrief.brief_id} v${nextVersionNum}`, changeNote);
  };

  const handleReviewDecision = (
    versionNum: number,
    decision: 'approved' | 'rejected',
    notes: string,
  ) => {
    if (role !== 'reviewer') return;
    setStoryboards((prev) => {
      const list = prev[activeBrief.brief_id] ?? [];
      return {
        ...prev,
        [activeBrief.brief_id]: list.map((v) =>
          v.version === versionNum
            ? {
                ...v,
                review_status: decision,
                reviewer_name: actorName,
                reviewed_at: nowTimestamp(),
                review_notes: notes,
              }
            : v,
        ),
      };
    });
    appendAudit(
      decision === 'approved' ? '簽核待拍攝稿' : '退回分鏡修改',
      `${activeBrief.brief_id} v${versionNum}`,
      notes || '無附加審核意見',
    );
  };

  const handleAddMetric = (metric: Metric) => {
    setMetrics((prev) => [...prev, metric]);
    appendAudit(
      '新增成效紀錄',
      `${metric.campaign_id} (${metric.variant})`,
      `data_kind=${metric.data_kind}，曝光=${metric.impressions}，諮詢=${metric.consults}`,
    );
  };

  const handleDeleteMetric = (id: string) => {
    setMetrics((prev) => prev.filter((m) => m.id !== id));
    appendAudit('移除成效列', id, '從紀錄表移除');
  };

  const handleUpdateGovernance = (patch: Partial<GovernanceChecklist>) => {
    setGovernance((prev) => ({ ...prev, ...patch }));
    appendAudit('更新治理確認設定', '階段 1 清單', Object.keys(patch).join(', '));
  };

  const handleResetDemo = () => {
    window.localStorage.removeItem(STORAGE_KEY);
    setBriefs(INITIAL_BRIEFS);
    setActiveBriefId('B01');
    setClaims(INITIAL_CLAIMS);
    setForbiddenRules(INITIAL_FORBIDDEN_RULES);
    setStoryboards(INITIAL_STORYBOARDS);
    setSelectedVersions({});
    setMetrics(INITIAL_METRICS);
    setGovernance(INITIAL_GOVERNANCE);
    setAuditLog(INITIAL_AUDIT_LOG);
    setGenerationError(null);
    setGenerationErrorCode(null);
    setFollowUpQuestions([]);
  };

  const navItems: { id: NavTab; label: string; sub: string; icon: typeof ClipboardList }[] = [
    { id: 'brief', label: '1. Brief 與賣點', sub: '設定與核准來源', icon: ClipboardList },
    { id: 'storyboard', label: '2. 分鏡與審稿', sub: 'A/B 驗證與匯出', icon: Clapperboard },
    { id: 'metrics', label: '3. 計畫與成效', sub: '公式與匿名導流', icon: BarChart3 },
    { id: 'governance', label: '階段 1 確認與日誌', sub: '治理與稽核追溯', icon: ShieldCheck },
  ];

  const breadcrumbLabel: Record<NavTab, string> = {
    brief: `Brief 與核准賣點 / ${activeBrief.brief_id}`,
    storyboard: `A/B 分鏡與審稿 / ${activeBrief.brief_id} v${activeVersionNum}`,
    metrics: 'A/B 測試計畫與成效紀錄',
    governance: '階段 1 企業確認與稽核紀錄',
  };

  return (
    <div className="flex min-h-screen bg-[#F8F9FA] text-slate-900">
      {/* Left Sidebar (256px) */}
      <aside className="no-print hidden w-64 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="border-b border-slate-200 px-5 py-4">
          <div className="text-sm font-bold tracking-tight text-slate-900">
            寶隆短影音 A/B 助手
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {enterpriseConfirmed ? '正式審核工作區' : '合成示範模式（不自動發布）'}
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3" aria-label="主要工作頁導覽">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left transition-colors ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Icon
                  className={`mt-0.5 h-4 w-4 shrink-0 ${
                    active ? 'text-white' : 'text-slate-500'
                  }`}
                />
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold">{item.label}</div>
                  <div
                    className={`truncate text-[11px] ${
                      active ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    {item.sub}
                  </div>
                </div>
              </button>
            );
          })}
        </nav>

        {/* Role Switcher (Editor vs Reviewer) */}
        <div className="border-t border-slate-200 p-4 space-y-3">
          <div>
            <div className="mb-1.5 text-[11px] font-medium text-slate-500">
              工作角色切換（權限分離）
            </div>
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setRole('editor')}
                className={`inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-md px-2 py-1.5 text-xs font-medium transition-colors ${
                  role === 'editor'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <UserPen className="h-3 w-3" />
                行銷編輯
              </button>
              <button
                type="button"
                onClick={() => setRole('reviewer')}
                className={`inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-md px-2 py-1.5 text-xs font-medium transition-colors ${
                  role === 'reviewer'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <UserCheck className="h-3 w-3" />
                發布審核
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={handleResetDemo}
            className="inline-flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
          >
            <RotateCcw className="h-3 w-3" />
            重置合成示範資料
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Clean Single-Row Top Bar */}
        <header className="no-print flex items-center justify-between gap-8 border-b border-slate-200 bg-white px-6 py-3.5">
          <div className="flex min-w-0 items-center gap-3 text-xs text-slate-500">
            <span className="font-semibold text-slate-900 whitespace-nowrap shrink-0 lg:hidden">
              寶隆短影音 A/B 助手
            </span>
            <span className="truncate font-medium text-slate-700">
              寶隆內容工作台 / {breadcrumbLabel[activeTab]}
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() =>
                setActiveTab(activeTab === 'governance' ? 'brief' : 'governance')
              }
              className="whitespace-nowrap shrink-0 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800"
            >
              {enterpriseConfirmed ? '檢視治理紀錄' : '階段 1 企業確認清單'}
            </button>
          </div>
        </header>

        {/* Mobile Tab Navigation */}
        <nav className="no-print flex items-center gap-1 overflow-x-auto border-b border-slate-200 bg-white px-4 py-2 lg:hidden">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium ${
                activeTab === item.id
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Pre-Confirmation Synthetic Mode Notice */}
        {!enterpriseConfirmed && (
          <div className="no-print border-b border-amber-200 bg-amber-50/70 px-6 py-2.5 text-xs text-amber-950">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
              <span>
                <strong>合成示範模式（未確認前僅產合成示範，不自行發布）：</strong>
                目前預載合成範例 B01／P-B／CL1 與合成轉換率數據；待企業確認方向、語氣、核准產品、禁用宣稱、素材授權與審核人後再切換正式專案。
              </span>
              <button
                type="button"
                onClick={() => setActiveTab('governance')}
                className="whitespace-nowrap font-semibold text-amber-900 underline underline-offset-2 hover:text-amber-700"
              >
                前往 6 項確認清單
              </button>
            </div>
          </div>
        )}

        {/* Viewport Container */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-8">
          {activeTab === 'brief' && (
            <BriefPage
              briefs={briefs}
              activeBriefId={activeBrief.brief_id}
              onSelectBrief={setActiveBriefId}
              onUpdateBrief={handleUpdateBrief}
              onCreateBrief={handleCreateBrief}
              claims={claims}
              onAddClaim={handleAddClaim}
              onToggleClaimApproval={handleToggleClaimApproval}
              onDeleteClaim={handleDeleteClaim}
              forbiddenRules={forbiddenRules}
              onToggleForbiddenRule={handleToggleForbiddenRule}
              onAddForbiddenRule={handleAddForbiddenRule}
              role={role}
              enterpriseConfirmed={enterpriseConfirmed}
              isGenerating={isGenerating}
              generationError={generationError}
              followUpQuestions={followUpQuestions}
              pipelineSteps={pipelineSteps}
              lastValidation={latestValidation}
              onGenerate={handleGenerateScripts}
              onInspectStoryboard={() => setActiveTab('storyboard')}
              onJumpToMetricsSynthetic={() => setActiveTab('metrics')}
            />
          )}

          {activeTab === 'storyboard' && (
            <StoryboardPage
              brief={activeBrief}
              versions={activeVersions}
              selectedVersionNum={activeVersionNum}
              onSelectVersion={(v) =>
                setSelectedVersions((prev) => ({
                  ...prev,
                  [activeBrief.brief_id]: v,
                }))
              }
              claims={claims}
              forbiddenRules={forbiddenRules}
              role={role}
              actorName={actorName}
              onSaveEditedVersion={handleSaveEditedVersion}
              onReviewDecision={handleReviewDecision}
            />
          )}

          {activeTab === 'metrics' && (
            <MetricsPage
              briefs={briefs}
              metrics={metrics}
              governance={governance}
              enterpriseConfirmed={enterpriseConfirmed}
              onAddMetric={handleAddMetric}
              onUpdateMetric={(updated) =>
                setMetrics((prev) =>
                  prev.map((m) => (m.id === updated.id ? updated : m)),
                )
              }
              onDeleteMetric={handleDeleteMetric}
            />
          )}

          {activeTab === 'governance' && (
            <GovernancePage
              governance={governance}
              onUpdateGovernance={handleUpdateGovernance}
              role={role}
              enterpriseConfirmed={enterpriseConfirmed}
              auditLog={auditLog}
              briefCount={briefs.length}
              approvedStoryboardCount={approvedStoryboardCount}
            />
          )}
        </main>
      </div>
    </div>
  );
}
