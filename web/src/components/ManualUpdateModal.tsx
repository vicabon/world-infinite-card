import { ExternalLink, RefreshCw, X } from "lucide-react";

const repoUrl = "https://github.com/vicabon/world-infinite-card";

interface ManualUpdateModalProps {
  open: boolean;
  onClose: () => void;
}

export function ManualUpdateModal({ open, onClose }: ManualUpdateModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={onClose} />
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="manual-update-title"
        className="relative w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl dark:bg-obsidian-900"
      >
        <div className="flex items-center justify-between gap-3">
          <h2 id="manual-update-title" className="flex items-center gap-2 text-lg font-bold">
            <RefreshCw className="h-5 w-5 text-gold-500" /> 手動查核官網
          </h2>
          <button
            type="button"
            aria-label="關閉手動更新"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          有儲存庫寫入權限的維護者可在 GitHub 選 Run workflow，分支選 codex。
          可檢查全部官網，也可用銀行 ID 指定一家。例行查核與手動執行均使用 0 個 AI token。
        </p>
        <div className="mt-5 flex flex-wrap gap-x-5 gap-y-3 text-sm font-semibold">
          <a className="inline-flex items-center gap-1.5 text-amber-700 dark:text-gold-300"
             href={`${repoUrl}/actions/workflows/update-data.yml`} target="_blank" rel="noreferrer">
            前往 GitHub Actions <ExternalLink className="h-3.5 w-3.5" />
          </a>
          <a className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300"
             href={`${repoUrl}/tree/codex/data`} target="_blank" rel="noreferrer">
            檢視資料檔案 <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </section>
    </div>
  );
}
