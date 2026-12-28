import type { CardRecord } from "../types";

export function formatTwd(val: number | null | undefined): string {
  if (val === null || val === undefined) return "—";
  if (val === 0) return "免年費";
  return `NT$${val.toLocaleString()}`;
}

export function formatFreeTrips(max: number | null | undefined, display: string): string {
  if (max != null && max >= 999) return "不限次";
  if (max === 0) return "無免費";
  return display;
}

export function StatusBadge({ status }: { status: CardRecord["status"] }) {
  switch (status) {
    case "active":
      return (
        <span className="inline-flex items-center rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 ring-1 ring-inset ring-emerald-600/20 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-400/25">
          現正發行
        </span>
      );
    case "legacy_existing_only":
      return (
        <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 ring-1 ring-inset ring-slate-500/20 dark:bg-slate-700/60 dark:text-slate-300 dark:ring-slate-400/25">
          已停發・限舊戶
        </span>
      );
    case "merging_to_taishin":
      return (
        <span className="inline-flex items-center rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 ring-1 ring-inset ring-amber-600/20 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-400/25">
          2027/1 併台新換卡
        </span>
      );
    case "terminating_2026_12_31":
      return (
        <span className="inline-flex items-center rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-700 ring-1 ring-inset ring-rose-600/20 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-400/25">
          2026/12/31 終止
        </span>
      );
  }
}

export function InclusionBadge({ tag }: { tag: CardRecord["inclusion_tag"] }) {
  if (tag === "standard") return null;
  if (tag === "debit_infinite") {
    return (
      <span className="inline-flex items-center rounded-full bg-violet-50 px-2 py-0.5 text-[11px] font-medium text-violet-700 ring-1 ring-inset ring-violet-600/20 dark:bg-violet-500/15 dark:text-violet-300 dark:ring-violet-400/25">
        簽帳金融卡
      </span>
    );
  }
  if (tag === "independent_issuer") {
    return (
      <span className="inline-flex items-center rounded-full bg-cyan-50 px-2 py-0.5 text-[11px] font-medium text-cyan-800 ring-1 ring-inset ring-cyan-600/20 dark:bg-cyan-500/15 dark:text-cyan-300 dark:ring-cyan-400/25">
        獨立法人（樂天信用卡）
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700 ring-1 ring-inset ring-indigo-600/20 dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-indigo-400/25">
      同級卡等收錄
    </span>
  );
}

export function NetworkBadge({ network, tier }: { network: string; tier: string }) {
  const isVisa = network === "Visa";
  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold tracking-wide ${
        isVisa
          ? "bg-blue-600/10 text-blue-700 dark:bg-blue-400/15 dark:text-blue-300"
          : "bg-orange-500/10 text-orange-700 dark:bg-orange-400/15 dark:text-orange-300"
      }`}
    >
      {network} {tier}
    </span>
  );
}
