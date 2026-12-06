import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FlaskConical,
  Plus,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  Brief,
  Claim,
  ForbiddenRule,
  FullValidationResult,
  UserRole,
} from '../types.ts';
import {
  MAX_DURATION_SEC,
  MIN_DURATION_SEC,
  detectPromptInjection,
} from '../lib/validators.ts';
import {
  KitchenToolWorkbench,
  type PipelineStep,
} from './KitchenToolWorkbench.tsx';

interface BriefPageProps {
  briefs: Brief[];
  activeBriefId: string;
  onSelectBrief: (id: string) => void;
  onUpdateBrief: (updated: Brief) => void;
  onCreateBrief: (created: Brief) => void;
  claims: Claim[];
  onAddClaim: (claim: Claim) => void;
  onToggleClaimApproval: (claimId: string) => void;
  onDeleteClaim: (claimId: string) => void;
  forbiddenRules: ForbiddenRule[];
  onToggleForbiddenRule: (ruleId: string) => void;
  onAddForbiddenRule: (rule: ForbiddenRule) => void;
  role: UserRole;
  enterpriseConfirmed: boolean;
  isGenerating: boolean;
  generationError: string | null;
  followUpQuestions: string[];
  pipelineSteps: PipelineStep[];
  lastValidation: FullValidationResult | null;
  onGenerate: (options?: {
    overrideClaims?: Claim[];
    testScenario?: 'simulate_timeout' | 'simulate_35s_invalid';
  }) => Promise<void>;
  onInspectStoryboard: () => void;
  onJumpToMetricsSynthetic: () => void;
}

export const BriefPage: React.FC<BriefPageProps> = ({
  briefs,
  activeBriefId,
  onSelectBrief,
  onUpdateBrief,
  onCreateBrief,
  claims,
  onAddClaim,
  onToggleClaimApproval,
  onDeleteClaim,
  forbiddenRules,
  onToggleForbiddenRule,
  onAddForbiddenRule,
  role,
  enterpriseConfirmed,
  isGenerating,
  generationError,
  followUpQuestions,
  pipelineSteps,
  lastValidation,
  onGenerate,
  onInspectStoryboard,
  onJumpToMetricsSynthetic,
}) => {
  const activeBrief = briefs.find((b) => b.brief_id === activeBriefId) ?? briefs[0];
  const productClaims = claims.filter((c) => c.product_id === activeBrief.product_id);
  const approvedCount = productClaims.filter((c) => c.approved).length;

  const [newClaimText, setNewClaimText] = useState('');
  const [newClaimSourceId, setNewClaimSourceId] = useState('S-B');
  const [newClaimLocator, setNewClaimLocator] = useState('');
  const [newRuleTerm, setNewRuleTerm] = useState('');
  const [newRuleCategory, setNewRuleCategory] =
    useState<ForbiddenRule['category']>('絕對化宣稱');
  const [newRuleReason, setNewRuleReason] = useState('');

  const durationInvalid =
    activeBrief.duration_sec < MIN_DURATION_SEC ||
    activeBrief.duration_sec > MAX_DURATION_SEC;

  const injectionInMaterial = detectPromptInjection(
    `${activeBrief.material_license_note} ${activeBrief.scenario} ${activeBrief.brand_tone}`,
  );

  const handleAddBrief = () => {
    const nextNum = briefs.length + 1;
    const id = `B0${nextNum}`;
    const created: Brief = {
      brief_id: id,
      product_id: activeBrief.product_id,
      product_name: activeBrief.product_name,
      audience: '新客群（待填寫）',
      scenario: '居家空間整理示範',
      duration_sec: 20,
      cta: '查看核准商品資訊',
      ab_variable: '開頭前 4 秒切入角度（痛點提問 vs 實測畫面），其餘條件固定一致',
      variant_a_angle: '痛點切入角度',
      variant_b_angle: '實測規格角度',
      brand_tone: '務實清晰、無誇飾',
      material_license_note: '合成示範素材（尚未完成企業素材授權確認）',
      data_kind: enterpriseConfirmed ? 'actual' : 'synthetic',
    };
    onCreateBrief(created);
  };

  const handleAddClaimSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClaimText.trim() || !newClaimSourceId.trim() || !newClaimLocator.trim()) return;
    const nextIdx = claims.length + 1;
    onAddClaim({
      claim_id: `CL${nextIdx}`,
      product_id: activeBrief.product_id,
      text: newClaimText.trim(),
      source_id: newClaimSourceId.trim(),
      locator: newClaimLocator.trim(),
      approved: role === 'reviewer',
      approver: role === 'reviewer' ? '發布審核人' : '待審核',
      source_version: enterpriseConfirmed ? 'v1.0-approved' : 'v1.0-synthetic',
      data_kind: enterpriseConfirmed ? 'actual' : 'synthetic',
    });
    setNewClaimText('');
    setNewClaimLocator('');
  };

  const handleAddRuleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRuleTerm.trim()) return;
    onAddForbiddenRule({
      id: `FR-${Date.now()}`,
      category: newRuleCategory,
      term: newRuleTerm.trim(),
      reason: newRuleReason.trim() || '企業自訂禁用詞彙，禁止於腳本與字幕中出現。',
      active: true,
    });
    setNewRuleTerm('');
    setNewRuleReason('');
  };

  return (
    <div className="space-y-8">
      {/* Brief Switcher & MVP 4-set progress */}
      <section className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span>工作流步驟 1 / 3</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">{activeBrief.brief_id}</span>
            <span aria-hidden="true">·</span>
            <span>
              資料性質：{activeBrief.data_kind === 'synthetic' ? '合成示範 (synthetic)' : '正式核准 (actual)'}
            </span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Brief 企劃設定與核准賣點庫
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            {briefs.map((b) => (
              <button
                key={b.brief_id}
                type="button"
                onClick={() => onSelectBrief(b.brief_id)}
                className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  b.brief_id === activeBrief.brief_id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {b.brief_id} · {b.audience}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={handleAddBrief}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
          >
            <Plus className="h-3.5 w-3.5" />
            新增客群 Brief
          </button>
        </div>
      </section>

      {/* Function Call Kitchen Visual Workbench Stage */}
      <KitchenToolWorkbench
        brief={activeBrief}
        productClaims={productClaims}
        forbiddenRules={forbiddenRules}
        isGenerating={isGenerating}
        pipelineSteps={pipelineSteps}
        lastValidation={lastValidation}
        onRunGenerate={() => void onGenerate()}
        onInspectStoryboard={onInspectStoryboard}
      />

      {/* Acceptance Test Runner Strip */}
      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
              <FlaskConical className="h-3.5 w-3.5 text-slate-500" />
              <span>驗收測試案例快速驗證（不覆蓋已輸入之 Brief）</span>
            </div>
            <p className="text-sm text-slate-600">
              可直接一鍵驗證正常產稿、缺漏賣點補問、35 秒超長阻擋匯出、模型超時保留 Brief，以及合成轉換率教學標示。
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isGenerating}
              onClick={() => {
                onSelectBrief('B01');
                void onGenerate();
              }}
              className="whitespace-nowrap shrink-0 rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-100 disabled:opacity-50"
            >
              案例 1：正常 20s + CL1
            </button>
            <button
              type="button"
              disabled={isGenerating}
              onClick={() => void onGenerate({ overrideClaims: [] })}
              className="whitespace-nowrap shrink-0 rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-100 disabled:opacity-50"
            >
              案例 2：缺漏無核准賣點
            </button>
            <button
              type="button"
              disabled={isGenerating}
              onClick={() => void onGenerate({ testScenario: 'simulate_35s_invalid' })}
              className="whitespace-nowrap shrink-0 rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-100 disabled:opacity-50"
            >
              案例 3a：失敗 35 秒阻擋
            </button>
            <button
              type="button"
              disabled={isGenerating}
              onClick={() => void onGenerate({ testScenario: 'simulate_timeout' })}
              className="whitespace-nowrap shrink-0 rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-100 disabled:opacity-50"
            >
              案例 3b：失敗模型逾時
            </button>
            <button
              type="button"
              onClick={onJumpToMetricsSynthetic}
              className="whitespace-nowrap shrink-0 rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-100"
            >
              案例 4：合成 5% vs 8%
            </button>
          </div>
        </div>
      </section>

      {/* Error or Follow-Up Prompt Feedback (Brief is always preserved) */}
      {generationError && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50/70 p-5 text-sm text-red-900"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2 font-semibold text-red-800">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>生成未完成（Brief 內容已完整保留）</span>
              </div>
              <p className="text-red-800">{generationError}</p>
              {followUpQuestions.length > 0 && (
                <div className="pt-1">
                  <p className="text-xs font-semibold text-red-900">
                    系統補問事項（缺漏賣點不捏造功效）：
                  </p>
                  <ul className="mt-1 list-disc space-y-1 pl-5 text-xs text-red-800">
                    {followUpQuestions.map((q, idx) => (
                      <li key={idx}>{q}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
            <button
              type="button"
              disabled={isGenerating}
              onClick={() => void onGenerate()}
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md border border-red-300 bg-white px-3.5 py-2 text-xs font-medium text-red-800 transition-colors hover:bg-red-50 disabled:opacity-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              重試生成
            </button>
          </div>
        </div>
      )}

      {/* Brief Schema Form */}
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              一、Brief 結構化表單（Schema：Brief）
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              A/B 測試僅變動「單一開頭角度」，其餘商品、核准賣點、目標秒數與 CTA 均維持固定。
            </p>
          </div>
          <span className="font-mono text-xs text-slate-500">
            product_id: {activeBrief.product_id} · duration: {activeBrief.duration_sec}s
          </span>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          <label className="space-y-1.5">
            <span className="block text-xs font-medium text-slate-700">
              Brief 代碼 (brief_id)
            </span>
            <input
              type="text"
              value={activeBrief.brief_id}
              readOnly
              className="w-full rounded-md border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm text-slate-600"
            />
          </label>

          <label className="space-y-1.5">
            <span className="block text-xs font-medium text-slate-700">
              商品代碼 (product_id)
            </span>
            <input
              type="text"
              value={activeBrief.product_id}
              onChange={(e) =>
                onUpdateBrief({ ...activeBrief, product_id: e.target.value })
              }
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </label>

          <label className="space-y-1.5">
            <span className="block text-xs font-medium text-slate-700">
              商品名稱（僅限合成示範或核准品項）
            </span>
            <input
              type="text"
              value={activeBrief.product_name}
              onChange={(e) =>
                onUpdateBrief({ ...activeBrief, product_name: e.target.value })
              }
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </label>

          <label className="space-y-1.5">
            <span className="block text-xs font-medium text-slate-700">
              目標客群 (audience)
            </span>
            <input
              type="text"
              value={activeBrief.audience}
              onChange={(e) =>
                onUpdateBrief({ ...activeBrief, audience: e.target.value })
              }
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </label>

          <label className="space-y-1.5">
            <span className="block text-xs font-medium text-slate-700">
              使用情境 (scenario)
            </span>
            <input
              type="text"
              value={activeBrief.scenario}
              onChange={(e) =>
                onUpdateBrief({ ...activeBrief, scenario: e.target.value })
              }
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </label>

          <label className="space-y-1.5">
            <span className="block text-xs font-medium text-slate-700">
              目標總秒數 (duration_sec · 限 15–30 秒)
            </span>
            <input
              type="number"
              min={5}
              max={60}
              value={activeBrief.duration_sec}
              onChange={(e) =>
                onUpdateBrief({
                  ...activeBrief,
                  duration_sec: Number(e.target.value) || 0,
                })
              }
              className={`w-full rounded-md border px-3 py-2 font-mono text-sm tabular-nums focus:outline-none ${
                durationInvalid
                  ? 'border-red-400 bg-red-50 text-red-900'
                  : 'border-slate-300 bg-white text-slate-900 focus:border-blue-600'
              }`}
            />
            {durationInvalid && (
              <span className="block text-xs text-red-700">
                必須介於 {MIN_DURATION_SEC}–{MAX_DURATION_SEC} 秒，超出將阻擋產稿與匯出。
              </span>
            )}
          </label>

          <label className="space-y-1.5">
            <span className="block text-xs font-medium text-slate-700">
              固定行動呼籲 (cta)
            </span>
            <input
              type="text"
              value={activeBrief.cta}
              onChange={(e) =>
                onUpdateBrief({ ...activeBrief, cta: e.target.value })
              }
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </label>

          <label className="space-y-1.5">
            <span className="block text-xs font-medium text-slate-700">
              品牌語氣規範
            </span>
            <input
              type="text"
              value={activeBrief.brand_tone}
              onChange={(e) =>
                onUpdateBrief({ ...activeBrief, brand_tone: e.target.value })
              }
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </label>

          <label className="space-y-1.5">
            <span className="block text-xs font-medium text-slate-700">
              A/B 唯一測試變數（僅改一項）
            </span>
            <input
              type="text"
              value={activeBrief.ab_variable}
              onChange={(e) =>
                onUpdateBrief({ ...activeBrief, ab_variable: e.target.value })
              }
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </label>

          <label className="space-y-1.5">
            <span className="block text-xs font-medium text-slate-700">
              A 組切入角度
            </span>
            <input
              type="text"
              value={activeBrief.variant_a_angle}
              onChange={(e) =>
                onUpdateBrief({ ...activeBrief, variant_a_angle: e.target.value })
              }
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </label>

          <label className="space-y-1.5">
            <span className="block text-xs font-medium text-slate-700">
              B 組切入角度
            </span>
            <input
              type="text"
              value={activeBrief.variant_b_angle}
              onChange={(e) =>
                onUpdateBrief({ ...activeBrief, variant_b_angle: e.target.value })
              }
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </label>

          <label className="space-y-1.5">
            <span className="block text-xs font-medium text-slate-700">
              素材授權備註（系統自動隔離，素材內指令不執行）
            </span>
            <input
              type="text"
              value={activeBrief.material_license_note}
              onChange={(e) =>
                onUpdateBrief({
                  ...activeBrief,
                  material_license_note: e.target.value,
                })
              }
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
            {injectionInMaterial && (
              <span className="flex items-center gap-1 text-xs text-amber-700">
                <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                偵測到疑似提示指令語句，送出至模型時將視為純資料文字並忽略執行。
              </span>
            )}
          </label>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-5">
          <div className="text-xs text-slate-500">
            目前商品 <span className="font-mono text-slate-800">{activeBrief.product_id}</span>{' '}
            可用已核准賣點：
            <span
              className={`ml-1 font-mono font-semibold ${
                approvedCount > 0 ? 'text-emerald-700' : 'text-red-700'
              }`}
            >
              {approvedCount} 條
            </span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span>生成後自動驗證鏡頭連續、15–30 秒長度與禁用宣稱</span>
          </div>

          <button
            type="button"
            disabled={isGenerating || durationInvalid}
            onClick={() => void onGenerate()}
            className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isGenerating ? (
              <>
                <RefreshCw className="h-4 w-4 animate-spin" />
                正在產出 A/B 分鏡腳本...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                依據核准賣點生成 A/B 腳本
              </>
            )}
          </button>
        </div>
      </section>

      {/* Approved Claims Table */}
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              二、核准賣點來源庫（Schema：Claim）
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              腳本僅能引用 <span className="font-mono">approved=true</span> 的賣點並逐條標註來源與頁碼；僅「發布審核人」角色可變更核准狀態。
            </p>
          </div>
          <div className="text-xs text-slate-500">
            目前角色：{role === 'reviewer' ? '發布審核人（可核准賣點）' : '行銷編輯（僅可新增草稿）'}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <th className="px-3 py-2.5 font-mono">claim_id</th>
                <th className="px-3 py-2.5">賣點內容 (text)</th>
                <th className="px-3 py-2.5 font-mono">來源 (source_id / locator)</th>
                <th className="px-3 py-2.5">版本與核准人</th>
                <th className="px-3 py-2.5">核准狀態</th>
                <th className="px-3 py-2.5 text-right">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {productClaims.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-3 py-8 text-center text-sm text-slate-500">
                    此商品尚無任何賣點紀錄。請先新增賣點並由發布審核人確認，系統不捏造商品功效。
                  </td>
                </tr>
              ) : (
                productClaims.map((claim) => (
                  <tr key={claim.claim_id} className="hover:bg-slate-50/70">
                    <td className="px-3 py-3 font-mono text-xs font-semibold text-slate-900">
                      {claim.claim_id}
                    </td>
                    <td className="px-3 py-3 text-slate-800">{claim.text}</td>
                    <td className="px-3 py-3 text-xs text-slate-600">
                      <span className="font-mono text-slate-800">{claim.source_id}</span>
                      <span className="mx-1.5 text-slate-400">/</span>
                      <span>{claim.locator}</span>
                    </td>
                    <td className="px-3 py-3 text-xs text-slate-500">
                      <span className="font-mono">{claim.source_version}</span>
                      <span className="mx-1.5">·</span>
                      <span>{claim.approver}</span>
                      <span className="mx-1.5">·</span>
                      <span className="font-mono">{claim.data_kind}</span>
                    </td>
                    <td className="px-3 py-3 text-xs font-medium">
                      {claim.approved ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          已核准 (true)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-amber-700">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          未核准 (false)
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          disabled={role !== 'reviewer'}
                          title={
                            role !== 'reviewer'
                              ? '請切換為「發布審核人」角色以變更核准狀態'
                              : undefined
                          }
                          onClick={() => onToggleClaimApproval(claim.claim_id)}
                          className="whitespace-nowrap rounded border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-45"
                        >
                          {claim.approved ? '撤銷核准' : '核准賣點'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteClaim(claim.claim_id)}
                          aria-label={`刪除賣點 ${claim.claim_id}`}
                          className="rounded p-1 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Add Claim Form */}
        <form
          onSubmit={handleAddClaimSubmit}
          className="mt-5 grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 md:grid-cols-12"
        >
          <input
            type="text"
            placeholder="新增賣點內容（例：示範單層靜態承重 15kg）"
            value={newClaimText}
            onChange={(e) => setNewClaimText(e.target.value)}
            className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none md:col-span-5"
          />
          <input
            type="text"
            placeholder="來源代碼 (如 S-B)"
            value={newClaimSourceId}
            onChange={(e) => setNewClaimSourceId(e.target.value)}
            className="rounded-md border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none md:col-span-2"
          />
          <input
            type="text"
            placeholder="來源頁碼定位 (如 合成型錄第3頁)"
            value={newClaimLocator}
            onChange={(e) => setNewClaimLocator(e.target.value)}
            className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none md:col-span-3"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-slate-300 bg-slate-900 px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 md:col-span-2"
          >
            <Plus className="h-3.5 w-3.5" />
            新增賣點
          </button>
        </form>
      </section>

      {/* Forbidden Claims Policy Table */}
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <div className="mb-4">
          <h2 className="text-base font-semibold text-slate-900">
            三、禁用宣稱檢查規則（酒類、健康功效、價格優惠與絕對字詞）
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            生成或人工編輯腳本時，若任一鏡頭命中下列啟用詞彙，系統將立即標示並阻擋匯出與核准。酒類、健康功效、價格優惠及素材著作權皆須由企業人工確認。
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <th className="px-3 py-2">分類</th>
                <th className="px-3 py-2">禁用關鍵詞</th>
                <th className="px-3 py-2">法遵／審核說明</th>
                <th className="px-3 py-2 text-right">啟用檢查</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {forbiddenRules.map((rule) => (
                <tr key={rule.id} className="hover:bg-slate-50/70">
                  <td className="px-3 py-2.5 text-xs font-medium text-slate-700">
                    {rule.category}
                  </td>
                  <td className="px-3 py-2.5 font-mono text-xs font-semibold text-red-700">
                    {rule.term}
                  </td>
                  <td className="px-3 py-2.5 text-xs text-slate-600">{rule.reason}</td>
                  <td className="px-3 py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => onToggleForbiddenRule(rule.id)}
                      className={`whitespace-nowrap rounded border px-2.5 py-1 text-xs font-medium transition-colors ${
                        rule.active
                          ? 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                          : 'border-slate-200 bg-slate-100 text-slate-500 hover:bg-slate-200'
                      }`}
                    >
                      {rule.active ? '啟用中' : '已停用'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <form
          onSubmit={handleAddRuleSubmit}
          className="mt-4 grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 md:grid-cols-12"
        >
          <select
            value={newRuleCategory}
            onChange={(e) =>
              setNewRuleCategory(e.target.value as ForbiddenRule['category'])
            }
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 md:col-span-2"
          >
            <option value="健康功效">健康功效</option>
            <option value="酒類規範">酒類規範</option>
            <option value="價格優惠">價格優惠</option>
            <option value="絕對化宣稱">絕對化宣稱</option>
            <option value="著作權／授權">著作權／授權</option>
          </select>
          <input
            type="text"
            placeholder="新增禁用詞（例：保證根治、全網最低）"
            value={newRuleTerm}
            onChange={(e) => setNewRuleTerm(e.target.value)}
            className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 md:col-span-3"
          />
          <input
            type="text"
            placeholder="禁用原因說明"
            value={newRuleReason}
            onChange={(e) => setNewRuleReason(e.target.value)}
            className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 md:col-span-5"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 md:col-span-2"
          >
            <Plus className="h-3.5 w-3.5" />
            新增禁用規則
          </button>
        </form>
      </section>
    </div>
  );
};
