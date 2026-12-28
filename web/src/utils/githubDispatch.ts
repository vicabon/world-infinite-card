export interface GithubRepoConfig {
  owner: string;
  repo: string;
  workflowFile: string;
  branch: string;
}

const STORAGE_KEY_REPO = "wic_github_repo";
const STORAGE_KEY_PAT = "wic_github_pat";

export function detectDefaultRepo(): GithubRepoConfig {
  try {
    const saved = localStorage.getItem(STORAGE_KEY_REPO);
    if (saved) return JSON.parse(saved) as GithubRepoConfig;
  } catch {
    // ignore storage errors
  }
  const host = window.location.hostname;
  const pathParts = window.location.pathname.split("/").filter(Boolean);
  if (host.endsWith(".github.io")) {
    const owner = host.replace(".github.io", "");
    const repo = pathParts[0] || "world-infinite-card";
    return { owner, repo, workflowFile: "update-data.yml", branch: "gemini" };
  }
  return {
    owner: "vicabon",
    repo: "world-infinite-card",
    workflowFile: "update-data.yml",
    branch: "gemini",
  };
}

export function saveRepoConfig(cfg: GithubRepoConfig): void {
  localStorage.setItem(STORAGE_KEY_REPO, JSON.stringify(cfg));
}

export function loadSavedPat(): string {
  return localStorage.getItem(STORAGE_KEY_PAT) || "";
}

export function savePat(pat: string): void {
  if (!pat.trim()) {
    localStorage.removeItem(STORAGE_KEY_PAT);
  } else {
    localStorage.setItem(STORAGE_KEY_PAT, pat.trim());
  }
}

export function getActionsUrl(cfg: GithubRepoConfig): string {
  return `https://github.com/${cfg.owner}/${cfg.repo}/actions/workflows/${cfg.workflowFile}`;
}

export function getNewIssueUrl(cfg: GithubRepoConfig, bankId?: string): string {
  const cmd = bankId ? `/update ${bankId}` : "/update all";
  const title = encodeURIComponent(`手動更新資料請求：${bankId || "all"}`);
  const body = encodeURIComponent(`建立此 Issue 後，在下方留言即可觸發 IssueOps 更新：\n\n${cmd}`);
  return `https://github.com/${cfg.owner}/${cfg.repo}/issues/new?title=${title}&body=${body}`;
}

export async function triggerWorkflowDispatch(
  cfg: GithubRepoConfig,
  pat: string,
  inputs: {
    scope: string;
    bank_id?: string;
    llm_mode: string;
    publish_mode: string;
  }
): Promise<{ ok: boolean; message: string }> {
  const url = `https://api.github.com/repos/${cfg.owner}/${cfg.repo}/actions/workflows/${cfg.workflowFile}/dispatches`;
  const resp = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${pat}`,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      ref: cfg.branch,
      inputs: {
        scope: inputs.scope,
        bank_id: inputs.bank_id || "",
        llm_mode: inputs.llm_mode,
        publish_mode: inputs.publish_mode,
      },
    }),
  });
  if (resp.status === 204) {
    return {
      ok: true,
      message: "已成功觸發 GitHub Actions 更新工作流！約 1–3 分鐘後完成同步。",
    };
  }
  const text = await resp.text();
  return {
    ok: false,
    message: `觸發失敗（HTTP ${resp.status}）：${text.slice(0, 180)}`,
  };
}
