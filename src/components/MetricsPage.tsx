import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Copy,
  Check,
  Download,
  Info,
  Plus,
  Trash2,
} from 'lucide-react';
import type { Brief, DataKind, GovernanceChecklist, Metric, Variant } from '../types.ts';
import { computeMetricRates, formatPercent } from '../lib/validators.ts';
import { buildMetricsCsv, downloadTextFile } from '../lib/exporters.ts';

interface MetricsPageProps {
  briefs: Brief[];
  metrics: Metric[];
  governance: GovernanceChecklist;
  enterpriseConfirmed: boolean;
  onAddMetric: (metric: Metric) => void;
  onUpdateMetric: (metric: Metric) => void;
  onDeleteMetric: (id: string) => void;
}

export const MetricsPage: React.FC<MetricsPageProps> = ({
  briefs,
  metrics,
  governance,
  enterpriseConfirmed,
  onAddMetric,
  onDeleteMetric,
}) => {
  const campaigns = useMemo(
    () => Array.from(new Set(metrics.map((m) => m.campaign_id))),
    [metrics],
  );
  const [selectedCampaign, setSelectedCampaign] = useState<string>(
    campaigns[0] ?? 'CAMP-B01-SYN',
  );

  // New metric manual entry form state
  const [formCampaignId, setFormCampaignId] = useState('CAMP-B01-SYN');
  const [formBriefId, setFormBriefId] = useState(briefs[0]?.brief_id ?? 'B01');
  const [formVariant, setFormVariant] = useState<Variant>('A');
  const [formPeriod, setFormPeriod] = useState('2026-W50（人工填寫）');
  const [formImpressions, setFormImpressions] = useState('100');
  const [formConsults, setFormConsults] = useState('5');
  const [formHandoffs, setFormHandoffs] = useState('3');
  const [formStoreVisits, setFormStoreVisits] = useState('1');
  const [formDataKind, setFormDataKind] = useState<DataKind>('synthetic');
  const [formNotes, setFormNotes] = useState('');

  // Anonymous LINE / Store tracking builder
  const [trackChannel, setTrackChannel] = useState<'LINE' | 'STORE_QR'>('LINE');
  const [trackCampaign, setTrackCampaign] = useState('CAMP-B01-SYN');
  const [trackCohort, setTrackCohort] = useState('B01_small_home');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const activeCampaign = campaigns.includes(selectedCampaign)
    ? selectedCampaign
    : campaigns[0] ?? '';

  const campaignRows = useMemo(
    () => metrics.filter((m) => m.campaign_id === activeCampaign),
    [metrics, activeCampaign],
  );

  const rowA = campaignRows.find((r) => r.variant === 'A') ?? null;
  const rowB = campaignRows.find((r) => r.variant === 'B') ?? null;
  const ratesA = rowA ? computeMetricRates(rowA) : null;
  const ratesB = rowB ? computeMetricRates(rowB) : null;

  const hasSyntheticInComparison =
    !rowA || !rowB || rowA.data_kind === 'synthetic' || rowB.data_kind === 'synthetic';

  const lowSampleActual =
    !hasSyntheticInComparison &&
    rowA &&
    rowB &&
    (rowA.impressions < 300 || rowB.impressions < 300);

  const consultDiffPp =
    ratesA?.consultRate !== null &&
    ratesA?.consultRate !== undefined &&
    ratesB?.consultRate !== null &&
    ratesB?.consultRate !== undefined
      ? (ratesB.consultRate - ratesA.consultRate) * 100
      : null;

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const impressions = Math.max(0, Math.floor(Number(formImpressions) || 0));
    const consults = Math.max(0, Math.floor(Number(formConsults) || 0));
    const handoffs = Math.max(0, Math.floor(Number(formHandoffs) || 0));
    const store_visits = Math.max(0, Math.floor(Number(formStoreVisits) || 0));
    const effectiveKind: DataKind = enterpriseConfirmed ? formDataKind : 'synthetic';

    const created: Metric = {
      id: `M-${Date.now().toString().slice(-4)}`,
      campaign_id: formCampaignId.trim() || 'CAMP-NEW',
      brief_id: formBriefId,
      variant: formVariant,
      period: formPeriod.trim() || '未指定區間',
      attribution_window: governance.attribution_window_policy,
      impressions,
      consults,
      handoffs,
      store_visits,
      data_kind: effectiveKind,
      notes:
        formNotes.trim() ||
        (effectiveKind === 'synthetic'
          ? '合成示範數據，不代表真實成效。'
          : '人工發布後實測紀錄。'),
    };
    onAddMetric(created);
    setSelectedCampaign(created.campaign_id);
    setFormNotes('');
  };

  const handleAddZeroImpressionTest = () => {
    const created: Metric = {
      id: `M-ZERO-${Date.now().toString().slice(-3)}`,
      campaign_id: 'CAMP-ZERO-TEST',
      brief_id: briefs[0]?.brief_id ?? 'B01',
      variant: 'A',
      period: '除零邊界測試（曝光=0）',
      attribution_window: governance.attribution_window_policy,
      impressions: 0,
      consults: 0,
      handoffs: 0,
      store_visits: 0,
      data_kind: 'synthetic',
      notes: '驗證分母曝光為 0 時，轉換率嚴格回傳 null，不發生除零錯誤。',
    };
    onAddMetric(created);
    setSelectedCampaign('CAMP-ZERO-TEST');
  };

  const buildAnonTrackingLink = (variant: Variant) => {
    const base =
      trackChannel === 'LINE'
        ? 'https://line.me/R/ti/p/@baolong-demo'
        : 'https://baolong.example.invalid/store-checkin';
    const params = new URLSearchParams({
      utm_source: 'short_video',
      utm_medium: trackChannel === 'LINE' ? 'line_handoff' : 'store_qr',
      utm_campaign: trackCampaign.trim() || 'CAMP-B01-SYN',
      utm_content: `variant_${variant}`,
      anon_cohort: trackCohort.trim() || 'B01_small_home',
    });
    return `${base}?${params.toString()}`;
  };

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      // Fallback ignored safely in sandboxed iframe
    }
  };

  const handleExportCsv = () => {
    const csv = buildMetricsCsv(metrics);
    downloadTextFile('baolong_ab_metrics_log.csv', csv, 'text/csv;charset=utf-8');
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <section className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span>工作流步驟 3 / 3</span>
            <span aria-hidden="true">·</span>
            <span>A/B 實驗計畫與成效紀錄</span>
            <span aria-hidden="true">·</span>
            <span>支援匿名 LINE／門市導流追蹤</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            A/B 測試計畫、公式轉換率與資料限制
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleAddZeroImpressionTest}
            className="whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            測試曝光為 0（除零防呆）
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" />
            匯出成效表 CSV (Sheets)
          </button>
        </div>
      </section>

      {/* Experiment Definition & Denominators */}
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <h2 className="text-base font-semibold text-slate-900">
          一、事件分母與歸因窗口前置定義
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-4 text-xs text-slate-600 md:grid-cols-3">
          <div className="rounded-md border border-slate-100 bg-slate-50 p-3.5">
            <div className="font-semibold text-slate-900">單一變數與公平控制</div>
            <p className="mt-1 leading-relaxed">
              同一測試活動（campaign_id）下，A/B 僅改變單一開頭切入角度；投放期間、預算分配、CTA 與歸因窗口須保持一致。
            </p>
          </div>
          <div className="rounded-md border border-slate-100 bg-slate-50 p-3.5">
            <div className="font-semibold text-slate-900">公式與除零規範</div>
            <p className="mt-1 leading-relaxed">{governance.metrics_denominator_policy}</p>
          </div>
          <div className="rounded-md border border-slate-100 bg-slate-50 p-3.5">
            <div className="font-semibold text-slate-900">歸因窗口與隱私界線</div>
            <p className="mt-1 leading-relaxed">{governance.attribution_window_policy}</p>
          </div>
        </div>
      </section>

      {/* A/B Comparison & Strict Limitations Banner */}
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              二、A/B 成效比較與資料限制判讀
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              所有比率均依公式即時計算；若為合成數據（data_kind=synthetic），嚴格禁止宣布勝者或推論真實提升。
            </p>
          </div>
          <select
            value={activeCampaign}
            onChange={(e) => setSelectedCampaign(e.target.value)}
            aria-label="選擇比較活動"
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 font-mono text-xs text-slate-800"
          >
            {campaigns.map((cid) => (
              <option key={cid} value={cid}>
                {cid}
              </option>
            ))}
          </select>
        </div>

        {/* Strict Synthetic / Limitation Notice */}
        {hasSyntheticInComparison ? (
          <div className="mb-5 rounded-md border border-amber-300 bg-amber-50/70 p-4 text-xs text-amber-950">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <div className="space-y-1">
                <div className="font-semibold text-amber-900">
                  僅供教學計算（data_kind = synthetic）— 不宣稱已驗證提升、不宣布勝者
                </div>
                <p className="leading-relaxed text-amber-900/90">
                  目前活動 <span className="font-mono">{activeCampaign}</span> 包含合成示範數據。下列數值（例如 A 組 5.00% 與 B 組 8.00%）僅驗證公式運算與版面判讀，<strong>完全不代表真實市場成效</strong>。須於階段 3 人工發布核准內容並累積真實流量後，方可進行實測分析。
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div className="mb-5 rounded-md border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700">
            <div className="flex items-start gap-2.5">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-600" />
              <div className="space-y-1">
                <div className="font-semibold text-slate-900">
                  實測數據判讀限制（data_kind = actual）
                </div>
                <p className="leading-relaxed">
                  {lowSampleActual
                    ? '目前單組曝光低於 300 次，樣本數不足，暫不建議判定勝者。請持續蒐集完整歸因窗口數據。'
                    : '比較結果仍受自然流量波動、受眾重疊與線下未歸因來客影響，請搭配人工質化回饋共同判讀。'}
                </p>
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {/* Variant A Card */}
          <div className="rounded-md border border-slate-200 p-4">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span className="font-semibold text-slate-900">Variant A</span>
              <span className="font-mono">{rowA?.data_kind ?? '無資料'}</span>
            </div>
            <div className="mt-3 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">曝光數 (impressions)</span>
                <span className="font-mono font-medium tabular-nums text-slate-900">
                  {rowA ? rowA.impressions.toLocaleString() : '—'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">諮詢數 / 諮詢率</span>
                <span className="font-mono font-semibold tabular-nums text-slate-900">
                  {rowA ? `${rowA.consults} (${formatPercent(ratesA?.consultRate ?? null)})` : '—'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">導流數 / 導流率</span>
                <span className="font-mono tabular-nums text-slate-800">
                  {rowA ? `${rowA.handoffs} (${formatPercent(ratesA?.handoffRate ?? null)})` : '—'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">到店數 / 到店率(依導流)</span>
                <span className="font-mono tabular-nums text-slate-800">
                  {rowA
                    ? `${rowA.store_visits} (${formatPercent(ratesA?.visitPerHandoffRate ?? null)})`
                    : '—'}
                </span>
              </div>
            </div>
          </div>

          {/* Variant B Card */}
          <div className="rounded-md border border-slate-200 p-4">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span className="font-semibold text-slate-900">Variant B</span>
              <span className="font-mono">{rowB?.data_kind ?? '無資料'}</span>
            </div>
            <div className="mt-3 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">曝光數 (impressions)</span>
                <span className="font-mono font-medium tabular-nums text-slate-900">
                  {rowB ? rowB.impressions.toLocaleString() : '—'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">諮詢數 / 諮詢率</span>
                <span className="font-mono font-semibold tabular-nums text-slate-900">
                  {rowB ? `${rowB.consults} (${formatPercent(ratesB?.consultRate ?? null)})` : '—'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">導流數 / 導流率</span>
                <span className="font-mono tabular-nums text-slate-800">
                  {rowB ? `${rowB.handoffs} (${formatPercent(ratesB?.handoffRate ?? null)})` : '—'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">到店數 / 到店率(依導流)</span>
                <span className="font-mono tabular-nums text-slate-800">
                  {rowB
                    ? `${rowB.store_visits} (${formatPercent(ratesB?.visitPerHandoffRate ?? null)})`
                    : '—'}
                </span>
              </div>
            </div>
          </div>

          {/* Comparison Conclusion Card */}
          <div className="rounded-md border border-slate-200 bg-slate-50/70 p-4">
            <div className="text-xs font-semibold text-slate-900">
              公式差值摘要（B − A）
            </div>
            <div className="mt-3 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">諮詢率算術差值</span>
                <span className="font-mono font-semibold tabular-nums text-slate-900">
                  {consultDiffPp === null
                    ? 'null（缺少有效分母）'
                    : `${consultDiffPp >= 0 ? '+' : ''}${consultDiffPp.toFixed(2)} 個百分點`}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">是否宣布勝者</span>
                <span className="font-semibold text-amber-800">
                  {hasSyntheticInComparison
                    ? '否（合成示範禁用結論）'
                    : lowSampleActual
                      ? '否（樣本未達門檻）'
                      : '須配合人工統計檢定'}
                </span>
              </div>
              <p className="pt-2 text-[11px] leading-relaxed text-slate-500">
                資料限制：未達顯著水準、跨平台歸因遺漏或分母為 0 時，均不做出勝出宣告。
              </p>
            </div>
          </div>
        </div>

        {/* Visual Funnel Comparison Bars */}
        <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50/50 p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-900">
              轉換漏斗比例視覺化（A 組 vs B 組）
            </span>
            <span className="font-mono text-[11px] text-slate-500">
              {hasSyntheticInComparison
                ? '合成示範視覺化 · 僅供公式驗證，不宣布勝者'
                : '實測比例視覺化 · 依活動總曝光對齊'}
            </span>
          </div>

          <div className="space-y-3">
            {[
              {
                label: '諮詢率 (consults / impressions)',
                valA: ratesA?.consultRate ?? null,
                valB: ratesB?.consultRate ?? null,
                countA: rowA ? `${rowA.consults}/${rowA.impressions}` : '—',
                countB: rowB ? `${rowB.consults}/${rowB.impressions}` : '—',
              },
              {
                label: 'LINE／門市導流率 (handoffs / impressions)',
                valA: ratesA?.handoffRate ?? null,
                valB: ratesB?.handoffRate ?? null,
                countA: rowA ? `${rowA.handoffs}/${rowA.impressions}` : '—',
                countB: rowB ? `${rowB.handoffs}/${rowB.impressions}` : '—',
              },
              {
                label: '到店率 (store_visits / handoffs)',
                valA: ratesA?.visitPerHandoffRate ?? null,
                valB: ratesB?.visitPerHandoffRate ?? null,
                countA: rowA ? `${rowA.store_visits}/${rowA.handoffs}` : '—',
                countB: rowB ? `${rowB.store_visits}/${rowB.handoffs}` : '—',
              },
            ].map((row) => {
              const maxRate = Math.max(row.valA ?? 0, row.valB ?? 0, 0.1);
              const pctA = row.valA !== null ? Math.min(100, (row.valA / maxRate) * 100) : 0;
              const pctB = row.valB !== null ? Math.min(100, (row.valB / maxRate) * 100) : 0;
              return (
                <div key={row.label} className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between text-[11px] text-slate-600">
                    <span className="font-medium text-slate-800">{row.label}</span>
                    <span className="font-mono tabular-nums text-slate-500">
                      A: {formatPercent(row.valA)} ({row.countA}) · B: {formatPercent(row.valB)} ({row.countB})
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    <div className="flex items-center gap-2">
                      <span className="w-5 font-mono text-[11px] font-semibold text-slate-700">A</span>
                      <div className="h-2.5 flex-1 overflow-hidden rounded-sm bg-slate-200">
                        <div
                          style={{ width: `${pctA}%` }}
                          className="h-full bg-slate-800 transition-all duration-300"
                        />
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-5 font-mono text-[11px] font-semibold text-blue-700">B</span>
                      <div className="h-2.5 flex-1 overflow-hidden rounded-sm bg-slate-200">
                        <div
                          style={{ width: `${pctB}%` }}
                          className="h-full bg-blue-700 transition-all duration-300"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Metrics Ledger Table + Manual Entry */}
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <div className="mb-4">
          <h2 className="text-base font-semibold text-slate-900">
            三、成效紀錄明細表（Schema：Metric）
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            人工發布核准內容後手動填入各週期數據；當 impressions = 0 時，所有比率欄位嚴格輸出 <span className="font-mono">null</span>。
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <th className="px-3 py-2.5 font-mono">campaign_id</th>
                <th className="px-3 py-2.5 font-mono">組別</th>
                <th className="px-3 py-2.5">期間</th>
                <th className="px-3 py-2.5 font-mono">data_kind</th>
                <th className="px-3 py-2.5 text-right font-mono">曝光</th>
                <th className="px-3 py-2.5 text-right font-mono">諮詢</th>
                <th className="px-3 py-2.5 text-right font-mono">導流</th>
                <th className="px-3 py-2.5 text-right font-mono">到店</th>
                <th className="px-3 py-2.5 text-right font-mono">諮詢率</th>
                <th className="px-3 py-2.5 text-right font-mono">導流率</th>
                <th className="px-3 py-2.5 text-right">移除</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {metrics.map((m) => {
                const rates = computeMetricRates(m);
                return (
                  <tr key={m.id} className="hover:bg-slate-50/70">
                    <td className="px-3 py-2.5 font-mono font-medium text-slate-900">
                      {m.campaign_id}
                    </td>
                    <td className="px-3 py-2.5 font-mono font-semibold text-slate-800">
                      {m.variant}
                    </td>
                    <td className="px-3 py-2.5 text-slate-600">{m.period}</td>
                    <td className="px-3 py-2.5 font-mono">
                      <span
                        className={
                          m.data_kind === 'synthetic'
                            ? 'text-amber-700 font-medium'
                            : 'text-emerald-700 font-medium'
                        }
                      >
                        {m.data_kind}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-900">
                      {m.impressions}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-900">
                      {m.consults}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-900">
                      {m.handoffs}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-900">
                      {m.store_visits}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums text-slate-900">
                      {formatPercent(rates.consultRate)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700">
                      {formatPercent(rates.handoffRate)}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => onDeleteMetric(m.id)}
                        aria-label={`刪除紀錄 ${m.id}`}
                        className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Manual Metric Form */}
        <form
          onSubmit={handleAddSubmit}
          className="mt-6 border-t border-slate-100 pt-5"
        >
          <div className="mb-3 text-xs font-semibold text-slate-800">
            人工新增成效紀錄列
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-6">
            <label className="space-y-1">
              <span className="block text-[11px] text-slate-500">campaign_id</span>
              <input
                type="text"
                value={formCampaignId}
                onChange={(e) => setFormCampaignId(e.target.value)}
                className="w-full rounded border border-slate-300 px-2.5 py-1.5 font-mono text-xs"
              />
            </label>
            <label className="space-y-1">
              <span className="block text-[11px] text-slate-500">Brief</span>
              <select
                value={formBriefId}
                onChange={(e) => setFormBriefId(e.target.value)}
                className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs"
              >
                {briefs.map((b) => (
                  <option key={b.brief_id} value={b.brief_id}>
                    {b.brief_id}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="block text-[11px] text-slate-500">variant</span>
              <select
                value={formVariant}
                onChange={(e) => setFormVariant(e.target.value as Variant)}
                className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs"
              >
                <option value="A">A</option>
                <option value="B">B</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="block text-[11px] text-slate-500">period</span>
              <input
                type="text"
                value={formPeriod}
                onChange={(e) => setFormPeriod(e.target.value)}
                className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
              />
            </label>
            <label className="space-y-1">
              <span className="block text-[11px] text-slate-500">data_kind</span>
              <select
                value={enterpriseConfirmed ? formDataKind : 'synthetic'}
                disabled={!enterpriseConfirmed}
                onChange={(e) => setFormDataKind(e.target.value as DataKind)}
                className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs disabled:bg-slate-100 disabled:text-slate-500"
              >
                <option value="synthetic">synthetic（合成示範）</option>
                <option value="actual">actual（人工發布後實測）</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="block text-[11px] text-slate-500">impressions</span>
              <input
                type="number"
                min={0}
                value={formImpressions}
                onChange={(e) => setFormImpressions(e.target.value)}
                className="w-full rounded border border-slate-300 px-2.5 py-1.5 font-mono text-xs tabular-nums"
              />
            </label>
            <label className="space-y-1">
              <span className="block text-[11px] text-slate-500">consults</span>
              <input
                type="number"
                min={0}
                value={formConsults}
                onChange={(e) => setFormConsults(e.target.value)}
                className="w-full rounded border border-slate-300 px-2.5 py-1.5 font-mono text-xs tabular-nums"
              />
            </label>
            <label className="space-y-1">
              <span className="block text-[11px] text-slate-500">handoffs (LINE/門市)</span>
              <input
                type="number"
                min={0}
                value={formHandoffs}
                onChange={(e) => setFormHandoffs(e.target.value)}
                className="w-full rounded border border-slate-300 px-2.5 py-1.5 font-mono text-xs tabular-nums"
              />
            </label>
            <label className="space-y-1">
              <span className="block text-[11px] text-slate-500">store_visits</span>
              <input
                type="number"
                min={0}
                value={formStoreVisits}
                onChange={(e) => setFormStoreVisits(e.target.value)}
                className="w-full rounded border border-slate-300 px-2.5 py-1.5 font-mono text-xs tabular-nums"
              />
            </label>
            <label className="col-span-2 space-y-1">
              <span className="block text-[11px] text-slate-500">備註 (notes)</span>
              <input
                type="text"
                placeholder="記錄流量異常或投放條件"
                value={formNotes}
                onChange={(e) => setFormNotes(e.target.value)}
                className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
              />
            </label>
            <div className="flex items-end">
              <button
                type="submit"
                className="inline-flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-md bg-blue-700 px-3 py-2 text-xs font-medium text-white hover:bg-blue-800"
              >
                <Plus className="h-3.5 w-3.5" />
                新增紀錄
              </button>
            </div>
          </div>
          {!enterpriseConfirmed && (
            <p className="mt-2 text-[11px] text-slate-500">
              註：尚未完成階段 1 企業內容確認前，新增成效紀錄一律鎖定為 <span className="font-mono">data_kind=synthetic</span>。
            </p>
          )}
        </form>
      </section>

      {/* Anonymous LINE / Store Tracking Helper (Bonus feature) */}
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <div className="mb-4">
          <h2 className="text-base font-semibold text-slate-900">
            四、LINE／門市匿名導流追蹤參數產生器（無個資 PII）
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            僅以匿名活動與組別參數區分 A/B 來源（不帶入姓名、電話或裝置識別碼），供 LINE 入口與門市 QR 統計使用。
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <label className="space-y-1">
            <span className="block text-xs text-slate-600">導流端點</span>
            <select
              value={trackChannel}
              onChange={(e) => setTrackChannel(e.target.value as 'LINE' | 'STORE_QR')}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs"
            >
              <option value="LINE">LINE 官方帳號匿名入口</option>
              <option value="STORE_QR">門市諮詢頁匿名 QR 參數</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="block text-xs text-slate-600">活動代碼 (utm_campaign)</span>
            <input
              type="text"
              value={trackCampaign}
              onChange={(e) => setTrackCampaign(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-xs"
            />
          </label>
          <label className="space-y-1">
            <span className="block text-xs text-slate-600">匿名分群代號 (anon_cohort)</span>
            <input
              type="text"
              value={trackCohort}
              onChange={(e) => setTrackCohort(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-xs"
            />
          </label>
        </div>

        <div className="mt-4 space-y-2.5">
          {(['A', 'B'] as const).map((v) => {
            const url = buildAnonTrackingLink(v);
            const key = `track-${v}`;
            return (
              <div
                key={v}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-semibold text-slate-700">
                    Variant {v} 匿名追蹤連結（示範網域，待企業確認後替換正式網域）
                  </div>
                  <div className="truncate font-mono text-xs text-slate-600">{url}</div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopy(key, url)}
                  className="inline-flex items-center gap-1 whitespace-nowrap rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  {copiedKey === key ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-700" />
                      已複製
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      複製參數
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
