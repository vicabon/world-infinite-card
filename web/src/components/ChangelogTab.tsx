import { Activity, Clock, Cpu, ShieldCheck } from "lucide-react";
import type { ChangelogEvent, HealthData } from "../types";

interface ChangelogTabProps {
  changelog: ChangelogEvent[];
  health: HealthData;
}

const CATEGORY_LABELS: Record<string, string> = {
  merger: "銀行合併",
  benefit_change: "權益變更",
  discontinued: "停發／終止",
  new_card: "新卡上市",
  market_wide: "全市場異動",
};

export function ChangelogTab({ changelog, health }: ChangelogTabProps) {
  return (
    <div className="space-y-6">
      {/* Token & Sync KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 metal-card-shadow dark:border-slate-800 dark:bg-obsidian-900">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <Cpu className="h-4 w-4 text-emerald-500" /> 上次執行耗用 Token
          </div>
          <div className="mt-1 text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
            {health.tokens_used_last_run.toLocaleString()}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">零 Token 優先漏斗架構</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 metal-card-shadow dark:border-slate-800 dark:bg-obsidian-900">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <Activity className="h-4 w-4 text-sky-500" /> 本月累積 Token
          </div>
          <div className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white">
            {health.tokens_used_month.toLocaleString()}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">引擎：{health.llm_provider_used}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 metal-card-shadow dark:border-slate-800 dark:bg-obsidian-900">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <ShieldCheck className="h-4 w-4 text-gold-500" /> 納管規模
          </div>
          <div className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white">
            {health.total_cards} 張
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            {health.listed_banks_count} 家銀行 ＋ {health.independent_issuers_count} 獨立法人
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 metal-card-shadow dark:border-slate-800 dark:bg-obsidian-900">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <Clock className="h-4 w-4 text-purple-500" /> 最後同步時間
          </div>
          <div className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
            {health.last_sync_at}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">版本 {health.version}</div>
        </div>
      </div>

      {/* Timeline */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 metal-card-shadow dark:border-slate-800 dark:bg-obsidian-900">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          2025–2027 全市場權益異動與銀行合併時間軸
        </h2>
        <div className="mt-4 space-y-4 border-l-2 border-slate-200 pl-5 dark:border-slate-700">
          {changelog.map((ev) => (
            <div key={ev.id} className="relative">
              <span
                className={`absolute -left-[27px] top-1 h-3 w-3 rounded-full ring-4 ring-white dark:ring-obsidian-900 ${
                  ev.severity === "major"
                    ? "bg-amber-500"
                    : ev.severity === "medium"
                      ? "bg-sky-500"
                      : "bg-slate-400"
                }`}
              />
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-mono font-bold text-slate-700 dark:text-slate-200">
                  {ev.date}
                </span>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-obsidian-850 dark:text-slate-300">
                  {CATEGORY_LABELS[ev.category] || ev.category}
                </span>
              </div>
              <h3 className="mt-1 text-sm font-bold text-slate-900 dark:text-white">{ev.title}</h3>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {ev.summary}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Bank Sync Health Table */}
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white metal-card-shadow dark:border-slate-800 dark:bg-obsidian-900">
        <div className="border-b border-slate-200 px-5 py-3.5 text-sm font-bold text-slate-900 dark:border-slate-800 dark:text-white">
          各銀行資料健康狀態與 Token 消耗明細
        </div>
        <table className="w-full min-w-[680px] border-collapse text-left text-xs">
          <thead>
            <tr className="bg-slate-50 text-slate-500 dark:bg-obsidian-850 dark:text-slate-400">
              <th className="px-4 py-2.5">銀行</th>
              <th className="px-4 py-2.5">分級</th>
              <th className="px-4 py-2.5">卡數</th>
              <th className="px-4 py-2.5">狀態</th>
              <th className="px-4 py-2.5">Token</th>
              <th className="px-4 py-2.5">說明</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {health.banks.map((bh) => (
              <tr key={bh.bank_id}>
                <td className="px-4 py-2 font-semibold text-slate-800 dark:text-slate-200">
                  {bh.bank_name}
                </td>
                <td className="px-4 py-2">Tier {bh.tier}</td>
                <td className="px-4 py-2">{bh.card_count}</td>
                <td className="px-4 py-2">
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                      bh.status === "ok"
                        ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        : bh.status === "needs_pdf_or_table_verify"
                          ? "bg-amber-500/15 text-amber-800 dark:text-amber-300"
                          : bh.status === "blocked_manual_required"
                            ? "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                            : "bg-slate-500/15 text-slate-600 dark:text-slate-300"
                    }`}
                  >
                    {bh.status}
                  </span>
                </td>
                <td className="px-4 py-2 font-mono">{bh.tokens_used}</td>
                <td className="px-4 py-2 text-slate-500 dark:text-slate-400">{bh.message}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
