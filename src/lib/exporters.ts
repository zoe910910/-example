import type {
  Brief,
  Claim,
  FullValidationResult,
  Metric,
  StoryboardVersion,
} from '../types.ts';
import { computeMetricRates, formatPercent } from './validators.ts';

/**
 * Neutralize spreadsheet formula injection (=, +, -, @) and RFC-4180 quote escaping.
 */
function csvCell(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\r\n]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function buildStoryboardCsv(
  brief: Brief,
  version: StoryboardVersion,
  claims: Claim[],
): string {
  const claimMap = new Map(claims.map((c) => [c.claim_id, c]));
  const headers = [
    'brief_id',
    'product_id',
    'data_kind',
    'version',
    'review_status',
    'reviewer_name',
    'variant',
    'shot_id',
    'start_sec',
    'end_sec',
    'visual',
    'voice',
    'subtitle',
    'claim_ids',
    'claim_sources',
    'cta',
  ];

  const allShots = [...version.shots_a, ...version.shots_b];
  const rows = allShots.map((shot) => {
    const sources = shot.claim_ids
      .map((id) => {
        const c = claimMap.get(id);
        return c ? `${c.claim_id}(${c.source_id}/${c.locator}/${c.source_version})` : id;
      })
      .join(' ; ');

    return [
      brief.brief_id,
      brief.product_id,
      brief.data_kind,
      `v${version.version}`,
      version.review_status,
      version.reviewer_name ?? '未審核',
      shot.variant,
      shot.shot_id,
      shot.start_sec,
      shot.end_sec,
      shot.visual,
      shot.voice,
      shot.subtitle,
      shot.claim_ids.join('|'),
      sources,
      shot.cta ?? '',
    ]
      .map(csvCell)
      .join(',');
  });

  // Prefix UTF-8 BOM for clean Chinese display in Excel / Google Sheets
  return `\uFEFF${headers.map(csvCell).join(',')}\n${rows.join('\n')}`;
}

export function buildStoryboardMarkdown(
  brief: Brief,
  version: StoryboardVersion,
  claims: Claim[],
  validation: FullValidationResult,
): string {
  const claimMap = new Map(claims.map((c) => [c.claim_id, c]));
  const usedClaimIds = Array.from(
    new Set([
      ...validation.variantA.citedApprovedClaims,
      ...validation.variantB.citedApprovedClaims,
    ]),
  );

  const renderShotsTable = (label: string, angle: string, shots: typeof version.shots_a) => {
    const lines = [
      `## ${label}（切入角度：${angle}）`,
      '',
      '| 鏡號 | 秒數區間 | 畫面描述 (Visual) | 口白 (Voice) | 字幕 (Subtitle) | 核准賣點 | CTA |',
      '| --- | --- | --- | --- | --- | --- | --- |',
      ...shots.map(
        (s) =>
          `| ${s.shot_id} | ${s.start_sec}s–${s.end_sec}s | ${s.visual.replace(/\|/g, '／')} | ${s.voice.replace(/\|/g, '／')} | ${s.subtitle.replace(/\|/g, '／')} | ${s.claim_ids.join(', ') || '—'} | ${s.cta ?? '—'} |`,
      ),
      '',
    ];
    return lines.join('\n');
  };

  return [
    `# 寶隆短影音待拍攝分鏡包與審核表（${brief.brief_id} · v${version.version}）`,
    '',
    '> **重要聲明**：本文件僅為待拍攝腳本與人工審核表，**不代表已生成影片、不代表已完成平台發布**。酒類、健康功效、價格優惠及素材著作權須由企業人工最終確認。',
    '',
    '## 一、Brief 與單一變數控制設計',
    `- **資料性質 (data_kind)**：\`${brief.data_kind}\`（${brief.data_kind === 'synthetic' ? '合成示範，未確認前僅供測試' : '企業核准專案'}）`,
    `- **商品編號／名稱**：${brief.product_id} ${brief.product_name}`,
    `- **目標客群**：${brief.audience}`,
    `- **使用情境**：${brief.scenario}`,
    `- **目標總秒數**：${brief.duration_sec} 秒（實測 A=${validation.variantA.totalDuration}s / B=${validation.variantB.totalDuration}s）`,
    `- **固定 CTA**：${brief.cta}`,
    `- **A/B 唯一測試變數**：${version.ab_variable}`,
    `- **素材授權備註**：${brief.material_license_note}`,
    '',
    '## 二、逐條引用核准賣點與來源追溯',
    ...usedClaimIds.map((cid) => {
      const c = claimMap.get(cid);
      if (!c) return `- ${cid}`;
      return `- **${c.claim_id}**：${c.text}（來源：${c.source_id} · ${c.locator} · 版本 ${c.source_version} · 核准者：${c.approver} · data_kind=${c.data_kind}）`;
    }),
    '',
    renderShotsTable('A 組分鏡表', version.variant_a_angle, version.shots_a),
    renderShotsTable('B 組分鏡表', version.variant_b_angle, version.shots_b),
    '## 三、人工審稿簽核紀錄',
    `- **程式驗證結果**：鏡頭連續（A:${validation.variantA.isContinuous ? '通過' : '失敗'} / B:${validation.variantB.isContinuous ? '通過' : '失敗'}）、秒數 15–30s（${validation.canExport ? '通過' : '阻擋'}）`,
    `- **審稿狀態**：${version.review_status === 'approved' ? '已核准待拍攝' : version.review_status === 'rejected' ? '退回修改' : '草稿待審'}`,
    `- **審核人**：${version.reviewer_name ?? '尚未簽核'}`,
    `- **審核時間**：${version.reviewed_at ?? '—'}`,
    `- **審核意見**：${version.review_notes || '無'}`,
    '',
  ].join('\n');
}

export function buildMetricsCsv(metrics: Metric[]): string {
  const headers = [
    'campaign_id',
    'brief_id',
    'variant',
    'period',
    'attribution_window',
    'data_kind',
    'impressions',
    'consults',
    'handoffs',
    'store_visits',
    'consult_rate',
    'handoff_rate',
    'visit_per_impression',
    'visit_per_handoff',
    'notes',
  ];

  const rows = metrics.map((m) => {
    const r = computeMetricRates(m);
    return [
      m.campaign_id,
      m.brief_id,
      m.variant,
      m.period,
      m.attribution_window,
      m.data_kind,
      m.impressions,
      m.consults,
      m.handoffs,
      m.store_visits,
      formatPercent(r.consultRate),
      formatPercent(r.handoffRate),
      formatPercent(r.visitPerImpressionRate),
      formatPercent(r.visitPerHandoffRate),
      m.notes,
    ]
      .map(csvCell)
      .join(',');
  });

  return `\uFEFF${headers.map(csvCell).join(',')}\n${rows.join('\n')}`;
}
