import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileText,
  GitCompare,
  Lock,
  Plus,
  Printer,
  Save,
  Trash2,
  XCircle,
} from 'lucide-react';
import type {
  Brief,
  Claim,
  ForbiddenRule,
  Shot,
  StoryboardVersion,
  UserRole,
  Variant,
} from '../types.ts';
import { validateStoryboardPair } from '../lib/validators.ts';
import {
  buildStoryboardCsv,
  buildStoryboardMarkdown,
  downloadTextFile,
} from '../lib/exporters.ts';
import { StoryboardVisualStage } from './StoryboardVisualStage.tsx';

interface StoryboardPageProps {
  brief: Brief;
  versions: StoryboardVersion[];
  selectedVersionNum: number;
  onSelectVersion: (v: number) => void;
  claims: Claim[];
  forbiddenRules: ForbiddenRule[];
  role: UserRole;
  actorName: string;
  onSaveEditedVersion: (shotsA: Shot[], shotsB: Shot[], changeNote: string) => void;
  onReviewDecision: (
    versionNum: number,
    decision: 'approved' | 'rejected',
    notes: string,
  ) => void;
}

export const StoryboardPage: React.FC<StoryboardPageProps> = ({
  brief,
  versions,
  selectedVersionNum,
  onSelectVersion,
  claims,
  forbiddenRules,
  role,
  actorName,
  onSaveEditedVersion,
  onReviewDecision,
}) => {
  const currentVersion =
    versions.find((v) => v.version === selectedVersionNum) ??
    versions[versions.length - 1];

  const [viewMode, setViewMode] = useState<'compare' | 'edit' | 'diff'>('compare');
  const [draftA, setDraftA] = useState<Shot[]>(currentVersion?.shots_a ?? []);
  const [draftB, setDraftB] = useState<Shot[]>(currentVersion?.shots_b ?? []);
  const [editChangeNote, setEditChangeNote] = useState('');
  const [reviewNotes, setReviewNotes] = useState(currentVersion?.review_notes ?? '');
  const [diffLeftVersion, setDiffLeftVersion] = useState<number>(
    versions.length > 1 ? versions[versions.length - 2].version : 1,
  );
  const [diffRightVersion, setDiffRightVersion] = useState<number>(
    currentVersion?.version ?? 1,
  );

  // Keep draft synced when switching version/brief
  const [syncedKey, setSyncedKey] = useState(`${brief.brief_id}-v${currentVersion?.version ?? 0}`);
  const nextKey = `${brief.brief_id}-v${currentVersion?.version ?? 0}`;
  if (nextKey !== syncedKey && currentVersion) {
    setSyncedKey(nextKey);
    setDraftA(currentVersion.shots_a);
    setDraftB(currentVersion.shots_b);
    setReviewNotes(currentVersion.review_notes);
    setDiffRightVersion(currentVersion.version);
    if (versions.length > 1) {
      setDiffLeftVersion(versions[Math.max(0, versions.length - 2)].version);
    }
  }

  const activeShotsA = viewMode === 'edit' ? draftA : (currentVersion?.shots_a ?? []);
  const activeShotsB = viewMode === 'edit' ? draftB : (currentVersion?.shots_b ?? []);

  const validation = useMemo(
    () =>
      validateStoryboardPair(activeShotsA, activeShotsB, brief, claims, forbiddenRules),
    [activeShotsA, activeShotsB, brief, claims, forbiddenRules],
  );

  const claimMap = useMemo(() => new Map(claims.map((c) => [c.claim_id, c])), [claims]);
  const approvedClaims = useMemo(
    () => claims.filter((c) => c.product_id === brief.product_id && c.approved),
    [claims, brief.product_id],
  );

  if (!currentVersion) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-10 text-center">
        <p className="text-sm text-slate-600">
          目前 Brief（{brief.brief_id}）尚未產出分鏡版本，請先至「Brief 與核准賣點」頁面生成 A/B 腳本。
        </p>
      </div>
    );
  }

  const updateShot = (
    variant: Variant,
    index: number,
    patch: Partial<Shot>,
  ) => {
    const updater = (prev: Shot[]) =>
      prev.map((s, i) => (i === index ? { ...s, ...patch } : s));
    if (variant === 'A') setDraftA(updater);
    else setDraftB(updater);
  };

  const toggleShotClaim = (variant: Variant, index: number, claimId: string) => {
    const updater = (prev: Shot[]) =>
      prev.map((s, i) => {
        if (i !== index) return s;
        const exists = s.claim_ids.includes(claimId);
        return {
          ...s,
          claim_ids: exists
            ? s.claim_ids.filter((id) => id !== claimId)
            : [...s.claim_ids, claimId],
        };
      });
    if (variant === 'A') setDraftA(updater);
    else setDraftB(updater);
  };

  const addShot = (variant: Variant) => {
    const list = variant === 'A' ? draftA : draftB;
    const lastEnd = list.length > 0 ? list[list.length - 1].end_sec : 0;
    const newShot: Shot = {
      shot_id: `${variant}-0${list.length + 1}`,
      variant,
      start_sec: lastEnd,
      end_sec: Math.min(30, lastEnd + 4),
      visual: '（請填寫畫面描述）',
      voice: '（請填寫口白）',
      subtitle: '（請填寫字幕）',
      claim_ids: approvedClaims[0] ? [approvedClaims[0].claim_id] : [],
      cta: null,
    };
    if (variant === 'A') setDraftA([...list, newShot]);
    else setDraftB([...list, newShot]);
  };

  const removeShot = (variant: Variant, index: number) => {
    if (variant === 'A') setDraftA((prev) => prev.filter((_, i) => i !== index));
    else setDraftB((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSaveDraft = () => {
    onSaveEditedVersion(
      draftA,
      draftB,
      editChangeNote.trim() || `${actorName} 人工修訂分鏡內容`,
    );
    setEditChangeNote('');
    setViewMode('compare');
  };

  const handleExportCsv = () => {
    if (!validation.canExport) return;
    const csv = buildStoryboardCsv(brief, currentVersion, claims);
    downloadTextFile(
      `baolong_${brief.brief_id}_v${currentVersion.version}_storyboard.csv`,
      csv,
      'text/csv;charset=utf-8',
    );
  };

  const handleExportMarkdown = () => {
    if (!validation.canExport) return;
    const md = buildStoryboardMarkdown(brief, currentVersion, claims, validation);
    downloadTextFile(
      `baolong_${brief.brief_id}_v${currentVersion.version}_shooting_pack.md`,
      md,
      'text/markdown;charset=utf-8',
    );
  };

  const renderShotReadOnlyTable = (
    variant: Variant,
    angle: string,
    shots: Shot[],
    totalSec: number,
    isContinuous: boolean,
  ) => (
    <div className="rounded-lg border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            {variant} 組分鏡表（Variant {variant}）
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">切入角度：{angle}</p>
        </div>
        <div className="flex items-center gap-2 font-mono text-xs tabular-nums">
          <span
            className={
              totalSec >= 15 && totalSec <= 30 ? 'text-emerald-700' : 'text-red-700 font-semibold'
            }
          >
            總長 {totalSec.toFixed(1)}s
          </span>
          <span className="text-slate-300">·</span>
          <span className={isContinuous ? 'text-emerald-700' : 'text-red-700 font-semibold'}>
            {isContinuous ? '鏡頭連續' : '時間軸異常'}
          </span>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <th className="w-20 px-4 py-2.5 font-mono">鏡號／秒數</th>
              <th className="px-4 py-2.5">畫面描述 (Visual)</th>
              <th className="px-4 py-2.5">口白與字幕 (Voice / Subtitle)</th>
              <th className="w-48 px-4 py-2.5">核准賣點引用與 CTA</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {shots.map((shot) => (
              <tr key={shot.shot_id} className="align-top hover:bg-slate-50/50">
                <td className="px-4 py-3 font-mono tabular-nums">
                  <div className="font-semibold text-slate-900">{shot.shot_id}</div>
                  <div className="mt-0.5 text-slate-500">
                    {shot.start_sec}s–{shot.end_sec}s
                  </div>
                </td>
                <td className="px-4 py-3 leading-relaxed text-slate-700">
                  {shot.visual}
                </td>
                <td className="px-4 py-3 space-y-1.5">
                  <div className="leading-relaxed text-slate-900">
                    <span className="mr-1.5 text-[11px] font-medium text-slate-400">
                      口白
                    </span>
                    {shot.voice}
                  </div>
                  <div className="leading-relaxed text-slate-600">
                    <span className="mr-1.5 text-[11px] font-medium text-slate-400">
                      字幕
                    </span>
                    {shot.subtitle}
                  </div>
                </td>
                <td className="px-4 py-3 space-y-1.5">
                  {shot.claim_ids.length > 0 ? (
                    shot.claim_ids.map((cid) => {
                      const c = claimMap.get(cid);
                      return (
                        <div key={cid} className="text-[11px] leading-snug">
                          <span
                            className={`font-mono font-semibold ${
                              c?.approved ? 'text-emerald-700' : 'text-red-700'
                            }`}
                          >
                            {cid}
                          </span>
                          {c ? (
                            <span className="text-slate-600">
                              {' '}
                              · {c.text}（{c.source_id} / {c.locator}）
                            </span>
                          ) : (
                            <span className="text-red-700"> · 查無來源賣點</span>
                          )}
                        </div>
                      );
                    })
                  ) : (
                    <span className="text-[11px] text-slate-400">無規格引用（情境鋪陳）</span>
                  )}
                  {shot.cta && (
                    <div className="pt-1 text-[11px] font-medium text-blue-700">
                      CTA：{shot.cta}
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  const renderShotEditor = (variant: Variant, shots: Shot[]) => (
    <div className="rounded-lg border border-slate-200 bg-white p-5">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-900">
          編輯 {variant} 組分鏡（修改後點選「儲存為新版本」）
        </h3>
        <button
          type="button"
          onClick={() => addShot(variant)}
          className="inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          <Plus className="h-3.5 w-3.5" />
          新增鏡頭
        </button>
      </div>
      <div className="space-y-4">
        {shots.map((shot, idx) => (
          <div
            key={`${variant}-${idx}`}
            className="border-t border-slate-100 pt-4 first:border-t-0 first:pt-0"
          >
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-mono text-xs">
                <span className="font-semibold text-slate-900">{shot.shot_id}</span>
                <label className="flex items-center gap-1 text-slate-600">
                  起
                  <input
                    type="number"
                    step="0.5"
                    value={shot.start_sec}
                    onChange={(e) =>
                      updateShot(variant, idx, { start_sec: Number(e.target.value) })
                    }
                    className="w-16 rounded border border-slate-300 px-1.5 py-1 text-right tabular-nums text-slate-900"
                  />
                  s
                </label>
                <label className="flex items-center gap-1 text-slate-600">
                  訖
                  <input
                    type="number"
                    step="0.5"
                    value={shot.end_sec}
                    onChange={(e) =>
                      updateShot(variant, idx, { end_sec: Number(e.target.value) })
                    }
                    className="w-16 rounded border border-slate-300 px-1.5 py-1 text-right tabular-nums text-slate-900"
                  />
                  s
                </label>
              </div>
              <button
                type="button"
                onClick={() => removeShot(variant, idx)}
                className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-red-700"
              >
                <Trash2 className="h-3.5 w-3.5" />
                移除
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <label className="space-y-1">
                <span className="text-[11px] text-slate-500">畫面描述 (visual)</span>
                <textarea
                  rows={2}
                  value={shot.visual}
                  onChange={(e) => updateShot(variant, idx, { visual: e.target.value })}
                  className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] text-slate-500">口白 (voice)</span>
                <textarea
                  rows={2}
                  value={shot.voice}
                  onChange={(e) => updateShot(variant, idx, { voice: e.target.value })}
                  className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] text-slate-500">字幕 (subtitle)</span>
                <textarea
                  rows={2}
                  value={shot.subtitle}
                  onChange={(e) => updateShot(variant, idx, { subtitle: e.target.value })}
                  className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900"
                />
              </label>
            </div>

            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span className="text-slate-500">引用核准賣點：</span>
                {approvedClaims.map((c) => (
                  <label key={c.claim_id} className="inline-flex items-center gap-1 text-slate-700">
                    <input
                      type="checkbox"
                      checked={shot.claim_ids.includes(c.claim_id)}
                      onChange={() => toggleShotClaim(variant, idx, c.claim_id)}
                    />
                    <span className="font-mono">{c.claim_id}</span>
                  </label>
                ))}
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-600">
                <span>CTA</span>
                <input
                  type="text"
                  placeholder="留空為 null"
                  value={shot.cta ?? ''}
                  onChange={(e) =>
                    updateShot(variant, idx, {
                      cta: e.target.value.trim() ? e.target.value : null,
                    })
                  }
                  className="w-48 rounded border border-slate-300 px-2 py-1 text-xs text-slate-900"
                />
              </label>
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  const leftVer = versions.find((v) => v.version === diffLeftVersion) ?? versions[0];
  const rightVer = versions.find((v) => v.version === diffRightVersion) ?? currentVersion;

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span>工作流步驟 2 / 3</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">{brief.brief_id}</span>
            <span aria-hidden="true">·</span>
            <span>{brief.product_name}</span>
            <span aria-hidden="true">·</span>
            <span>{brief.audience}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">v{currentVersion.version}</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            A/B 分鏡腳本、程式驗證與人工審稿
          </h1>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <select
            value={currentVersion.version}
            onChange={(e) => onSelectVersion(Number(e.target.value))}
            aria-label="選擇分鏡版本"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-800"
          >
            {versions.map((v) => (
              <option key={v.version} value={v.version}>
                v{v.version} · {v.created_at} ({v.review_status === 'approved' ? '已核准' : v.review_status === 'rejected' ? '退回' : '草稿'})
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setViewMode('compare')}
              className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                viewMode === 'compare'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              分鏡檢視
            </button>
            <button
              type="button"
              onClick={() => setViewMode('edit')}
              className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                viewMode === 'edit'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              編輯修訂
            </button>
            <button
              type="button"
              onClick={() => setViewMode('diff')}
              className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                viewMode === 'diff'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <GitCompare className="h-3.5 w-3.5" />
              版本比較
            </button>
          </div>
        </div>
      </section>

      {/* Programmatic Verification Summary Strip */}
      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
          <div>
            <div className="text-xs text-slate-500">A 組時間軸驗證（限 15–30s）</div>
            <div
              className={`mt-1 font-mono text-sm font-semibold tabular-nums ${
                validation.variantA.durationValid && validation.variantA.isContinuous
                  ? 'text-emerald-700'
                  : 'text-red-700'
              }`}
            >
              {validation.variantA.totalDuration.toFixed(1)}s ·{' '}
              {validation.variantA.durationValid && validation.variantA.isContinuous
                ? '連續通過'
                : '不合法（阻擋）'}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">B 組時間軸驗證（限 15–30s）</div>
            <div
              className={`mt-1 font-mono text-sm font-semibold tabular-nums ${
                validation.variantB.durationValid && validation.variantB.isContinuous
                  ? 'text-emerald-700'
                  : 'text-red-700'
              }`}
            >
              {validation.variantB.totalDuration.toFixed(1)}s ·{' '}
              {validation.variantB.durationValid && validation.variantB.isContinuous
                ? '連續通過'
                : '不合法（阻擋）'}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">逐條引用核准賣點</div>
            <div className="mt-1 font-mono text-sm font-semibold text-slate-900">
              {Array.from(
                new Set([
                  ...validation.variantA.citedApprovedClaims,
                  ...validation.variantB.citedApprovedClaims,
                ]),
              ).join(', ') || '尚未引用'}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">匯出與審核門檻狀態</div>
            <div
              className={`mt-1 flex items-center gap-1.5 text-sm font-semibold ${
                validation.canExport ? 'text-emerald-700' : 'text-red-700'
              }`}
            >
              {validation.canExport ? (
                <>
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  通過程式檢查
                </>
              ) : (
                <>
                  <Lock className="h-4 w-4 shrink-0" />
                  已阻擋匯出與核准
                </>
              )}
            </div>
          </div>
        </div>

        {/* Single-variable reminder */}
        <div className="mt-4 border-t border-slate-100 pt-3 text-xs text-slate-600">
          <span className="font-semibold text-slate-800">A/B 單一控制變數：</span>
          {currentVersion.ab_variable}
          <span className="mx-2 text-slate-300">|</span>
          <span className="font-semibold text-slate-800">固定 CTA：</span>
          {brief.cta}
        </div>

        {/* Detailed Validation Issues */}
        {validation.allIssues.length > 0 && (
          <div className="mt-4 space-y-2 border-t border-slate-100 pt-4">
            {validation.allIssues.map((issue, i) => (
              <div
                key={i}
                className={`flex items-start gap-2 rounded-md border px-3 py-2 text-xs ${
                  issue.severity === 'error'
                    ? 'border-red-200 bg-red-50/70 text-red-800'
                    : 'border-amber-200 bg-amber-50/70 text-amber-800'
                }`}
              >
                {issue.severity === 'error' ? (
                  <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                ) : (
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                )}
                <span>
                  <strong className="font-mono">[{issue.code}]</strong> {issue.message}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Visual Filmstrip, Dual-Track Timeline & A/B Frame Preview */}
      {viewMode !== 'diff' && (
        <StoryboardVisualStage
          brief={brief}
          variantAAngle={currentVersion.variant_a_angle}
          variantBAngle={currentVersion.variant_b_angle}
          shotsA={activeShotsA}
          shotsB={activeShotsB}
          claims={claims}
        />
      )}

      {/* Main Content Area by Mode */}
      {viewMode === 'compare' && (
        <div className="space-y-6">
          {renderShotReadOnlyTable(
            'A',
            currentVersion.variant_a_angle,
            currentVersion.shots_a,
            validation.variantA.totalDuration,
            validation.variantA.isContinuous,
          )}
          {renderShotReadOnlyTable(
            'B',
            currentVersion.variant_b_angle,
            currentVersion.shots_b,
            validation.variantB.totalDuration,
            validation.variantB.isContinuous,
          )}
        </div>
      )}

      {viewMode === 'edit' && (
        <div className="space-y-5">
          {renderShotEditor('A', draftA)}
          {renderShotEditor('B', draftB)}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-4">
            <input
              type="text"
              placeholder="填寫本次修訂說明（例：縮短第 2 鏡口白節奏，確保總長 20 秒）"
              value={editChangeNote}
              onChange={(e) => setEditChangeNote(e.target.value)}
              className="min-w-[260px] flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setDraftA(currentVersion.shots_a);
                  setDraftB(currentVersion.shots_b);
                  setViewMode('compare');
                }}
                className="rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleSaveDraft}
                className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800"
              >
                <Save className="h-3.5 w-3.5" />
                儲存為新版本 (v{versions.length + 1})
              </button>
            </div>
          </div>
        </div>
      )}

      {viewMode === 'diff' && (
        <section className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                版本差異比較（Version Comparison）
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                比較任意兩個歷史版本的秒數、口白、字幕與賣點引用異動，保留完整修訂脈絡。
              </p>
            </div>
            <div className="flex items-center gap-2 font-mono text-xs">
              <select
                value={leftVer.version}
                onChange={(e) => setDiffLeftVersion(Number(e.target.value))}
                className="rounded border border-slate-300 bg-white px-2.5 py-1.5"
              >
                {versions.map((v) => (
                  <option key={v.version} value={v.version}>
                    基準 v{v.version}（{v.change_note.slice(0, 18)}）
                  </option>
                ))}
              </select>
              <span className="text-slate-400">→</span>
              <select
                value={rightVer.version}
                onChange={(e) => setDiffRightVersion(Number(e.target.value))}
                className="rounded border border-slate-300 bg-white px-2.5 py-1.5"
              >
                {versions.map((v) => (
                  <option key={v.version} value={v.version}>
                    對照 v{v.version}（{v.change_note.slice(0, 18)}）
                  </option>
                ))}
              </select>
            </div>
          </div>

          {versions.length < 2 ? (
            <p className="py-6 text-center text-xs text-slate-500">
              目前僅有 1 個版本。請於「編輯修訂」儲存新版本或重新生成腳本後即可比較版本差異。
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="px-3 py-2 font-mono">組別／鏡號</th>
                    <th className="px-3 py-2">基準 v{leftVer.version}</th>
                    <th className="px-3 py-2">對照 v{rightVer.version}</th>
                    <th className="px-3 py-2">異動狀態</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(['A', 'B'] as const).map((variant) => {
                    const lList = variant === 'A' ? leftVer.shots_a : leftVer.shots_b;
                    const rList = variant === 'A' ? rightVer.shots_a : rightVer.shots_b;
                    const maxLen = Math.max(lList.length, rList.length);
                    return Array.from({ length: maxLen }).map((_, idx) => {
                      const ls = lList[idx];
                      const rs = rList[idx];
                      const changed =
                        !ls ||
                        !rs ||
                        ls.start_sec !== rs.start_sec ||
                        ls.end_sec !== rs.end_sec ||
                        ls.voice !== rs.voice ||
                        ls.subtitle !== rs.subtitle ||
                        ls.claim_ids.join(',') !== rs.claim_ids.join(',');
                      return (
                        <tr
                          key={`${variant}-${idx}`}
                          className={changed ? 'bg-amber-50/40' : ''}
                        >
                          <td className="px-3 py-2.5 font-mono font-semibold text-slate-800">
                            {ls?.shot_id ?? rs?.shot_id}
                          </td>
                          <td className="px-3 py-2.5 text-slate-600">
                            {ls ? (
                              <div>
                                <span className="font-mono text-slate-800">
                                  {ls.start_sec}s–{ls.end_sec}s
                                </span>{' '}
                                · {ls.voice}
                              </div>
                            ) : (
                              '（無此鏡頭）'
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-slate-800">
                            {rs ? (
                              <div>
                                <span className="font-mono text-slate-900">
                                  {rs.start_sec}s–{rs.end_sec}s
                                </span>{' '}
                                · {rs.voice}
                              </div>
                            ) : (
                              '（已移除）'
                            )}
                          </td>
                          <td className="px-3 py-2.5 font-medium">
                            {changed ? (
                              <span className="text-amber-700">已變更</span>
                            ) : (
                              <span className="text-slate-400">一致</span>
                            )}
                          </td>
                        </tr>
                      );
                    });
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Human Review & Export Bar */}
      <section className="no-print rounded-lg border border-slate-200 bg-white p-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900">
              <span>人工審稿與簽核（Human Review）</span>
              <span className="text-xs font-normal text-slate-500">
                · 狀態：
                {currentVersion.review_status === 'approved'
                  ? `已核准待拍攝（${currentVersion.reviewer_name} · ${currentVersion.reviewed_at}）`
                  : currentVersion.review_status === 'rejected'
                    ? `退回修改（${currentVersion.reviewer_name} · ${currentVersion.reviewed_at}）`
                    : '草稿待審'}
              </span>
            </div>

            <textarea
              rows={2}
              value={reviewNotes}
              disabled={role !== 'reviewer'}
              onChange={(e) => setReviewNotes(e.target.value)}
              placeholder={
                role === 'reviewer'
                  ? '輸入審核意見（確認核准賣點、禁用宣稱、授權素材無誤後簽核）'
                  : '目前為「行銷編輯」角色；請由左上角切換為「發布審核人」進行最終簽核。'
              }
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs text-slate-900 disabled:bg-slate-50 disabled:text-slate-500"
            />

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={role !== 'reviewer' || !validation.canApprove}
                onClick={() =>
                  onReviewDecision(currentVersion.version, 'approved', reviewNotes)
                }
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-emerald-700 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                簽核為待拍攝稿
              </button>
              <button
                type="button"
                disabled={role !== 'reviewer'}
                onClick={() =>
                  onReviewDecision(currentVersion.version, 'rejected', reviewNotes)
                }
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
              >
                退回修改
              </button>
              {role !== 'reviewer' && (
                <span className="text-xs text-slate-500">
                  （權限分離：僅「發布審核人」可簽核）
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-col justify-between space-y-3 border-t border-slate-100 pt-4 lg:col-span-5 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
            <div>
              <div className="text-sm font-semibold text-slate-900">
                輸出待拍攝分鏡包與審核表
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                本工具僅輸出待拍攝文字腳本與審核表，<strong>不假裝已生成影片或完成上架發布</strong>。若秒數不合法或含禁用宣稱，系統自動阻擋匯出。
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={!validation.canExport}
                onClick={handleExportMarkdown}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-slate-900 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <FileText className="h-3.5 w-3.5" />
                匯出 Markdown 審核表
              </button>
              <button
                type="button"
                disabled={!validation.canExport}
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Download className="h-3.5 w-3.5" />
                匯出 CSV (Sheets)
              </button>
              <button
                type="button"
                disabled={!validation.canExport}
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Printer className="h-3.5 w-3.5" />
                列印
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
