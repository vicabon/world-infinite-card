import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  Building2,
  Calculator,
  CreditCard,
  ExternalLink,
  LayoutGrid,
  List,
  Moon,
  RefreshCw,
  Scale,
  Search,
  Sparkles,
  Sun,
} from "lucide-react";
import type {
  AppDataset,
  BankRecord,
  CardRecord,
  ChangelogEvent,
  HealthData,
  NetworkBaseline,
  SharedPolicy,
} from "./types";
import { CardItem } from "./components/CardItem";
import { CardDetailDrawer } from "./components/CardDetailDrawer";
import { CompareModal } from "./components/CompareModal";
import { ManualUpdateModal } from "./components/ManualUpdateModal";
import { CalculatorTab } from "./components/CalculatorTab";
import { BanksTab } from "./components/BanksTab";
import { ChangelogTab } from "./components/ChangelogTab";
import { cardForAirportDate, taipeiDate } from "./utils/airportDate";
import { InclusionBadge, NetworkBadge, StatusBadge, formatTwd } from "./components/Badges";

type MainTab = "cards" | "calculator" | "banks" | "changelog";
type SortKey =
  | "default"
  | "fee_asc"
  | "fee_desc"
  | "waive_spend_asc"
  | "dom_cb_desc"
  | "ovs_cb_desc"
  | "transfer_desc"
  | "lounge_desc";

export default function App() {
  const [data, setData] = useState<AppDataset | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem("wic_theme") === "dark";
    } catch {
      return false;
    }
  });

  const [tab, setTab] = useState<MainTab>("cards");
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");

  // Filters
  const [query, setQuery] = useState("");
  const [airportDate, setAirportDate] = useState(taipeiDate);
  const [selectedBankId, setSelectedBankId] = useState<string>("ALL");
  const [networkFilter, setNetworkFilter] = useState<"ALL" | "Visa" | "Mastercard">("ALL");
  const [sortBy, setSortBy] = useState<SortKey>("default");

  // One-click quick toggles
  const [onlyWaivable, setOnlyWaivable] = useState(false);
  const [onlyFirstYearFree, setOnlyFirstYearFree] = useState(false);
  const [onlyCashback, setOnlyCashback] = useState(false);
  const [onlyOverseas2Plus, setOnlyOverseas2Plus] = useState(false);
  const [onlyFreeTransfer, setOnlyFreeTransfer] = useState(false);
  const [onlyFreeLounge, setOnlyFreeLounge] = useState(false);

  // Boundary inclusion toggles (Default ON per user confirmation #2)
  const [includeLegacy, setIncludeLegacy] = useState(true);
  const [includeDebit, setIncludeDebit] = useState(true);
  const [includeIndependent, setIncludeIndependent] = useState(true);
  const [includeTierEquiv, setIncludeTierEquiv] = useState(true);

  // Non-cashback reward reference toggle (Default OFF per user confirmation #1)
  const [showAltRewards, setShowAltRewards] = useState(false);

  // Interactive modals / drawers
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [detailCard, setDetailCard] = useState<CardRecord | null>(null);
  const [updateModalOpen, setUpdateModalOpen] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
    try {
      localStorage.setItem("wic_theme", darkMode ? "dark" : "light");
    } catch {
      // ignore
    }
  }, [darkMode]);

  useEffect(() => {
    const base = import.meta.env.BASE_URL || "./";
    const prefix = base.endsWith("/") ? base : `${base}/`;
    Promise.all([
      fetch(`${prefix}data/banks.json`).then((r) => r.json()),
      fetch(`${prefix}data/cards.json`).then((r) => r.json()),
      fetch(`${prefix}data/shared_policies.json`).then((r) => r.json()),
      fetch(`${prefix}data/network_baselines.json`).then((r) => r.json()),
      fetch(`${prefix}data/changelog.json`).then((r) => r.json()),
      fetch(`${prefix}data/health.json`).then((r) => r.json()),
    ])
      .then(([banksJ, cardsJ, polJ, netJ, chgJ, healthJ]) => {
        const policies: Record<string, SharedPolicy> = {};
        for (const p of polJ.policies as SharedPolicy[]) policies[p.id] = p;
        const baselines: Record<string, NetworkBaseline> = {};
        for (const b of netJ.baselines as NetworkBaseline[]) baselines[b.id] = b;
        setData({
          banks: banksJ.banks as BankRecord[],
          cards: cardsJ.cards as CardRecord[],
          policies,
          baselines,
          changelog: chgJ.events as ChangelogEvent[],
          health: healthJ as HealthData,
        });
      })
      .catch((err) => setLoadError(String(err)));
  }, []);

  const datedCards = useMemo(
    () => data?.cards.map((card) => cardForAirportDate(card, airportDate)) ?? [],
    [data, airportDate],
  );

  const filteredCards = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    const list = datedCards.filter((c) => {
      if (selectedBankId !== "ALL" && c.bank_id !== selectedBankId) return false;
      if (networkFilter !== "ALL" && c.network !== networkFilter) return false;

      if (!includeLegacy && c.status !== "active") return false;
      if (!includeDebit && c.inclusion_tag === "debit_infinite") return false;
      if (!includeIndependent && c.inclusion_tag === "independent_issuer") return false;
      if (!includeTierEquiv && c.inclusion_tag === "tier_equivalent") return false;

      if (onlyWaivable && !c.annual_fee.waivable) return false;
      if (onlyFirstYearFree && !c.annual_fee.first_year_free) return false;
      if (onlyCashback && !c.cashback.has_cashback) return false;
      if (onlyOverseas2Plus && (!c.cashback.has_cashback || (c.cashback.overseas_rate_pct ?? 0) < 2)) {
        return false;
      }
      if (onlyFreeTransfer && !c.airport_transfer.has_free_offer) return false;
      if (onlyFreeLounge && !c.airport_lounge.has_free_offer) return false;

      if (q) {
        const hay = [
          c.bank_name,
          c.card_name,
          c.network,
          c.tier,
          c.airport_lounge.lounge_systems.join(" "),
          c.cashback.alt_reward_summary || "",
          c.airport_transfer.free_trips_display,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    switch (sortBy) {
      case "fee_asc":
        sorted.sort((a, b) => a.annual_fee.primary_twd - b.annual_fee.primary_twd);
        break;
      case "fee_desc":
        sorted.sort((a, b) => b.annual_fee.primary_twd - a.annual_fee.primary_twd);
        break;
      case "waive_spend_asc":
        sorted.sort(
          (a, b) =>
            (a.annual_fee.waivable ? a.annual_fee.min_spend_to_waive_twd ?? 999999999 : 9999999999) -
            (b.annual_fee.waivable ? b.annual_fee.min_spend_to_waive_twd ?? 999999999 : 9999999999)
        );
        break;
      case "dom_cb_desc":
        sorted.sort(
          (a, b) =>
            (b.cashback.has_cashback ? b.cashback.domestic_rate_pct ?? -1 : -1) -
            (a.cashback.has_cashback ? a.cashback.domestic_rate_pct ?? -1 : -1)
        );
        break;
      case "ovs_cb_desc":
        sorted.sort(
          (a, b) =>
            (b.cashback.has_cashback ? b.cashback.overseas_rate_pct ?? -1 : -1) -
            (a.cashback.has_cashback ? a.cashback.overseas_rate_pct ?? -1 : -1)
        );
        break;
      case "transfer_desc":
        sorted.sort(
          (a, b) =>
            (b.airport_transfer.free_trips_per_year_max ?? 0) -
            (a.airport_transfer.free_trips_per_year_max ?? 0)
        );
        break;
      case "lounge_desc":
        sorted.sort(
          (a, b) =>
            (b.airport_lounge.free_visits_per_year_max ?? 0) -
            (a.airport_lounge.free_visits_per_year_max ?? 0)
        );
        break;
    }
    return sorted;
  }, [
    data,
    datedCards,
    query,
    selectedBankId,
    networkFilter,
    sortBy,
    onlyWaivable,
    onlyFirstYearFree,
    onlyCashback,
    onlyOverseas2Plus,
    onlyFreeTransfer,
    onlyFreeLounge,
    includeLegacy,
    includeDebit,
    includeIndependent,
    includeTierEquiv,
  ]);

  const compareCards = useMemo(() => {
    return compareIds
      .map((id) => datedCards.find((c) => c.id === id))
      .filter((c): c is CardRecord => Boolean(c));
  }, [datedCards, compareIds]);

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 4) return prev;
      return [...prev, id];
    });
  };

  const resetFilters = () => {
    setQuery("");
    setAirportDate(taipeiDate());
    setSelectedBankId("ALL");
    setNetworkFilter("ALL");
    setOnlyWaivable(false);
    setOnlyFirstYearFree(false);
    setOnlyCashback(false);
    setOnlyOverseas2Plus(false);
    setOnlyFreeTransfer(false);
    setOnlyFreeLounge(false);
    setSortBy("default");
  };

  if (loadError) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6 text-center">
        <div className="max-w-md rounded-2xl border border-rose-300 bg-rose-50 p-6 text-rose-800">
          <h1 className="text-lg font-bold">無法載入資料檔</h1>
          <p className="mt-2 text-sm">{loadError}</p>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-slate-500">
        載入台灣 37 家銀行世界卡與無限卡資料中…
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-obsidian-950 dark:text-slate-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-md dark:border-slate-800/80 dark:bg-obsidian-950/85">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-slate-900 via-slate-800 to-amber-700 text-gold-300 shadow-sm dark:from-gold-500 dark:to-amber-700 dark:text-obsidian-950">
              <CreditCard className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-lg">
                台灣頂級卡雷達
              </h1>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                37 家銀行世界卡與無限卡比較
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="hidden items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 md:inline-flex">
              本月耗用 {data.health.tokens_used_month} Tokens
            </span>
            <button
              type="button"
              onClick={() => setUpdateModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800 dark:bg-gold-500 dark:text-obsidian-950 dark:hover:bg-gold-400"
            >
              <RefreshCw className="h-3.5 w-3.5" /> 手動更新
            </button>
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              className="rounded-xl border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              title="切換深淺色主題"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 sm:px-6">
          {[
            { id: "cards", label: `卡片總覽 (${data.cards.length})`, icon: CreditCard },
            { id: "calculator", label: "回本試算器", icon: Calculator },
            { id: "banks", label: "37 家銀行覆蓋地圖", icon: Building2 },
            { id: "changelog", label: "異動日誌與系統健康", icon: Activity },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as MainTab)}
                className={`inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3.5 py-2.5 text-xs font-semibold transition ${
                  active
                    ? "border-amber-600 text-amber-800 dark:border-gold-400 dark:text-gold-300"
                    : "border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 py-6 pb-24 sm:px-6">
        {tab === "cards" && (
          <div className="space-y-5">
            {/* Filter Control Panel */}
            <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 metal-card-shadow dark:border-slate-800 dark:bg-obsidian-900">
              <div className="grid gap-3 md:grid-cols-12">
                <div className="relative md:col-span-5">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="搜尋銀行、卡名、貴賓室（U.First / PP / 環亞）、航空…"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs focus:border-gold-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-obsidian-950 dark:focus:bg-obsidian-950"
                  />
                </div>
                <select
                  value={selectedBankId}
                  onChange={(e) => setSelectedBankId(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-obsidian-950 md:col-span-3"
                >
                  <option value="ALL">全部銀行（含獨立法人）</option>
                  {data.banks
                    .filter((b) => data.cards.some((c) => c.bank_id === b.id))
                    .map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                </select>
                <select
                  value={networkFilter}
                  onChange={(e) => setNetworkFilter(e.target.value as "ALL" | "Visa" | "Mastercard")}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-obsidian-950 md:col-span-2"
                >
                  <option value="ALL">全部卡組織</option>
                  <option value="Visa">Visa 無限卡</option>
                  <option value="Mastercard">Mastercard 世界／之極</option>
                </select>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortKey)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-obsidian-950 md:col-span-2"
                >
                  <option value="default">預設排序</option>
                  <option value="fee_asc">年費：低 → 高</option>
                  <option value="fee_desc">年費：高 → 低</option>
                  <option value="waive_spend_asc">免年費門檻：低 → 高</option>
                  <option value="ovs_cb_desc">國外現金回饋：高 → 低</option>
                  <option value="dom_cb_desc">國內現金回饋：高 → 低</option>
                  <option value="transfer_desc">免費機場接送：多 → 少</option>
                  <option value="lounge_desc">免費貴賓室：多 → 少</option>
                </select>
              </div>

              {/* Quick Filter Pills */}
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                {[
                  { active: onlyWaivable, set: setOnlyWaivable, label: "只看可免年費" },
                  { active: onlyFirstYearFree, set: setOnlyFirstYearFree, label: "首年免年費" },
                  { active: onlyCashback, set: setOnlyCashback, label: "只看有現金回饋" },
                  { active: onlyOverseas2Plus, set: setOnlyOverseas2Plus, label: "國外現金 ≥ 2%" },
                  { active: onlyFreeTransfer, set: setOnlyFreeTransfer, label: "有免費機場接送" },
                  { active: onlyFreeLounge, set: setOnlyFreeLounge, label: "有免費貴賓室" },
                ].map((f) => (
                  <button
                    key={f.label}
                    type="button"
                    onClick={() => f.set((v) => !v)}
                    className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                      f.active
                        ? "bg-slate-900 text-white dark:bg-gold-500 dark:text-obsidian-950"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-obsidian-850 dark:text-slate-300"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
                <label className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-300">
                  機場權益使用日
                  <input
                    type="date"
                    value={airportDate}
                    onChange={(event) => setAirportDate(event.target.value || taipeiDate())}
                    className="rounded-lg border border-slate-200 bg-white px-2 py-1 dark:border-slate-700 dark:bg-obsidian-950"
                  />
                </label>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="ml-auto text-[11px] font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white"
                >
                  清除條件
                </button>
              </div>

              {/* Inclusion & Display toggles */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-2.5 text-[11px] text-slate-600 dark:border-slate-800 dark:text-slate-400">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-semibold text-slate-400">納入範圍：</span>
                  <label className="inline-flex cursor-pointer items-center gap-1">
                    <input
                      type="checkbox"
                      checked={includeLegacy}
                      onChange={(e) => setIncludeLegacy(e.target.checked)}
                      className="rounded accent-amber-600"
                    />
                    停發／過渡舊卡
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-1">
                    <input
                      type="checkbox"
                      checked={includeDebit}
                      onChange={(e) => setIncludeDebit(e.target.checked)}
                      className="rounded accent-amber-600"
                    />
                    王道簽帳無限卡
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-1">
                    <input
                      type="checkbox"
                      checked={includeIndependent}
                      onChange={(e) => setIncludeIndependent(e.target.checked)}
                      className="rounded accent-amber-600"
                    />
                    台灣樂天信用卡
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-1">
                    <input
                      type="checkbox"
                      checked={includeTierEquiv}
                      onChange={(e) => setIncludeTierEquiv(e.target.checked)}
                      className="rounded accent-amber-600"
                    />
                    同級卡等收錄
                  </label>
                </div>

                <div className="flex items-center gap-3">
                  <label className="inline-flex cursor-pointer items-center gap-1 font-medium text-slate-700 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={showAltRewards}
                      onChange={(e) => setShowAltRewards(e.target.checked)}
                      className="rounded accent-amber-600"
                    />
                    <Sparkles className="h-3 w-3 text-gold-500" />
                    顯示非現金回饋參考
                  </label>
                  <div className="inline-flex rounded-lg border border-slate-200 p-0.5 dark:border-slate-700">
                    <button
                      type="button"
                      onClick={() => setViewMode("grid")}
                      className={`rounded-md p-1 ${viewMode === "grid" ? "bg-slate-200 dark:bg-slate-700" : ""}`}
                      title="卡片檢視"
                    >
                      <LayoutGrid className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode("table")}
                      className={`rounded-md p-1 ${viewMode === "table" ? "bg-slate-200 dark:bg-slate-700" : ""}`}
                      title="表格檢視"
                    >
                      <List className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </section>

            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>
                共符合 <strong className="text-slate-900 dark:text-white">{filteredCards.length}</strong> 張卡片
                （無免年費者已自動隱藏免年費標準列；無現金回饋者預設已隱藏回饋區塊）
              </span>
              <span>資料基準：{data.health.version}</span>
            </div>

            {filteredCards.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 py-16 text-center text-sm text-slate-500 dark:border-slate-700">
                找不到符合條件的卡片，請調整篩選條件。
              </div>
            ) : viewMode === "grid" ? (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {filteredCards.map((c) => (
                  <CardItem
                    key={c.id}
                    card={c}
                    isSelected={compareIds.includes(c.id)}
                    canSelectMore={compareIds.length < 4}
                    showAltRewards={showAltRewards}
                    onToggleCompare={toggleCompare}
                    onOpenDetail={setDetailCard}
                  />
                ))}
              </div>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white metal-card-shadow dark:border-slate-800 dark:bg-obsidian-900">
                <table className="w-full min-w-[960px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-obsidian-850 dark:text-slate-400">
                      <th className="px-3 py-3">比較</th>
                      <th className="px-3 py-3">銀行／卡片</th>
                      <th className="px-3 py-3">年費與減免</th>
                      <th className="px-3 py-3">現金回饋 (國/外)</th>
                      <th className="px-3 py-3">免費機場接送 / 收費</th>
                      <th className="px-3 py-3">免費機場貴賓室 / 收費</th>
                      <th className="px-3 py-3">官網</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredCards.map((c) => (
                      <tr
                        key={c.id}
                        className="transition hover:bg-slate-50 dark:hover:bg-obsidian-850/60"
                      >
                        <td className="px-3 py-3">
                          <input
                            type="checkbox"
                            checked={compareIds.includes(c.id)}
                            disabled={!compareIds.includes(c.id) && compareIds.length >= 4}
                            onChange={() => toggleCompare(c.id)}
                            className="rounded accent-amber-600"
                          />
                        </td>
                        <td
                          className="cursor-pointer px-3 py-3"
                          onClick={() => setDetailCard(c)}
                        >
                          <div className="text-[11px] text-slate-500">{c.bank_name}</div>
                          <div className="font-bold text-slate-900 dark:text-white">{c.card_name}</div>
                          <div className="mt-1 flex flex-wrap gap-1">
                            <NetworkBadge network={c.network} tier={c.tier} />
                            <StatusBadge status={c.status} />
                            <InclusionBadge tag={c.inclusion_tag} />
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          {c.annual_fee.waivable && (
                            <>
                              <div className="font-bold">{formatTwd(c.annual_fee.primary_twd)}</div>
                              <div className="text-[11px] text-emerald-700 dark:text-emerald-300">
                                {c.annual_fee.min_spend_to_waive_twd
                                  ? `續年消費滿 ${(c.annual_fee.min_spend_to_waive_twd / 10000).toLocaleString()} 萬`
                                  : c.annual_fee.first_year_free ? "首年免年費" : "可減免"}
                              </div>
                            </>
                          )}
                        </td>
                        <td className="px-3 py-3">
                          {c.cashback.has_cashback ? (
                            <span className="font-bold text-emerald-700 dark:text-emerald-300">
                              {c.cashback.domestic_rate_pct !== null ? `${c.cashback.domestic_rate_pct}%` : "—"} /{" "}
                              {c.cashback.overseas_rate_pct !== null ? `${c.cashback.overseas_rate_pct}%` : "—"}
                            </span>
                          ) : (
                            <span className="text-slate-400">
                              {showAltRewards ? c.cashback.alt_reward_type || "—" : ""}
                            </span>
                          )}
                        </td>
                        <td className="max-w-[230px] px-3 py-3">
                          <div className="font-semibold text-sky-700 dark:text-sky-300">
                            {c.airport_transfer.free_trips_display}
                          </div>
                          <div className="mt-0.5 text-[10px] text-amber-700 dark:text-amber-300">
                            {c.airport_transfer.paid_fee_summary}
                          </div>
                        </td>
                        <td className="max-w-[230px] px-3 py-3">
                          <div className="font-semibold text-purple-700 dark:text-purple-300">
                            {c.airport_lounge.free_visits_display}
                          </div>
                          <div className="mt-0.5 text-[10px] text-amber-700 dark:text-amber-300">
                            {c.airport_lounge.paid_fee_summary}
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          <a
                            href={c.official_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-0.5 text-slate-500 hover:text-slate-900 dark:hover:text-white"
                          >
                            連結 <ExternalLink className="h-3 w-3" />
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {tab === "calculator" && (
          <CalculatorTab cards={datedCards} onOpenDetail={setDetailCard} />
        )}

        {tab === "banks" && (
          <BanksTab
            banks={data.banks}
            cards={data.cards}
            onSelectBank={(bid) => {
              setSelectedBankId(bid);
              setTab("cards");
            }}
          />
        )}

        {tab === "changelog" && (
          <ChangelogTab changelog={data.changelog} health={data.health} />
        )}
      </main>

      {/* Floating Compare Bar */}
      {compareCards.length > 0 && (
        <div className="fixed bottom-4 left-1/2 z-40 flex -translate-x-1/2 items-center gap-3 rounded-2xl border border-gold-500/40 bg-slate-900/95 px-4 py-2.5 text-xs text-white shadow-2xl backdrop-blur-md">
          <Scale className="h-4 w-4 text-gold-400" />
          <span>已選擇 {compareCards.length} / 4 張卡片</span>
          <button
            type="button"
            onClick={() => setCompareOpen(true)}
            className="rounded-lg bg-gold-500 px-3 py-1 font-bold text-obsidian-950 hover:bg-gold-400"
          >
            開啟並排比較
          </button>
          <button
            type="button"
            onClick={() => setCompareIds([])}
            className="text-slate-400 hover:text-white"
          >
            清空
          </button>
        </div>
      )}

      {/* Drawers & Modals */}
      <CardDetailDrawer
        card={datedCards.find((card) => card.id === detailCard?.id) ?? null}
        policies={data.policies}
        baselines={data.baselines}
        showAltRewards={showAltRewards}
        onClose={() => setDetailCard(null)}
      />

      {compareOpen && (
        <CompareModal
          cards={compareCards}
          onClose={() => setCompareOpen(false)}
          onRemove={(id) => setCompareIds((prev) => prev.filter((x) => x !== id))}
        />
      )}

      <ManualUpdateModal
        open={updateModalOpen}
        onClose={() => setUpdateModalOpen(false)}
      />
    </div>
  );
}
