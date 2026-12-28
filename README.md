# 台灣頂級卡雷達｜37 家銀行世界卡與無限卡總覽

免費部署於 **GitHub Pages** 的靜態瀏覽程式，完整收錄台灣 **37 家銀行**（＋1 家獨立法人附錄「台灣樂天信用卡股份有限公司」）共 **108 張**世界卡、世界商務卡、世界之極卡與無限卡（2025–2026 最新權益，含 2027/01/01 台新併新光、永豐併京城等重大異動）。

內建 **「五層零 Token 優先」** GitHub Actions 自動／手動更新引擎：**平日無異動消耗 `0 Tokens`**，且支援**完全免 API Key（Zero-API-Key IssueOps）**運作。

---

## 核心特色

1. **嚴格貼合瀏覽需求**
   - **年費標準**：顯示正／附卡表定年費與「可減免／不可減免」標籤；**無免年費（剛性年費）卡片自動隱藏免年費標準列**。
   - **現金回饋**：顯示國內／國外現金回饋 `%` 與上限；**無現金回饋卡片預設完全隱藏回饋區塊**（另附「顯示非現金回饋參考」選配開關）。
   - **免費機場接送／貴賓室**：同時顯示免費次數、門檻、活動詳情與**超次／未達檻／攜伴／加價之收費金額**（含 Visa 無限 NT$475 起、Mastercard 世界 NT$528 起國際組織兜底標準）。
2. **邊界卡片預設納入＋標籤區隔＋一鍵開關**
   - 預設納入：現正發行卡、停發／過渡舊卡、**王道財富無限卡（簽帳金融卡）**、**台灣樂天信用卡（獨立法人 2 張）**、同級世界／無限卡等（滙豐卓越理財世界卡、遠東頂級快樂卡）。
   - 偽陽性排除：**新光義大世界一卡通聯名卡（實為 MC 鈦金卡）**已排除於世界卡清單，並於「37 家銀行覆蓋地圖」透明標註原因。
3. **四大實用功能頁籤**
   - **卡片總覽**：即時搜尋、多維度快篩膠囊、卡片／高密度表格雙檢視、最多 4 張並排比較矩陣（自動高亮最優值）。
   - **回本試算器**：純本地計算（0 API）年消費與出國淨實質效益排行榜。
   - **37 家銀行覆蓋地圖**：呈現 Tier A/B/C 更新分級、網站技術架構、合併導引（花旗／澳盛→星展、新光→台新、京城→永豐）。
   - **異動日誌與系統健康**：2025–2027 全市場時間軸、各行抓取健康狀態與 Token 消耗儀表。

---

## 零 Token 優先更新架構（5 層漏斗）

```text
Layer 0: 37 家銀行分級剪枝 (Tier A 半月 / Tier B 每季 0 Token 探勘 / Tier C 歸檔)
Layer 1: HTTP ETag / Last-Modified 條件請求 (304 直接跳過 -> 0 Token)
Layer 2: 噪音清除 + 四區段 SHA-256 雜湊 (年費/現金回饋/機接/貴賓室獨立比對 -> 0 Token)
Layer 3: 決定性規則式解析器 Regex / Table (0 Token)
Layer 4: 僅變更區段送出 Micro-Diff 至免費 LLM 自動降級鏈:
         Gemini 2.5 Flash-Lite -> Groq -> OpenRouter :free -> Cloudflare Workers AI
         -> Zero-API-Key IssueOps (完全免金鑰，自動開 GitHub Issue 附精簡原文 Diff)
Layer 5: Pydantic/Validator Schema 驗證 + 反幻覺原文引述檢核 + 防資料驟減閘門
```

> **注意**：已實測確認 **GitHub Models 於 2026/07/30 退役下線**，故本系統完全不依賴該服務。遇銀行啟用 WAF／CAPTCHA／HTTP 403/429 時，系統嚴格遵循合規原則不繞過，自動標記為 `blocked_manual_required`。

---

## 3 分鐘部署至 GitHub（Public Repo 完全免費）

1. 目標 Public Repository：`https://github.com/vicabon/world-infinite-card.git`（推送至 **`gemini`** 分支，不使用 `main` 分支）。
   - *Public Repo 可享 GitHub Actions 標準 Runner 免費無上限分鐘數＋GitHub Pages 免費託管。*
2. 進入 Repo **Settings → Pages**，將 **Source** 設為 **`GitHub Actions`**；線上瀏覽網址為：`https://vicabon.github.io/world-infinite-card/`。
   - *若 Repo 的預設分支不是 `gemini`，請額外至 **Settings → Environments → github-pages → Deployment branches** 新增允許 `gemini` 分支部署（否則 GitHub Pages Action 會拒絕非預設分支）。*
3. 進入 **Settings → Actions → General → Workflow permissions**，確認勾選 **Read and write permissions**（允許排程自動 Commit 更新 `data/` 至 `gemini` 分支）。
4. （選配）若希望版型改版時啟用免費自動差異萃取，可至 **Settings → Secrets and variables → Actions** 新增以下任一免費金鑰（**完全不設也能正常運作，自動切換 Zero-API-Key IssueOps 模式**）：
   - `GEMINI_API_KEY`（首選，Google AI Studio 免費層級免信用卡）
   - `GROQ_API_KEY`
   - `OPENROUTER_API_KEY`
   - `CLOUDFLARE_ACCOUNT_ID` + `CLOUDFLARE_API_TOKEN`

---

## 四種手動與定期更新方式

1. **定期自動排程**：台灣時間每月 2 日與 16 日凌晨 02:00 自動增量檢查（1/2–1/4、7/2–7/4 年度改版尖峰加跑）；每季 0 Token 掃描 Tier B 銀行有無新發世界／無限卡。
2. **GitHub Actions 手動表單**：至 `Actions → Update Credit Card Data → Run workflow`，可選 `all_tier_a`、`single_bank`（例：`esun`、`ctbc`）、`deterministic_only`（強制 0 Token）及 `create_pr`（開立審查 PR）。
3. **IssueOps 手機留言觸發**：在任一 Issue 留言 `/update esun` 或 `/update all --no-llm`（僅限 Owner/Collaborator），自動執行並回覆耗用 Token 報表。
4. **網頁右上角「手動更新」按鈕**：提供預填連結，亦選配輸入瀏覽器本機 `localStorage` 保存之 Fine-Grained PAT（僅需 `actions:write`）直接於網頁內觸發更新。

---

## 本地開發與驗證指令

```bash
# 1. 驗證全部 37 家銀行與 108 張卡片資料 Schema 與顯示不變量
python3 scraper/validator.py

# 2. 執行零 Token 更新引擎單元測試（純 Python 標準函式庫即可通過）
python3 -m unittest discover -s scraper/tests -v

# 3. 乾跑驗證管線
python3 scraper/run_update.py --scope validate_only --dry-run

# 4. 安裝並建置靜態瀏覽程式
cd web && npm install && npm run build
```

---

## 資料結構說明

| 檔案 | 說明 |
| :--- | :--- |
| `data/banks.json` | 37 家銀行清單（原序排列）＋ 1 獨立法人附錄、分級、合併關係與偽陽性排除註記 |
| `data/cards.json` | 108 張世界卡／無限卡完整結構化權益資料（單一真實來源） |
| `data/shared_policies.json` | 12 組銀行共用頂級卡權益池（如中信鼎極歸戶池、彰銀三卡共用池） |
| `data/network_baselines.json` | Visa 無限卡／Mastercard 世界卡 2026 國際組織通用基準收費表 |
| `data/fingerprints.json` | HTTP ETag / Last-Modified 與四區段 SHA-256 快取指紋 |
| `data/changelog.json` | 2025–2027 全市場權益異動與銀行合併時間軸 |
| `data/health.json` | 各銀行同步健康狀態與累積耗用 Token 統計 |
