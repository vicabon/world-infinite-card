# 台灣頂級卡雷達

以 GitHub Pages 瀏覽台灣 37 家銀行的世界卡、世界商務卡、世界之極卡與無限卡。網站提供年費減免、現金回饋、機場接送與機場貴賓室的搜尋、篩選及比較。另收錄既有持卡人權益、王道簽帳金融卡和獨立發卡機構附錄。

機場服務可依使用日期查詢。日期超出已收錄條款時，畫面標示待核對，免費篩選和試算也不計入該方案。原始資料和部分費用細則仍待核對，可在單卡詳情查看官網和收錄期間。

## GitHub Pages

部署內容來自 `codex` 分支，公開網址為 https://vicabon.github.io/world-infinite-card/ 。

- 儲存庫設定的預設分支選 `codex`，使 GitHub 可以註冊手動及定期執行的工作流程。
- Settings → Pages 的發布來源選 GitHub Actions。如 `github-pages` 環境有限制部署分支，需允許 `codex`。
- 推送 `codex` 即執行資料驗證、靜態建置及發布。更新工作流程寫入資料後會直接呼叫同一個發布流程。

## 更新資料

- 排程預設為台灣時間每週一 07:17，12 月與 1 月每天 07:17。
- 手動可從網站的「手動更新」前往 GitHub Actions，選 Run workflow 與 `codex`，並選全站、指定銀行、銀行新卡掃描、卡組織方案或僅驗證資料。
- 更新程式用 HTTP 條件請求及條款雜湊追蹤官網；文字型 PDF 會擷取文字。每次執行使用 0 個 AI token。
- 已有專屬解析規則的欄位可自動更新。目前涵蓋臺企銀福企無限卡的國內一般消費現金回饋。其餘異動顯示在 Actions 的 `official-source-review`，維護者確認後可直接編修 `data/`。資料驗證會檢查日期區間與參照。
- 遇到無法辨識的頁面、讀取錯誤或日期超出目前的資料版本時，保留已發布的數值與原效期。

## 本機預覽

需要 Python 3.12 和 Node.js 22。官網文字掃描可加裝 `scraper/requirements.txt`。

```sh
python3 scraper/validator.py
python3 -m unittest discover -s scraper/tests -v
python3 scraper/run_update.py --scope single_bank --bank tbb --dry-run
cd web
npm ci
npm run dev
```

靜態正式建置執行 `VITE_BASE_PATH=/world-infinite-card/ npm run build`，再用相同的 `VITE_BASE_PATH` 執行 `npm run preview` 模擬 GitHub Pages 路徑。
