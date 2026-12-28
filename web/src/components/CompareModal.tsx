import { Trash2, X } from "lucide-react";
import type { CardRecord } from "../types";
import { NetworkBadge, formatTwd } from "./Badges";

interface CompareModalProps {
  cards: CardRecord[];
  onClose: () => void;
  onRemove: (id: string) => void;
}

export function CompareModal({ cards, onClose, onRemove }: CompareModalProps) {
  if (cards.length === 0) return null;

  const minFee = Math.min(...cards.filter((c) => c.annual_fee.waivable).map((c) => c.annual_fee.primary_twd));
  const maxDomCb = Math.max(...cards.map((c) => (c.cashback.has_cashback ? c.cashback.domestic_rate_pct ?? -1 : -1)));
  const maxOvsCb = Math.max(...cards.map((c) => (c.cashback.has_cashback ? c.cashback.overseas_rate_pct ?? -1 : -1)));
  const maxTrips = Math.max(...cards.map((c) => c.airport_transfer.free_trips_per_year_max ?? 0));
  const maxLounges = Math.max(...cards.map((c) => c.airport_lounge.free_visits_per_year_max ?? 0));

  const cellHighlight = (isBest: boolean) =>
    isBest
      ? "bg-emerald-50/90 font-semibold text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-200"
      : "";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 flex max-h-[88vh] w-full max-w-6xl flex-col rounded-2xl bg-white shadow-2xl dark:bg-obsidian-900">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              頂級卡並排比較矩陣（{cards.length} / 4 張）
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">綠色底色自動標記該項目最優值</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-auto p-6">
          <table className="w-full min-w-[700px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-700">
                <th className="w-32 py-3 pr-3 font-semibold text-slate-500">比較項目</th>
                {cards.map((c) => (
                  <th key={c.id} className="min-w-[180px] px-3 py-3 align-top">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-[11px] font-normal text-slate-500">{c.bank_name}</div>
                        <div className="mt-0.5 text-sm font-bold text-slate-900 dark:text-white">
                          {c.card_name}
                        </div>
                        <div className="mt-1">
                          <NetworkBadge network={c.network} tier={c.tier} />
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemove(c.id)}
                        className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15"
                        title="移除比較"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              <tr>
                <td className="py-3 pr-3 font-semibold text-slate-600 dark:text-slate-300">表定正卡年費</td>
                {cards.map((c) => (
                  <td
                    key={c.id}
                    className={`px-3 py-3 ${cellHighlight(c.annual_fee.waivable && c.annual_fee.primary_twd === minFee)}`}
                  >
                    {c.annual_fee.waivable && (
                      <>
                        {formatTwd(c.annual_fee.primary_twd)}
                        <div className="mt-0.5 text-[11px] opacity-75">
                          附卡 {formatTwd(c.annual_fee.supplementary_twd)}
                        </div>
                      </>
                    )}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 pr-3 font-semibold text-slate-600 dark:text-slate-300">減免／免年費標準</td>
                {cards.map((c) => (
                  <td key={c.id} className="px-3 py-3">
                    {c.annual_fee.waivable && (
                      <>
                        <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                          可減免
                        </span>
                        {c.annual_fee.waiver_rules && (
                          <p className="mt-1 leading-relaxed text-slate-600 dark:text-slate-300">
                            {c.annual_fee.waiver_rules}
                          </p>
                        )}
                      </>
                    )}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 pr-3 font-semibold text-slate-600 dark:text-slate-300">國內現金回饋</td>
                {cards.map((c) => {
                  const val = c.cashback.has_cashback ? c.cashback.domestic_rate_pct : null;
                  return (
                    <td
                      key={c.id}
                      className={`px-3 py-3 ${cellHighlight(val !== null && maxDomCb > 0 && val === maxDomCb)}`}
                    >
                      {val !== null ? `${val}%` : "—"}
                    </td>
                  );
                })}
              </tr>
              <tr>
                <td className="py-3 pr-3 font-semibold text-slate-600 dark:text-slate-300">國外現金回饋</td>
                {cards.map((c) => {
                  const val = c.cashback.has_cashback ? c.cashback.overseas_rate_pct : null;
                  return (
                    <td
                      key={c.id}
                      className={`px-3 py-3 ${cellHighlight(val !== null && maxOvsCb > 0 && val === maxOvsCb)}`}
                    >
                      {val !== null ? `${val}%` : "—"}
                    </td>
                  );
                })}
              </tr>
              <tr>
                <td className="py-3 pr-3 font-semibold text-slate-600 dark:text-slate-300">免費機場接送</td>
                {cards.map((c) => {
                  const val = c.airport_transfer.free_trips_per_year_max ?? 0;
                  return (
                    <td
                      key={c.id}
                      className={`px-3 py-3 leading-relaxed ${cellHighlight(maxTrips > 0 && val === maxTrips)}`}
                    >
                      <div className="font-semibold">{c.airport_transfer.free_trips_display}</div>
                      <div className="mt-1 text-[11px] opacity-80">
                        {c.airport_transfer.eligibility_rules}
                      </div>
                    </td>
                  );
                })}
              </tr>
              <tr>
                <td className="py-3 pr-3 font-semibold text-slate-600 dark:text-slate-300">接送收費標準</td>
                {cards.map((c) => (
                  <td key={c.id} className="px-3 py-3 leading-relaxed text-amber-800 dark:text-amber-300">
                    {c.airport_transfer.paid_fee_summary}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 pr-3 font-semibold text-slate-600 dark:text-slate-300">免費機場貴賓室</td>
                {cards.map((c) => {
                  const val = c.airport_lounge.free_visits_per_year_max ?? 0;
                  return (
                    <td
                      key={c.id}
                      className={`px-3 py-3 leading-relaxed ${cellHighlight(maxLounges > 0 && val === maxLounges)}`}
                    >
                      <div className="font-semibold">{c.airport_lounge.free_visits_display}</div>
                      <div className="mt-1 text-[11px] opacity-80">
                        體系：{c.airport_lounge.lounge_systems.join("、") || "—"}
                      </div>
                    </td>
                  );
                })}
              </tr>
              <tr>
                <td className="py-3 pr-3 font-semibold text-slate-600 dark:text-slate-300">貴賓室收費標準</td>
                {cards.map((c) => (
                  <td key={c.id} className="px-3 py-3 leading-relaxed text-amber-800 dark:text-amber-300">
                    {c.airport_lounge.paid_fee_summary}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
