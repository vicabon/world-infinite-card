import { useMemo, useState } from "react";
import { ArrowRight, Building2, ExternalLink } from "lucide-react";
import type { BankRecord, CardRecord } from "../types";

interface BanksTabProps {
  banks: BankRecord[];
  cards: CardRecord[];
  onSelectBank: (bankId: string) => void;
}

export function BanksTab({ banks, cards, onSelectBank }: BanksTabProps) {
  const [tierFilter, setTierFilter] = useState<"ALL" | "A" | "B" | "C">("ALL");

  const cardCountByBank = useMemo(() => {
    const map: Record<string, number> = {};
    for (const c of cards) {
      map[c.bank_id] = (map[c.bank_id] || 0) + 1;
    }
    return map;
  }, [cards]);

  const bankNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const b of banks) map[b.id] = b.short_name;
    return map;
  }, [banks]);

  const filtered = banks.filter((b) => tierFilter === "ALL" || b.tier === tierFilter);

  const countA = banks.filter((b) => b.tier === "A" && b.is_listed_37_bank).length;
  const countB = banks.filter((b) => b.tier === "B").length;
  const countC = banks.filter((b) => b.tier === "C").length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 metal-card-shadow dark:border-slate-800 dark:bg-obsidian-900">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-white">
            <Building2 className="h-5 w-5 text-gold-500" />
            台灣 37 家銀行全覆蓋監控地圖（＋1 獨立法人）
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            依官網發行現況分級監控以極大化省 Token：Tier A 半月更新、Tier B 每季 0 Token 探勘新卡、Tier C 歸檔或半年檢查。
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5 text-xs">
          {[
            { key: "ALL", label: "全部 38 家" },
            { key: "A", label: `Tier A 主力發卡 (${countA}+1)` },
            { key: "B", label: `Tier B 無頂級卡 (${countB})` },
            { key: "C", label: `Tier C 併購／無信用卡 (${countC})` },
          ].map((btn) => (
            <button
              key={btn.key}
              type="button"
              onClick={() => setTierFilter(btn.key as "ALL" | "A" | "B" | "C")}
              className={`rounded-full px-3 py-1.5 font-semibold transition ${
                tierFilter === btn.key
                  ? "bg-slate-900 text-white dark:bg-gold-500 dark:text-obsidian-950"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-obsidian-850 dark:text-slate-300"
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((b) => {
          const cnt = cardCountByBank[b.id] || 0;
          return (
            <div
              key={b.id}
              className="flex flex-col rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-slate-300 metal-card-shadow dark:border-slate-800 dark:bg-obsidian-900"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 text-[11px] text-slate-500">
                    <span>#{b.is_listed_37_bank ? b.order : "附錄"}</span>
                    <span>代碼 {b.bank_code}</span>
                    <span>{b.group}</span>
                  </div>
                  <h3 className="mt-0.5 text-sm font-bold text-slate-900 dark:text-white">
                    {b.name}
                  </h3>
                </div>
                <span
                  className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-bold ${
                    b.tier === "A"
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                      : b.tier === "B"
                        ? "bg-sky-500/15 text-sky-700 dark:text-sky-300"
                        : "bg-slate-500/15 text-slate-600 dark:text-slate-300"
                  }`}
                >
                  Tier {b.tier}
                </span>
              </div>

              <p className="mt-2 flex-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {b.notes}
              </p>

              {b.false_positive_notes && (
                <p className="mt-2 rounded-lg bg-amber-50 p-2 text-[11px] text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">
                  ⚠️ 偽陽性釐清：{b.false_positive_notes}
                </p>
              )}

              <div className="mt-2 text-[11px] text-slate-400">網站架構：{b.site_tech}</div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs dark:border-slate-800">
                <div className="flex items-center gap-2">
                  {cnt > 0 ? (
                    <button
                      type="button"
                      onClick={() => onSelectBank(b.id)}
                      className="inline-flex items-center gap-1 font-semibold text-amber-700 hover:underline dark:text-gold-300"
                    >
                      查看 {cnt} 張卡 <ArrowRight className="h-3 w-3" />
                    </button>
                  ) : (
                    <span className="text-slate-400">無世界／無限卡</span>
                  )}
                  {b.merged_into_bank_id && (
                    <button
                      type="button"
                      onClick={() => onSelectBank(b.merged_into_bank_id!)}
                      className="rounded bg-blue-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700 hover:bg-blue-500/20 dark:text-blue-300"
                    >
                      存續：{bankNameMap[b.merged_into_bank_id] || b.merged_into_bank_id}
                    </button>
                  )}
                </div>
                <a
                  href={b.credit_card_url || b.official_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                >
                  官網 <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
