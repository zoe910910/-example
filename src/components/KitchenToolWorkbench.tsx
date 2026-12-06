import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Lock,
  Play,
  ShieldCheck,
  Terminal,
  Wrench,
  XCircle,
} from 'lucide-react';
import type { Brief, Claim, ForbiddenRule, FullValidationResult } from '../types.ts';
import { STUDIO_ASSETS, VisualFrame } from './VisualFrame.tsx';

export type ToolStepStatus = 'idle' | 'running' | 'passed' | 'blocked' | 'warning';

export interface PipelineStep {
  id: string;
  toolName: string;
  label: string;
  status: ToolStepStatus;
  summary: string;
  argsPreview: Record<string, unknown>;
  resultPreview: Record<string, unknown>;
}

interface KitchenToolWorkbenchProps {
  brief: Brief;
  productClaims: Claim[];
  forbiddenRules: ForbiddenRule[];
  isGenerating: boolean;
  pipelineSteps: PipelineStep[];
  lastValidation: FullValidationResult | null;
  onRunGenerate: () => void;
  onInspectStoryboard: () => void;
}

export const KitchenToolWorkbench: React.FC<KitchenToolWorkbenchProps> = ({
  brief,
  productClaims,
  forbiddenRules,
  isGenerating,
  pipelineSteps,
  lastValidation,
  onRunGenerate,
  onInspectStoryboard,
}) => {
  const [expandedStepId, setExpandedStepId] = useState<string | null>(null);
  const approvedClaims = productClaims.filter((c) => c.approved);
  const activeRulesCount = forbiddenRules.filter((r) => r.active).length;

  const statusMeta = (status: ToolStepStatus) => {
    switch (status) {
      case 'passed':
        return {
          text: '通過',
          colorClass: 'text-emerald-700',
          borderClass: 'border-emerald-200 bg-white',
          icon: <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />,
        };
      case 'blocked':
        return {
          text: '阻擋',
          colorClass: 'text-red-700',
          borderClass: 'border-red-200 bg-red-50/40',
          icon: <XCircle className="h-4 w-4 shrink-0 text-red-700" />,
        };
      case 'warning':
        return {
          text: '警示',
          colorClass: 'text-amber-700',
          borderClass: 'border-amber-200 bg-amber-50/40',
          icon: <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" />,
        };
      case 'running':
        return {
          text: '執行中',
          colorClass: 'text-blue-700',
          borderClass: 'border-blue-300 bg-blue-50/30',
          icon: <Clock className="h-4 w-4 shrink-0 animate-spin text-blue-700" />,
        };
      default:
        return {
          text: '待命',
          colorClass: 'text-slate-500',
          borderClass: 'border-slate-200 bg-white',
          icon: <Terminal className="h-4 w-4 shrink-0 text-slate-400" />,
        };
    }
  };

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="grid grid-cols-1 items-stretch lg:grid-cols-12">
        {/* Left Column: Visual Studio Kitchen Counter & Approved Claims Pantry */}
        <div className="flex flex-col border-b border-slate-200 lg:col-span-5 lg:border-b-0 lg:border-r">
          <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-900 lg:aspect-auto lg:min-h-[240px] lg:flex-1">
            <VisualFrame
              src={STUDIO_ASSETS.heroWorkbench}
              alt="寶隆示範收納設備 500mm 餐廚整理視覺工作台參考圖"
              className="h-full w-full object-cover"
              fallbackLabel="餐廚收納視覺工作台"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/35 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-5 text-white">
              <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-slate-200">
                <span>{brief.brief_id}</span>
                <span aria-hidden="true">·</span>
                <span>{brief.product_id}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{brief.duration_sec}s</span>
                <span aria-hidden="true">·</span>
                <span>{brief.data_kind === 'synthetic' ? '合成示範視覺參考' : '核准專案'}</span>
              </div>
              <h2 className="mt-1 text-lg font-semibold leading-snug tracking-tight text-white">
                {brief.product_name} — {brief.scenario}
              </h2>
              <p className="mt-1 text-xs text-slate-200">
                目標客群：{brief.audience} · 固定 CTA：{brief.cta}
              </p>
            </div>
          </div>

          {/* Pantry Inventory (Approved Claims vs Locked Drafts) */}
          <div className="border-t border-slate-200 bg-white p-5">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                <ShieldCheck className="h-4 w-4 text-slate-600" />
                <span>素材備料架（核准賣點庫存）</span>
              </div>
              <span className="font-mono text-[11px] tabular-nums text-slate-500">
                已核准 {approvedClaims.length} / 總計 {productClaims.length} · 禁用規則 {activeRulesCount}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {productClaims.length === 0 ? (
                <div className="col-span-full rounded-md border border-dashed border-slate-300 p-3 text-center text-xs text-slate-500">
                  備料架目前無賣點，請於下方賣點庫新增並核准。
                </div>
              ) : (
                productClaims.map((claim) => (
                  <div
                    key={claim.claim_id}
                    className={`rounded-md border px-3 py-2 text-xs ${
                      claim.approved
                        ? 'border-slate-200 bg-slate-50/70 text-slate-800'
                        : 'border-dashed border-slate-200 bg-slate-50/30 text-slate-400'
                    }`}
                  >
                    <div className="flex items-center justify-between font-mono text-[11px]">
                      <span className="font-semibold text-slate-900">
                        {claim.claim_id}
                      </span>
                      {claim.approved ? (
                        <span className="text-emerald-700">可用</span>
                      ) : (
                        <span className="inline-flex items-center gap-0.5 text-amber-700">
                          <Lock className="h-3 w-3" />
                          未核准鎖定
                        </span>
                      )}
                    </div>
                    <p className="mt-1 line-clamp-2 leading-snug">{claim.text}</p>
                    <div className="mt-1 truncate font-mono text-[10px] text-slate-500">
                      {claim.source_id} / {claim.locator}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Function Call Kitchen Interactive Tool Execution Stage */}
        <div className="studio-dot-grid flex flex-col justify-between p-5 lg:col-span-7">
          <div>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                  <Wrench className="h-4 w-4 text-blue-700" />
                  <span>互動工具調用流水線（Function Call 工作台）</span>
                </div>
                <p className="mt-0.5 text-xs text-slate-600">
                  點選任一步驟展開檢視實際傳入參數與驗證回傳值，所有步驟皆對應真實規則引擎與模型呼叫。
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isGenerating}
                  onClick={onRunGenerate}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-800 disabled:opacity-50"
                >
                  <Play className="h-3.5 w-3.5" />
                  {isGenerating ? '執行流水線中...' : '執行完整產稿驗證'}
                </button>
                <button
                  type="button"
                  onClick={onInspectStoryboard}
                  className="whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50"
                >
                  檢視分鏡視覺台
                </button>
              </div>
            </div>

            {/* 5 Interactive Tool Call Cards */}
            <div className="space-y-2.5">
              {pipelineSteps.map((step, index) => {
                const meta = statusMeta(step.status);
                const expanded = expandedStepId === step.id;
                return (
                  <motion.div
                    key={step.id}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.18, delay: index * 0.03 }}
                    className={`rounded-lg border transition-colors ${meta.borderClass}`}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedStepId(expanded ? null : step.id)
                      }
                      className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        {meta.icon}
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-semibold text-slate-900">
                              {index + 1}. {step.toolName}
                            </span>
                            <span className="text-xs text-slate-500">
                              {step.label}
                            </span>
                          </div>
                          <div className="mt-0.5 truncate text-xs text-slate-600">
                            {step.summary}
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <span className={`text-xs font-semibold ${meta.colorClass}`}>
                          {meta.text}
                        </span>
                        {expanded ? (
                          <ChevronDown className="h-4 w-4 text-slate-400" />
                        ) : (
                          <ChevronRight className="h-4 w-4 text-slate-400" />
                        )}
                      </div>
                    </button>

                    {expanded && (
                      <div className="grid grid-cols-1 gap-3 border-t border-slate-100 bg-slate-50/70 p-3.5 font-mono text-[11px] md:grid-cols-2">
                        <div>
                          <div className="mb-1 font-sans text-[11px] font-semibold text-slate-600">
                            呼叫參數 (Input)
                          </div>
                          <pre className="overflow-x-auto rounded border border-slate-200 bg-white p-2.5 text-slate-700">
                            {JSON.stringify(step.argsPreview, null, 2)}
                          </pre>
                        </div>
                        <div>
                          <div className="mb-1 font-sans text-[11px] font-semibold text-slate-600">
                            驗證結果 (Output)
                          </div>
                          <pre className="overflow-x-auto rounded border border-slate-200 bg-white p-2.5 text-slate-700">
                            {JSON.stringify(step.resultPreview, null, 2)}
                          </pre>
                        </div>
                      </div>
                    )}
                  </motion.div>
                );
              })}
            </div>
          </div>

          {/* Pipeline Output Summary Footer */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-600">
            <span>
              單一控制變數：<strong className="text-slate-900">{brief.ab_variable}</strong>
            </span>
            {lastValidation && (
              <span
                className={`font-mono font-semibold tabular-nums ${
                  lastValidation.canExport ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                A:{lastValidation.variantA.totalDuration.toFixed(1)}s · B:
                {lastValidation.variantB.totalDuration.toFixed(1)}s ·{' '}
                {lastValidation.canExport ? '可匯出待拍攝包' : '已阻擋匯出'}
              </span>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
