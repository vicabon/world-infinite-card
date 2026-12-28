import { useState } from "react";
import { Copy, ExternalLink, KeyRound, Play, RefreshCw, ShieldAlert, X } from "lucide-react";
import type { BankRecord } from "../types";
import {
  detectDefaultRepo,
  getActionsUrl,
  getNewIssueUrl,
  loadSavedPat,
  savePat,
  saveRepoConfig,
  triggerWorkflowDispatch,
} from "../utils/githubDispatch";

interface ManualUpdateModalProps {
  open: boolean;
  banks: BankRecord[];
  onClose: () => void;
}

export function ManualUpdateModal({ open, banks, onClose }: ManualUpdateModalProps) {
  const [cfg, setCfg] = useState(detectDefaultRepo);
  const [pat, setPat] = useState(loadSavedPat);
  const [scope, setScope] = useState("all_tier_a");
  const [bankId, setBankId] = useState("esun");
  const [llmMode, setLlmMode] = useState("auto_free");
  const [publishMode, setPublishMode] = useState("auto_commit");
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const tierABanks = banks.filter((b) => b.tier === "A");
  const issueCmd = scope === "single_bank" ? `/update ${bankId}` : "/update all";

  const handleSaveCfg = () => {
    saveRepoConfig(cfg);
    savePat(pat);
    setStatusMsg({ ok: true, text: "設定已僅儲存於您的瀏覽器 localStorage。" });
  };

  const handleDispatch = async () => {
    if (!pat.trim()) {
      setStatusMsg({ ok: false, text: "請先輸入僅具 actions:write 權限之 Fine-Grained PAT，或改用下方 Actions 連結。" });
      return;
    }
    setBusy(true);
    setStatusMsg(null);
    saveRepoConfig(cfg);
    savePat(pat);
    try {
      const res = await triggerWorkflowDispatch(cfg, pat, {
        scope,
        bank_id: scope === "single_bank" ? bankId : "",
        llm_mode: llmMode,
        publish_mode: publishMode,
      });
      setStatusMsg({ ok: res.ok, text: res.message });
    } catch (err) {
      setStatusMsg({ ok: false, text: `呼叫失敗：${String(err)}` });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 flex max-h-[90vh] w-full max-w-2xl flex-col rounded-2xl bg-white shadow-2xl dark:bg-obsidian-900">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <RefreshCw className="h-5 w-5 text-gold-500" />
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              手動更新資料中心（零後端・極省 Token）
            </h2>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5 text-sm">
          {/* Quick Public Options */}
          <div className="grid gap-3 sm:grid-cols-2">
            <a
              href={getActionsUrl(cfg)}
              target="_blank"
              rel="noreferrer"
              className="flex flex-col gap-1 rounded-xl border border-slate-200 p-4 transition hover:border-gold-500 dark:border-slate-700"
            >
              <span className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
                <Play className="h-4 w-4 text-emerald-500" /> 方式 1：GitHub Actions
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                免金鑰直接點選 Run workflow（最安全）
              </span>
              <span className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-amber-700 dark:text-gold-300">
                前往執行頁面 <ExternalLink className="h-3 w-3" />
              </span>
            </a>

            <a
              href={getNewIssueUrl(cfg, scope === "single_bank" ? bankId : undefined)}
              target="_blank"
              rel="noreferrer"
              className="flex flex-col gap-1 rounded-xl border border-slate-200 p-4 transition hover:border-gold-500 dark:border-slate-700"
            >
              <span className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
                <Copy className="h-4 w-4 text-sky-500" /> 方式 2：IssueOps 留言
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                手機也能觸發：留言 <code>{issueCmd}</code>
              </span>
              <span className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-amber-700 dark:text-gold-300">
                開啟預填 Issue <ExternalLink className="h-3 w-3" />
              </span>
            </a>
          </div>

          {/* Dispatch Options */}
          <div className="space-y-3 rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
            <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
              <KeyRound className="h-4 w-4 text-gold-500" /> 方式 3：瀏覽器內直接觸發（選配 PAT）
            </div>
            <p className="flex items-start gap-1.5 rounded-lg bg-slate-50 p-2.5 text-xs text-slate-600 dark:bg-obsidian-850 dark:text-slate-400">
              <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
              Fine-Grained PAT 僅儲存於本機瀏覽器 localStorage，絕不會寫入儲存庫或傳送給第三方。
            </p>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs">
                <span className="text-slate-500">GitHub Owner</span>
                <input
                  value={cfg.owner}
                  onChange={(e) => setCfg({ ...cfg, owner: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 dark:border-slate-700 dark:bg-obsidian-950"
                />
              </label>
              <label className="block text-xs">
                <span className="text-slate-500">Repository 名稱</span>
                <input
                  value={cfg.repo}
                  onChange={(e) => setCfg({ ...cfg, repo: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 dark:border-slate-700 dark:bg-obsidian-950"
                />
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block text-xs">
                <span className="text-slate-500">更新範圍</span>
                <select
                  value={scope}
                  onChange={(e) => setScope(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-obsidian-950"
                >
                  <option value="all_tier_a">全部主力發卡行 (Tier A)</option>
                  <option value="single_bank">單一指定銀行</option>
                  <option value="discover_tier_b">掃描 Tier B 新卡</option>
                  <option value="network_baselines">國際卡組織基準</option>
                  <option value="validate_only">僅驗證 JSON (0 Token)</option>
                </select>
              </label>
              <label className="block text-xs">
                <span className="text-slate-500">Token 模式</span>
                <select
                  value={llmMode}
                  onChange={(e) => setLlmMode(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-obsidian-950"
                >
                  <option value="auto_free">auto_free（零優先＋免費備援）</option>
                  <option value="deterministic_only">deterministic_only（強制 0 Token）</option>
                  <option value="force_reparse">force_reparse（忽略快取重析）</option>
                </select>
              </label>
              <label className="block text-xs">
                <span className="text-slate-500">發布方式</span>
                <select
                  value={publishMode}
                  onChange={(e) => setPublishMode(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-obsidian-950"
                >
                  <option value="auto_commit">自動 Commit</option>
                  <option value="create_pr">建立審查 PR</option>
                </select>
              </label>
            </div>

            {scope === "single_bank" && (
              <label className="block text-xs">
                <span className="text-slate-500">選擇銀行</span>
                <select
                  value={bankId}
                  onChange={(e) => setBankId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 dark:border-slate-700 dark:bg-obsidian-950"
                >
                  {tierABanks.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({b.id})
                    </option>
                  ))}
                </select>
              </label>
            )}

            <label className="block text-xs">
              <span className="text-slate-500">Fine-Grained PAT（選配，僅需 actions:write）</span>
              <input
                type="password"
                placeholder="github_pat_..."
                value={pat}
                onChange={(e) => setPat(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 dark:border-slate-700 dark:bg-obsidian-950"
              />
            </label>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleDispatch}
                disabled={busy}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-gold-500 dark:text-obsidian-950 dark:hover:bg-gold-400"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${busy ? "animate-spin" : ""}`} />
                立即觸發更新
              </button>
              <button
                type="button"
                onClick={handleSaveCfg}
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                僅儲存設定
              </button>
            </div>

            {statusMsg && (
              <p
                className={`rounded-lg p-2.5 text-xs ${
                  statusMsg.ok
                    ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-200"
                    : "bg-rose-50 text-rose-800 dark:bg-rose-500/15 dark:text-rose-200"
                }`}
              >
                {statusMsg.text}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
