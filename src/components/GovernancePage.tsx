import React from 'react';
import { CheckCircle2, Clock, ShieldCheck } from 'lucide-react';
import type { AuditEntry, GovernanceChecklist, UserRole } from '../types.ts';

interface GovernancePageProps {
  governance: GovernanceChecklist;
  onUpdateGovernance: (patch: Partial<GovernanceChecklist>) => void;
  role: UserRole;
  enterpriseConfirmed: boolean;
  auditLog: AuditEntry[];
  briefCount: number;
  approvedStoryboardCount: number;
}

const CONFIRMATION_ITEMS: {
  key: keyof Pick<
    GovernanceChecklist,
    | 'direction_confirmed'
    | 'audience_tone_confirmed'
    | 'products_forbidden_confirmed'
    | 'materials_license_confirmed'
    | 'cta_metrics_confirmed'
    | 'reviewer_confirmed'
  >;
  title: string;
  question: string;
}[] = [
  {
    key: 'direction_confirmed',
    title: '1. 工具方向與三頁流程確認',
    question: '是否選用「Brief → A/B 分鏡與審稿 → 測試計畫與成效紀錄」三頁低程式碼工具方向？',
  },
  {
    key: 'audience_tone_confirmed',
    title: '2. 目標客群與品牌語氣確認',
    question: '請確認首批 MVP 的目標客群（例如兩組受眾）與寶隆品牌口吻／禁用風格。',
  },
  {
    key: 'products_forbidden_confirmed',
    title: '3. 核准產品清單與禁用宣稱確認',
    question: '請確認核准商品規格來源；酒類、健康功效、價格優惠與絕對化詞彙皆須由企業明訂禁用邊界。',
  },
  {
    key: 'materials_license_confirmed',
    title: '4. 可用素材與著作權授權確認',
    question: '請確認可引用之型錄、實拍畫面與配樂授權範圍，素材著作權由企業確認且不自動上架。',
  },
  {
    key: 'cta_metrics_confirmed',
    title: '5. CTA 與測試指標／窗口定義確認',
    question: '請確認固定 CTA 文案、事件分母定義（曝光／諮詢／LINE 導流／到店）與歸因窗口。',
  },
  {
    key: 'reviewer_confirmed',
    title: '6. 發布審核人指定確認',
    question: '請指定負責最終簽核待拍攝稿與核准賣點之「發布審核人」姓名與角色權限。',
  },
];

export const GovernancePage: React.FC<GovernancePageProps> = ({
  governance,
  onUpdateGovernance,
  role,
  enterpriseConfirmed,
  auditLog,
  briefCount,
  approvedStoryboardCount,
}) => {
  const confirmedCount = CONFIRMATION_ITEMS.filter((item) => governance[item.key]).length;

  return (
    <div className="space-y-8">
      <section className="border-b border-slate-200 pb-5">
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <span>企業治理與階段控管</span>
          <span aria-hidden="true">·</span>
          <span>確認進度 {confirmedCount} / 6</span>
          <span aria-hidden="true">·</span>
          <span>
            目前模式：{enterpriseConfirmed ? '已確認（可切換正式專案）' : '合成示範模式（未確認前僅產合成示範）'}
          </span>
        </div>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
          階段 1 企業確認清單、三階段進度與稽核紀錄
        </h1>
      </section>

      {/* 3-Phase Roadmap */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-mono font-semibold text-slate-900">階段 1</span>
            <span className={enterpriseConfirmed ? 'text-emerald-700 font-medium' : 'text-amber-700 font-medium'}>
              {enterpriseConfirmed ? '已完成確認' : `待確認 (${confirmedCount}/6)`}
            </span>
          </div>
          <h2 className="mt-2 text-sm font-semibold text-slate-900">
            確認內容限制與治理邊界
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            先問並等待企業確認方向、客群語氣、核准產品／禁用宣稱、素材授權、CTA 指標與審核人；未確認前僅產合成示範。
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-mono font-semibold text-slate-900">階段 2</span>
            <span className="font-mono text-slate-700">
              {briefCount} 組客群 · 共 {briefCount * 2} 支 A/B 腳本
            </span>
          </div>
          <h2 className="mt-2 text-sm font-semibold text-slate-900">
            MVP 同商品兩客群各 A/B 共四組
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            已預載同商品（P-B）兩組客群（B01 小宅居住者、B02 租屋首購族）各 A/B 共四支分鏡，搭配審稿與追蹤表。
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-mono font-semibold text-slate-900">階段 3</span>
            <span className="font-mono text-slate-700">
              已核准分鏡：{approvedStoryboardCount} 組
            </span>
          </div>
          <h2 className="mt-2 text-sm font-semibold text-slate-900">
            人工發布核准內容後分析實測數據
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            由企業人工拍攝與發布核准腳本，再手動填入真實曝光與轉換數據進行分析；系統絕不自動上架或偽造實測成效。
          </p>
        </div>
      </section>

      {/* 6 Enterprise Confirmation Gates */}
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              先問並等待確認項目（僅「發布審核人」可勾選放行）
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              6 項全數由發布審核人確認後，系統才會解鎖標記 <span className="font-mono">data_kind=actual</span> 的正式資料選項。
            </p>
          </div>
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
            <ShieldCheck className="h-4 w-4 text-slate-600" />
            <span>目前角色：{role === 'reviewer' ? '發布審核人' : '行銷編輯（唯讀）'}</span>
          </div>
        </div>

        <div className="divide-y divide-slate-100">
          {CONFIRMATION_ITEMS.map((item) => {
            const checked = governance[item.key];
            return (
              <label
                key={item.key}
                className="flex cursor-pointer items-start justify-between gap-4 py-3.5"
              >
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={role !== 'reviewer'}
                    onChange={(e) =>
                      onUpdateGovernance({ [item.key]: e.target.checked })
                    }
                    className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-700 disabled:opacity-50"
                  />
                  <div>
                    <div className="text-sm font-medium text-slate-900">
                      {item.title}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-600">{item.question}</div>
                  </div>
                </div>
                <span
                  className={`whitespace-nowrap text-xs font-medium ${
                    checked ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  {checked ? '已確認' : '待確認'}
                </span>
              </label>
            );
          })}
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 border-t border-slate-100 pt-5 md:grid-cols-2">
          <label className="space-y-1">
            <span className="block text-xs font-medium text-slate-700">
              指定發布審核人姓名
            </span>
            <input
              type="text"
              disabled={role !== 'reviewer'}
              value={governance.reviewer_name}
              onChange={(e) => onUpdateGovernance({ reviewer_name: e.target.value })}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs text-slate-900 disabled:bg-slate-50"
            />
          </label>
          <label className="space-y-1">
            <span className="block text-xs font-medium text-slate-700">
              行銷編輯姓名
            </span>
            <input
              type="text"
              value={governance.editor_name}
              onChange={(e) => onUpdateGovernance({ editor_name: e.target.value })}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs text-slate-900"
            />
          </label>
        </div>
      </section>

      {/* Immutable Audit Trail */}
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              不可竄改修改與審核紀錄（Audit Trail）
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              完整追溯每次賣點核准、分鏡修訂、程式驗證阻擋與審核簽核紀錄。
            </p>
          </div>
          <span className="font-mono text-xs text-slate-500">
            共 {auditLog.length} 筆
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <th className="px-3 py-2 font-mono">時間</th>
                <th className="px-3 py-2">角色／執行者</th>
                <th className="px-3 py-2">動作</th>
                <th className="px-3 py-2 font-mono">標的</th>
                <th className="px-3 py-2">詳細紀錄</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {auditLog.map((entry) => (
                <tr key={entry.id} className="hover:bg-slate-50/70">
                  <td className="whitespace-nowrap px-3 py-2.5 font-mono tabular-nums text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3 text-slate-400" />
                      {entry.timestamp}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-slate-800">
                    {entry.role === 'reviewer' ? '發布審核人' : '行銷編輯'} · {entry.actor}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 font-medium text-slate-900">
                    <span className="inline-flex items-center gap-1">
                      <CheckCircle2 className="h-3 w-3 text-slate-400" />
                      {entry.action}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 font-mono text-slate-700">
                    {entry.target}
                  </td>
                  <td className="px-3 py-2.5 text-slate-600">{entry.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
