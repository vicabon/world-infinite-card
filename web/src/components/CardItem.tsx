import { Armchair, Car, Check, Coins, CreditCard, ExternalLink, Scale, Sparkles } from "lucide-react";
import type { CardRecord } from "../types";
import { InclusionBadge, NetworkBadge, StatusBadge, formatTwd } from "./Badges";

interface CardItemProps {
  card: CardRecord;
  isSelected: boolean;
  canSelectMore: boolean;
  showAltRewards: boolean;
  onToggleCompare: (cardId: string) => void;
  onOpenDetail: (card: CardRecord) => void;
}

export function CardItem({
  card,
  isSelected,
  canSelectMore,
  showAltRewards,
  onToggleCompare,
  onOpenDetail,
}: CardItemProps) {
  const fee = card.annual_fee;
  const cb = card.cashback;
  const xfer = card.airport_transfer;
  const lg = card.airport_lounge;

  return (
    <article
      className={`group flex flex-col rounded-2xl border bg-white p-5 transition-all duration-200 metal-card-shadow dark:bg-obsidian-900 ${
        isSelected
          ? "border-gold-500 ring-2 ring-gold-500/30 dark:border-gold-400"
          : "border-slate-200/90 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700"
      }`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-medium text-slate-700 dark:text-slate-300">{card.bank_name}</span>
            {card.invitation_only && (
              <span className="rounded bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-gold-300">
                邀請制
              </span>
            )}
          </div>
          <h3
            onClick={() => onOpenDetail(card)}
            className="mt-1 cursor-pointer text-base font-bold leading-snug text-slate-900 group-hover:text-amber-700 dark:text-white dark:group-hover:text-gold-300"
          >
            {card.card_name}
          </h3>
        </div>
        <button
          type="button"
          onClick={() => onToggleCompare(card.id)}
          disabled={!isSelected && !canSelectMore}
          title={isSelected ? "取消比較" : canSelectMore ? "加入比較（最多 4 張）" : "最多比較 4 張"}
          className={`flex shrink-0 items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition ${
            isSelected
              ? "border-gold-500 bg-gold-500/15 text-amber-800 dark:text-gold-300"
              : "border-slate-200 text-slate-500 hover:border-slate-400 hover:text-slate-800 disabled:opacity-40 dark:border-slate-700 dark:text-slate-400 dark:hover:border-slate-500 dark:hover:text-slate-200"
          }`}
        >
          {isSelected ? <Check className="h-3.5 w-3.5" /> : <Scale className="h-3.5 w-3.5" />}
          {isSelected ? "已選" : "比較"}
        </button>
      </div>

      {/* Tags */}
      <div className="mt-2.5 flex flex-wrap gap-1.5">
        <NetworkBadge network={card.network} tier={card.tier} />
        <StatusBadge status={card.status} />
        <InclusionBadge tag={card.inclusion_tag} />
      </div>

      {/* Sections */}
      <div className="mt-4 flex-1 space-y-3 text-sm">
        {/* 1. Annual Fee (Strictly hide waiver_rules when waivable === false) */}
        <div className="rounded-xl bg-slate-50 p-3 dark:bg-obsidian-850">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
              <CreditCard className="h-3.5 w-3.5" /> 年費標準
            </span>
            {fee.waivable ? (
              <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                {fee.first_year_free ? "首年免・可減免" : "可減免"}
              </span>
            ) : (
              <span className="rounded-full bg-rose-500/10 px-2 py-0.5 text-[11px] font-semibold text-rose-700 dark:text-rose-300">
                不可減免
              </span>
            )}
          </div>
          <div className="mt-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
            <span className="font-bold text-slate-900 dark:text-white">
              正卡 {formatTwd(fee.primary_twd)}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              附卡 {formatTwd(fee.supplementary_twd)}
            </span>
          </div>
          {fee.waivable && fee.waiver_rules && (
            <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {fee.waiver_rules}
            </p>
          )}
        </div>

        {/* 2. Cashback (Strictly hidden when has_cashback === false) */}
        {cb.has_cashback && (
          <div className="rounded-xl bg-emerald-50/60 p-3 dark:bg-emerald-950/25">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              <Coins className="h-3.5 w-3.5" /> 現金回饋
            </span>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              {cb.domestic_rate_pct !== null && (
                <div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">國內消費</div>
                  <div className="text-lg font-extrabold text-emerald-700 dark:text-emerald-300">
                    {cb.domestic_rate_pct}%
                  </div>
                </div>
              )}
              {cb.overseas_rate_pct !== null && (
                <div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">國外／海外</div>
                  <div className="text-lg font-extrabold text-emerald-700 dark:text-emerald-300">
                    {cb.overseas_rate_pct}%
                  </div>
                </div>
              )}
            </div>
            {(cb.domestic_summary || cb.overseas_summary) && (
              <p className="mt-1 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                {[cb.domestic_summary, cb.overseas_summary].filter(Boolean).join("｜")}
              </p>
            )}
          </div>
        )}

        {/* Optional non-cashback reward reference when toggle is explicitly enabled */}
        {!cb.has_cashback && showAltRewards && cb.alt_reward_summary && (
          <div className="rounded-xl border border-dashed border-slate-300/80 bg-slate-50/60 p-2.5 text-xs text-slate-600 dark:border-slate-700 dark:bg-obsidian-850/60 dark:text-slate-400">
            <span className="mr-1.5 inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-300">
              <Sparkles className="h-3 w-3" /> {cb.alt_reward_type || "非現金回饋"}：
            </span>
            {cb.alt_reward_summary}
          </div>
        )}

        {/* 3. Airport Transfer */}
        <div className="rounded-xl border border-slate-100 p-3 dark:border-slate-800/80">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-sky-700 dark:text-sky-300">
              <Car className="h-3.5 w-3.5" /> 免費機場接送
            </span>
            <span
              className={`text-[11px] font-bold ${
                xfer.has_free_offer
                  ? "text-sky-700 dark:text-sky-300"
                  : "text-slate-400 dark:text-slate-500"
              }`}
            >
              {xfer.has_free_offer
                ? xfer.free_trips_per_year_max !== null && xfer.free_trips_per_year_max >= 999
                  ? "不限次數"
                  : xfer.free_trips_per_year_max
                    ? `最高 ${xfer.free_trips_per_year_max} 次`
                    : "有條件免費"
                : "無免費"}
            </span>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
            {xfer.free_trips_display}
          </p>
          <p className="mt-1 text-[11px] leading-relaxed text-amber-700 dark:text-amber-300/90">
            <span className="font-semibold">收費：</span>
            {xfer.paid_fee_summary}
          </p>
        </div>

        {/* 4. Airport Lounge */}
        <div className="rounded-xl border border-slate-100 p-3 dark:border-slate-800/80">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-purple-700 dark:text-purple-300">
              <Armchair className="h-3.5 w-3.5" /> 免費機場貴賓室
            </span>
            <span
              className={`text-[11px] font-bold ${
                lg.has_free_offer
                  ? "text-purple-700 dark:text-purple-300"
                  : "text-slate-400 dark:text-slate-500"
              }`}
            >
              {lg.has_free_offer
                ? lg.free_visits_per_year_max !== null && lg.free_visits_per_year_max >= 999
                  ? "不限次數"
                  : lg.free_visits_per_year_max
                    ? `最高 ${lg.free_visits_per_year_max} 次`
                    : "有條件免費"
                : "無免費"}
            </span>
          </div>
          {lg.lounge_systems.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1">
              {lg.lounge_systems.map((sys) => (
                <span
                  key={sys}
                  className="rounded bg-purple-500/10 px-1.5 py-0.5 text-[10px] font-medium text-purple-700 dark:text-purple-300"
                >
                  {sys}
                </span>
              ))}
            </div>
          )}
          <p className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
            {lg.free_visits_display}
          </p>
          <p className="mt-1 text-[11px] leading-relaxed text-amber-700 dark:text-amber-300/90">
            <span className="font-semibold">收費：</span>
            {lg.paid_fee_summary}
          </p>
        </div>
      </div>

      {/* Footer */}
      <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
        <button
          type="button"
          onClick={() => onOpenDetail(card)}
          className="text-xs font-semibold text-slate-700 hover:text-amber-700 dark:text-slate-300 dark:hover:text-gold-300"
        >
          查看完整條款與門檻 →
        </button>
        <a
          href={card.official_url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
        >
          官網 <ExternalLink className="h-3 w-3" />
        </a>
      </div>
    </article>
  );
}
