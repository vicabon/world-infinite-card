import { useMemo, useState } from "react";
import { Calculator } from "lucide-react";
import type { CardRecord } from "../types";
import { evaluateCardValue, type CalcInput } from "../utils/calculator";
import { NetworkBadge } from "./Badges";

interface CalculatorTabProps {
  cards: CardRecord[];
  onOpenDetail: (card: CardRecord) => void;
}

export function CalculatorTab({ cards, onOpenDetail }: CalculatorTabProps) {
  const [input, setInput] = useState<CalcInput>({
    domesticSpendTwd: 200000,
    overseasSpendTwd: 150000,
    tripsPerYear: 2,
    ticketAmountTwd: 25000,
    transferUnitValueTwd: 900,
    loungeUnitValueTwd: 850,
    isFirstYear: false,
  });

  const ranked = useMemo(() => {
    return cards
      .filter((c) => c.status === "active")
      .map((c) => evaluateCardValue(c, input))
      .sort((a, b) => b.netValueTwd - a.netValueTwd)
      .slice(0, 20);
  }, [cards, input]);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 metal-card-shadow dark:border-slate-800 dark:bg-obsidian-900">
        <div className="flex items-center gap-2">
          <Calculator className="h-5 w-5 text-gold-500" />
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            個人消費與出國回本試算器（純本地運算・0 API）
          </h2>
        </div>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          輸入預估年度消費與出國趟數，即時按「現金回饋 ＋ 免費機場接送估值 ＋ 免費貴賓室估值 － 實付年費」排序 Top 20 現正發行卡別。
          *哩程／紅利卡因估值因人而異，不計入現金回饋項。*
        </p>

        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block text-xs">
            <span className="font-semibold text-slate-600 dark:text-slate-300">年國內一般消費 (NT$)</span>
            <input
              type="number"
              min={0}
              step={10000}
              value={input.domesticSpendTwd}
              onChange={(e) => setInput({ ...input, domesticSpendTwd: Number(e.target.value) || 0 })}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold dark:border-slate-700 dark:bg-obsidian-950"
            />
          </label>
          <label className="block text-xs">
            <span className="font-semibold text-slate-600 dark:text-slate-300">年海外消費 (NT$)</span>
            <input
              type="number"
              min={0}
              step={10000}
              value={input.overseasSpendTwd}
              onChange={(e) => setInput({ ...input, overseasSpendTwd: Number(e.target.value) || 0 })}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold dark:border-slate-700 dark:bg-obsidian-950"
            />
          </label>
          <label className="block text-xs">
            <span className="font-semibold text-slate-600 dark:text-slate-300">每年出國來回趟數</span>
            <input
              type="number"
              min={0}
              max={20}
              value={input.tripsPerYear}
              onChange={(e) => setInput({ ...input, tripsPerYear: Math.max(0, Number(e.target.value) || 0) })}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold dark:border-slate-700 dark:bg-obsidian-950"
            />
          </label>
          <label className="block text-xs">
            <span className="font-semibold text-slate-600 dark:text-slate-300">計算年度</span>
            <select
              value={input.isFirstYear ? "first" : "subsequent"}
              onChange={(e) => setInput({ ...input, isFirstYear: e.target.value === "first" })}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold dark:border-slate-700 dark:bg-obsidian-950"
            >
              <option value="subsequent">次年（長期持有）</option>
              <option value="first">首年（含首年免年費）</option>
            </select>
          </label>
        </div>

        <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-500 dark:text-slate-400">
          <label className="flex items-center gap-1.5">
            單趟機接估值 NT$
            <input
              type="number"
              min={0}
              step={50}
              value={input.transferUnitValueTwd}
              onChange={(e) => setInput({ ...input, transferUnitValueTwd: Number(e.target.value) || 0 })}
              className="w-20 rounded-lg border border-slate-300 bg-white px-2 py-1 text-slate-900 dark:border-slate-700 dark:bg-obsidian-950 dark:text-white"
            />
          </label>
          <label className="flex items-center gap-1.5">
            單次貴賓室估值 NT$
            <input
              type="number"
              min={0}
              step={50}
              value={input.loungeUnitValueTwd}
              onChange={(e) => setInput({ ...input, loungeUnitValueTwd: Number(e.target.value) || 0 })}
              className="w-20 rounded-lg border border-slate-300 bg-white px-2 py-1 text-slate-900 dark:border-slate-700 dark:bg-obsidian-950 dark:text-white"
            />
          </label>
        </div>
      </div>

      {/* Ranking Table */}
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white metal-card-shadow dark:border-slate-800 dark:bg-obsidian-900">
        <table className="w-full min-w-[820px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-obsidian-850 dark:text-slate-400">
              <th className="px-4 py-3 font-semibold">#</th>
              <th className="px-4 py-3 font-semibold">銀行／卡片</th>
              <th className="px-4 py-3 font-semibold">實付年費</th>
              <th className="px-4 py-3 font-semibold">預估現金回饋</th>
              <th className="px-4 py-3 font-semibold">機接估值</th>
              <th className="px-4 py-3 font-semibold">貴賓室估值</th>
              <th className="px-4 py-3 text-right font-semibold">預估淨實質效益</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {ranked.map((r, idx) => (
              <tr
                key={r.card.id}
                onClick={() => onOpenDetail(r.card)}
                className="cursor-pointer transition hover:bg-slate-50 dark:hover:bg-obsidian-850/70"
              >
                <td className="px-4 py-3 font-bold text-slate-400">{idx + 1}</td>
                <td className="px-4 py-3">
                  <div className="font-bold text-slate-900 dark:text-white">
                    {r.card.bank_name} — {r.card.card_name}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    <NetworkBadge network={r.card.network} tier={r.card.tier} />
                    <span className="text-[11px] text-slate-500">{r.note}</span>
                  </div>
                </td>
                <td className="px-4 py-3 font-medium">
                  {r.feeWaived ? (
                    <span className="text-emerald-600 dark:text-emerald-400">NT$0</span>
                  ) : (
                    <span className="text-rose-600 dark:text-rose-400">
                      -NT${r.effectiveFeeTwd.toLocaleString()}
                    </span>
                  )}
                </td>
                <td className="px-4 py-3 font-medium text-emerald-700 dark:text-emerald-300">
                  {r.card.cashback.has_cashback
                    ? `+NT$${r.cashbackTwd.toLocaleString()}`
                    : "—"}
                </td>
                <td className="px-4 py-3">
                  +NT${r.transferValueTwd.toLocaleString()}
                  <div className="text-[10px] text-slate-400">{r.estimatedFreeTransfers} 次</div>
                </td>
                <td className="px-4 py-3">
                  +NT${r.loungeValueTwd.toLocaleString()}
                  <div className="text-[10px] text-slate-400">{r.estimatedFreeLounges} 次</div>
                </td>
                <td
                  className={`px-4 py-3 text-right text-sm font-extrabold ${
                    r.netValueTwd >= 0
                      ? "text-emerald-700 dark:text-emerald-300"
                      : "text-rose-600 dark:text-rose-400"
                  }`}
                >
                  {r.netValueTwd >= 0 ? "+" : ""}NT${r.netValueTwd.toLocaleString()}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
