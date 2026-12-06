import React, { useState } from 'react';
import { Clapperboard } from 'lucide-react';
import type { Variant } from '../types.ts';

export const STUDIO_ASSETS = {
  heroWorkbench: '/src/assets/images/studio_kitchen_workbench_1796538469674.jpg',
  shotAClutter: '/src/assets/images/shot_a_cluttered_counter_1796538470098.jpg',
  shotBMeasure: '/src/assets/images/shot_b_measure_gap_1796538471206.jpg',
  shotOrganizedTiers: '/src/assets/images/shot_organized_tiers_1796538471442.jpg',
} as const;

export function resolveShotVisualSrc(
  variant: Variant,
  shotIndex: number,
  visualText: string,
): { src: string; alt: string } {
  const lower = visualText.toLowerCase();
  if (shotIndex === 0) {
    if (variant === 'B' || lower.includes('捲尺') || lower.includes('500mm') || lower.includes('尺寸')) {
      return {
        src: STUDIO_ASSETS.shotBMeasure,
        alt: '捲尺實測 500mm 餐廚牆角寬度示意畫面',
      };
    }
    return {
      src: STUDIO_ASSETS.shotAClutter,
      alt: '小宅餐廚檯面雜亂整理前示意畫面',
    };
  }
  if (shotIndex === 1) {
    return {
      src: STUDIO_ASSETS.shotBMeasure,
      alt: '示範收納設備 500mm 寬度對應餐廚縫隙示意畫面',
    };
  }
  if (shotIndex === 2) {
    return {
      src: STUDIO_ASSETS.shotOrganizedTiers,
      alt: '三段式可調層板收納瓶罐與餐盤示意畫面',
    };
  }
  return {
    src: STUDIO_ASSETS.heroWorkbench,
    alt: '整理後清爽餐廚全景與示範收納設備成品示意畫面',
  };
}

interface VisualFrameProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export const VisualFrame: React.FC<VisualFrameProps> = ({
  src,
  alt,
  className = 'h-full w-full object-cover',
  fallbackLabel = '分鏡視覺參考',
}) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-slate-100 p-4 text-center text-slate-500">
        <Clapperboard className="h-6 w-6 text-slate-400" />
        <span className="text-xs font-medium">{fallbackLabel}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
