import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Pause, Play, RotateCcw, Sparkles } from 'lucide-react';
import type { Brief, Claim, Shot } from '../types.ts';
import { MAX_DURATION_SEC } from '../lib/validators.ts';
import { VisualFrame, resolveShotVisualSrc } from './VisualFrame.tsx';

interface StoryboardVisualStageProps {
  brief: Brief;
  variantAAngle: string;
  variantBAngle: string;
  shotsA: Shot[];
  shotsB: Shot[];
  claims: Claim[];
}

export const StoryboardVisualStage: React.FC<StoryboardVisualStageProps> = ({
  brief,
  variantAAngle,
  variantBAngle,
  shotsA,
  shotsB,
  claims,
}) => {
  const maxDurationA = shotsA.length > 0 ? shotsA[shotsA.length - 1].end_sec : 20;
  const maxDurationB = shotsB.length > 0 ? shotsB[shotsB.length - 1].end_sec : 20;
  const maxDuration = Math.max(maxDurationA, maxDurationB, brief.duration_sec, 1);
  const timelineScaleMax = Math.max(MAX_DURATION_SEC, maxDuration);

  const [playheadSec, setPlayheadSec] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      setPlayheadSec((prev) => {
        const next = Number((prev + 0.5).toFixed(1));
        if (next >= maxDuration) {
          setIsPlaying(false);
          return 0;
        }
        return next;
      });
    }, 500);
    return () => window.clearInterval(timer);
  }, [isPlaying, maxDuration]);

  const claimMap = new Map(claims.map((c) => [c.claim_id, c]));

  const findActiveShot = (shots: Shot[], sec: number): { shot: Shot | null; index: number } => {
    if (shots.length === 0) return { shot: null, index: 0 };
    const idx = shots.findIndex((s) => sec >= s.start_sec && sec < s.end_sec);
    if (idx !== -1) return { shot: shots[idx], index: idx };
    return { shot: shots[shots.length - 1], index: shots.length - 1 };
  };

  const activeA = findActiveShot(shotsA, playheadSec);
  const activeB = findActiveShot(shotsB, playheadSec);

  const renderPreviewPhone = (
    variant: 'A' | 'B',
    angle: string,
    active: { shot: Shot | null; index: number },
  ) => {
    const shot = active.shot;
    const visualInfo = resolveShotVisualSrc(variant, active.index, shot?.visual ?? '');
    return (
      <div className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5 text-xs">
          <div className="min-w-0">
            <span className="font-mono font-semibold text-slate-900">
              Variant {variant}
            </span>
            <span className="mx-1.5 text-slate-300">·</span>
            <span className="truncate text-slate-600">{angle}</span>
          </div>
          {shot && (
            <span className="shrink-0 font-mono text-[11px] tabular-nums text-slate-500">
              {shot.shot_id} ({shot.start_sec}s–{shot.end_sec}s)
            </span>
          )}
        </div>

        {/* Visual Frame with Measured Contrast Scrim & Live Subtitle Overlay */}
        <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-900">
          <VisualFrame
            src={visualInfo.src}
            alt={visualInfo.alt}
            className="h-full w-full object-cover transition-transform duration-300"
            fallbackLabel={`${variant} 組視覺參考`}
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-slate-950/20" />

          {/* Top Left Unboxed Reference Metadata */}
          <div className="absolute left-3.5 top-3 flex items-center gap-2 font-mono text-[11px] text-white/90">
            <span>{shot?.shot_id ?? '—'}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{playheadSec.toFixed(1)}s</span>
            <span aria-hidden="true">·</span>
            <span>分鏡視覺示意（非成片）</span>
          </div>

          {/* Bottom Subtitle & CTA Overlay */}
          <div className="absolute inset-x-0 bottom-0 p-4 text-white">
            <motion.div
              key={`${variant}-${shot?.shot_id ?? 'none'}`}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16 }}
              className="space-y-1.5"
            >
              <div className="text-sm font-semibold leading-snug text-white">
                {shot?.subtitle ?? '尚無字幕'}
              </div>
              {shot?.cta && (
                <div className="inline-block border border-white/40 bg-slate-950/60 px-2.5 py-1 text-[11px] font-medium text-white">
                  CTA：{shot.cta}
                </div>
              )}
            </motion.div>
          </div>
        </div>

        {/* Spoken Voiceover & Claim Source Footer */}
        <div className="space-y-2 p-4 text-xs">
          <div className="leading-relaxed text-slate-800">
            <span className="mr-1.5 font-semibold text-slate-500">口白</span>
            {shot?.voice ?? '—'}
          </div>
          <div className="leading-relaxed text-slate-600">
            <span className="mr-1.5 font-semibold text-slate-500">畫面</span>
            {shot?.visual ?? '—'}
          </div>
          <div className="border-t border-slate-100 pt-2 text-[11px] text-slate-500">
            {shot && shot.claim_ids.length > 0 ? (
              shot.claim_ids.map((cid) => {
                const c = claimMap.get(cid);
                return (
                  <span key={cid} className="mr-3 inline-block">
                    <strong className="font-mono text-emerald-700">{cid}</strong>
                    {c ? ` · ${c.text}（${c.source_id} / ${c.locator}）` : ' · 未知賣點'}
                  </span>
                );
              })
            ) : (
              <span>本鏡為情境鋪陳（無規格賣點引用）</span>
            )}
          </div>
        </div>
      </div>
    );
  };

  const renderTrack = (variant: 'A' | 'B', shots: Shot[]) => (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-mono font-semibold text-slate-700">
          Track {variant}
        </span>
        <span className="font-mono tabular-nums text-slate-500">
          總長 {(shots[shots.length - 1]?.end_sec ?? 0).toFixed(1)}s / 上限 30.0s
        </span>
      </div>
      <div className="relative flex h-9 w-full overflow-hidden rounded-md border border-slate-200 bg-slate-100">
        {/* 30s Limit Line when >30s */}
        {timelineScaleMax > MAX_DURATION_SEC && (
          <div
            style={{ left: `${(MAX_DURATION_SEC / timelineScaleMax) * 100}%` }}
            className="pointer-events-none absolute inset-y-0 z-10 w-px bg-red-600"
            title="30 秒合法上限"
          />
        )}
        {shots.map((shot, idx) => {
          const widthPct = Math.max(
            4,
            ((Math.max(0.5, shot.end_sec - shot.start_sec)) / timelineScaleMax) * 100,
          );
          const isOverLimit = shot.end_sec > MAX_DURATION_SEC;
          const isCurrent =
            playheadSec >= shot.start_sec &&
            (playheadSec < shot.end_sec ||
              (idx === shots.length - 1 && playheadSec >= shot.start_sec));
          const isAbHook = idx === 0;
          return (
            <button
              key={shot.shot_id}
              type="button"
              style={{ width: `${widthPct}%` }}
              onClick={() => {
                setIsPlaying(false);
                setPlayheadSec(shot.start_sec);
              }}
              className={`flex h-full items-center justify-between border-r border-white/70 px-2 text-left font-mono text-[11px] transition-colors ${
                isOverLimit
                  ? 'bg-red-600 text-white'
                  : isCurrent
                    ? 'bg-slate-900 text-white'
                    : isAbHook
                      ? 'bg-blue-700/90 text-white hover:bg-blue-800'
                      : 'bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <span className="truncate font-semibold">{shot.shot_id}</span>
              <span className="hidden tabular-nums opacity-80 sm:inline">
                {shot.start_sec}–{shot.end_sec}s
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <section className="studio-dot-grid rounded-xl border border-slate-200 p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
            <Sparkles className="h-4 w-4 text-blue-700" />
            <span>A/B 雙軌分鏡視覺台與節奏預覽（點選任一鏡頭切換影格）</span>
          </div>
          <p className="mt-0.5 text-xs text-slate-600">
            藍色首鏡標示「A/B 唯一變動開頭角度」，其餘中後段維持一致條件；若超出 30 秒上限則標紅警示。
          </p>
        </div>

        <div className="no-print flex items-center gap-2">
          <span className="font-mono text-xs font-semibold tabular-nums text-slate-800">
            {playheadSec.toFixed(1)}s / {maxDuration.toFixed(1)}s
          </span>
          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
          >
            {isPlaying ? (
              <>
                <Pause className="h-3.5 w-3.5" />
                暫停預覽
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" />
                播放分鏡節奏
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setPlayheadSec(0);
            }}
            aria-label="重置時間軸至 0 秒"
            className="rounded-lg border border-slate-300 bg-white p-1.5 text-slate-600 hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Dual-track proportional timeline */}
      <div className="mb-5 space-y-2.5 rounded-lg border border-slate-200 bg-white p-4">
        {renderTrack('A', shotsA)}
        {renderTrack('B', shotsB)}
      </div>

      {/* Side-by-Side A vs B Visual Preview Frames */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {renderPreviewPhone('A', variantAAngle, activeA)}
        {renderPreviewPhone('B', variantBAngle, activeB)}
      </div>
    </section>
  );
};
