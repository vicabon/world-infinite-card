import { AlertCircle, Armchair, Car, Coins, CreditCard, ExternalLink, Info, ShieldCheck, X } from "lucide-react";
import type { AirportOffer, CardRecord, NetworkBaseline, SharedPolicy } from "../types";
import { InclusionBadge, NetworkBadge, StatusBadge, formatTwd } from "./Badges";

function AirportTermsSource({ offer }: { offer: AirportOffer }) {
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
      {offer.period && <span>收錄期間 {offer.period.from} 至 {offer.period.to}</span>}
      {offer.source_url && (
        <a href={offer.source_url} target="_blank" rel="noreferrer" className="font-semibold text-amber-700 dark:text-gold-300">
          官網條款 <ExternalLink className="inline h-3 w-3" />
        </a>
      )}
    </div>
  );
}

interface CardDetailDrawerProps {
  card: CardRecord | null;
  policies: Record<string, SharedPolicy>;
  baselines: Record<string, NetworkBaseline>;
  showAltRewards: boolean;
  onClose: () => void;
}

export function CardDetailDrawer({
  card,
  policies,
  baselines,
  showAltRewards,
  onClose,
}: CardDetailDrawerProps) {
  if (!card) return null;

  const fee = card.annual_fee;
  const cb = card.cashback;
  const xfer = card.airport_transfer;
  const lg = card.airport_lounge;
  const sharedPolicy = (xfer.policy_ref && policies[xfer.policy_ref]) || (lg.policy_ref && policies[lg.policy_ref]) || null;
  const baseline = xfer.network_fallback_ref ? baselines[xfer.network_fallback_ref] : null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-slate-950/50 backdrop-blur-sm" onClick={onClose} />
      <aside className="relative z-10 flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl dark:bg-obsidian-900">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-5 dark:border-slate-800">
          <div>
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {card.bank_name}
            </div>
            <h2 className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
              {card.card_name}
            </h2>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <NetworkBadge network={card.network} tier={card.tier} />
              <StatusBadge status={card.status} />
              <InclusionBadge tag={card.inclusion_tag} />
              {card.invitation_only && (
                <span className="inline-flex items-center rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:text-gold-300">
                  邀請制
                </span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-white"
            aria-label="關閉詳情"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5 text-sm">
          {card.effective_period.note && (
            <div className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{card.effective_period.note}</span>
            </div>
          )}

          {fee.waivable && (
            <section className="rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
              <h3 className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                <CreditCard className="h-4 w-4 text-gold-500" /> 年費減免
              </h3>
              <div className="mt-2 grid grid-cols-2 gap-3 text-xs">
                <div>
                  <div className="text-slate-500">正卡年費</div>
                  <div className="text-base font-bold text-slate-900 dark:text-white">
                    {formatTwd(fee.primary_twd)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">附卡年費</div>
                  <div className="text-base font-bold text-slate-900 dark:text-white">
                    {formatTwd(fee.supplementary_twd)}
                  </div>
                </div>
              </div>
              {fee.supplementary_note && (
                <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                  附卡說明：{fee.supplementary_note}
                </p>
              )}
              {fee.waiver_rules && (
                <p className="mt-1.5 rounded-lg bg-slate-50 p-2.5 text-xs leading-relaxed text-slate-700 dark:bg-obsidian-850 dark:text-slate-300">
                  <span className="font-semibold">免年費減免：</span>
                  {fee.waiver_rules}
                </p>
              )}
              {fee.renewal_gift_note && (
                <p className="mt-2 text-xs text-amber-700 dark:text-gold-300">
                  續卡／年費回饋禮：{fee.renewal_gift_note}
                </p>
              )}
            </section>
          )}

          {/* Cashback (only shown if has_cashback OR alt rewards toggle enabled) */}
          {(cb.has_cashback || (showAltRewards && cb.alt_reward_summary)) && (
            <section className="rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
              <h3 className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                <Coins className="h-4 w-4 text-emerald-500" />
                {cb.has_cashback ? "現金回饋" : `${cb.alt_reward_type || "非現金回饋"}（參考）`}
              </h3>
              {cb.has_cashback && (
                <div className="mt-2 space-y-2 text-xs">
                  {cb.domestic_summary && (
                    <p>
                      <span className="font-semibold">國內消費：</span>
                      {cb.domestic_summary}
                    </p>
                  )}
                  {cb.overseas_summary && (
                    <p>
                      <span className="font-semibold">國外／海外：</span>
                      {cb.overseas_summary}
                    </p>
                  )}
                  {cb.caps_and_conditions && (
                    <p className="text-slate-600 dark:text-slate-300">
                      <span className="font-semibold">上限與條件：</span>
                      {cb.caps_and_conditions}
                    </p>
                  )}
                </div>
              )}
              {showAltRewards && cb.alt_reward_summary && (
                <p className="mt-2 rounded-lg bg-slate-50 p-2.5 text-xs text-slate-600 dark:bg-obsidian-850 dark:text-slate-300">
                  {cb.alt_reward_summary}
                </p>
              )}
            </section>
          )}

          {/* Airport Transfer */}
          <section className="rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
            <h3 className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
              <Car className="h-4 w-4 text-sky-500" /> 免費機場接送與收費標準
            </h3>
            <AirportTermsSource offer={xfer} />
            <dl className="mt-2 space-y-2 text-xs leading-relaxed">
              <div>
                <dt className="font-semibold text-slate-700 dark:text-slate-300">免費額度</dt>
                <dd>{xfer.free_trips_display}</dd>
              </div>
              <div>
                <dt className="font-semibold text-slate-700 dark:text-slate-300">使用標準／門檻</dt>
                <dd>{xfer.eligibility_rules}</dd>
              </div>
              <div>
                <dt className="font-semibold text-slate-700 dark:text-slate-300">活動詳情</dt>
                <dd>{xfer.activity_details}</dd>
              </div>
              <div className="rounded-lg bg-amber-50 p-2.5 text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
                <dt className="font-semibold">若需收費金額</dt>
                <dd>{xfer.paid_fee_summary}</dd>
                {xfer.surcharges_summary && (
                  <dd className="mt-1 opacity-90">加價規範：{xfer.surcharges_summary}</dd>
                )}
              </div>
            </dl>
          </section>

          {/* Airport Lounge */}
          <section className="rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
            <h3 className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
              <Armchair className="h-4 w-4 text-purple-500" /> 免費機場貴賓室與收費標準
            </h3>
            <AirportTermsSource offer={lg} />
            {lg.lounge_systems.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {lg.lounge_systems.map((s) => (
                  <span
                    key={s}
                    className="rounded-md bg-purple-500/10 px-2 py-0.5 text-[11px] font-medium text-purple-700 dark:text-purple-300"
                  >
                    {s}
                  </span>
                ))}
              </div>
            )}
            <dl className="mt-2 space-y-2 text-xs leading-relaxed">
              <div>
                <dt className="font-semibold text-slate-700 dark:text-slate-300">免費額度</dt>
                <dd>{lg.free_visits_display}</dd>
              </div>
              <div>
                <dt className="font-semibold text-slate-700 dark:text-slate-300">使用標準／門檻</dt>
                <dd>{lg.eligibility_rules}</dd>
              </div>
              <div>
                <dt className="font-semibold text-slate-700 dark:text-slate-300">活動詳情</dt>
                <dd>{lg.activity_details}</dd>
              </div>
              <div className="rounded-lg bg-amber-50 p-2.5 text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
                <dt className="font-semibold">若需收費金額（超次／未達檻／攜伴）</dt>
                <dd>{lg.paid_fee_summary}</dd>
              </div>
              {lg.points_redemption_note && (
                <div className="text-slate-600 dark:text-slate-300">
                  點數兌換替代：{lg.points_redemption_note}
                </div>
              )}
            </dl>
          </section>

          {/* Shared Policy & Network Baseline */}
          {(sharedPolicy || baseline) && (
            <section className="rounded-2xl bg-slate-50 p-4 text-xs dark:bg-obsidian-850">
              {sharedPolicy && (
                <div className="mb-3">
                  <div className="font-bold text-slate-800 dark:text-slate-200">
                    共用權益池：{sharedPolicy.title}
                  </div>
                  {xfer.policy_ref === sharedPolicy.id && (
                    <p className="mt-1 leading-relaxed text-slate-600 dark:text-slate-400">{sharedPolicy.airport_transfer_policy}</p>
                  )}
                  {lg.policy_ref === sharedPolicy.id && (
                    <p className="mt-1 leading-relaxed text-slate-600 dark:text-slate-400">{sharedPolicy.airport_lounge_policy}</p>
                  )}
                </div>
              )}
              {baseline && (
                <div>
                  <div className="font-bold text-slate-800 dark:text-slate-200">
                    國際組織兜底標準：{baseline.title}
                  </div>
                  <p className="mt-1 leading-relaxed text-slate-600 dark:text-slate-400">
                    {baseline.airport_transfer.summary}
                  </p>
                  <p className="mt-1 leading-relaxed text-slate-600 dark:text-slate-400">
                    {baseline.airport_lounge.summary}
                  </p>
                </div>
              )}
            </section>
          )}

          {/* Needs Verification */}
          {card.needs_crawl_verification.length > 0 && (
            <section className="rounded-xl border border-dashed border-amber-400/70 bg-amber-50/50 p-3 text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">
              <div className="flex items-center gap-1.5 font-semibold">
                <AlertCircle className="h-3.5 w-3.5" /> 待實地爬取／PDF 覆核細項
              </div>
              <ul className="mt-1 list-disc space-y-0.5 pl-5">
                {card.needs_crawl_verification.map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            </section>
          )}

          {/* Provenance */}
          <section className="rounded-xl bg-slate-50 p-3 text-[11px] text-slate-500 dark:bg-obsidian-850 dark:text-slate-400">
            <div className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-300">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" /> 官方資料溯源
            </div>
            {card.provenance.source_quote && (
              <p className="mt-1 italic">「{card.provenance.source_quote}」</p>
            )}
            <div className="mt-1">
              原始資料期間：{card.effective_period.from} ～ {card.effective_period.to} ｜ 最後查核：
              {card.provenance.last_checked_at}
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-200 px-6 py-4 dark:border-slate-800">
          <span className="text-xs text-slate-500 dark:text-slate-400">ID: {card.id}</span>
          <a
            href={card.official_url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-gold-500 dark:text-obsidian-950 dark:hover:bg-gold-400"
          >
            前往銀行官方網站 <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </aside>
    </div>
  );
}
