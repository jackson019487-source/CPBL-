# 棒球策略對決｜離線 PWA 專案

## 專案內容
- `index.html`：保留原本的遊戲，並加入 PWA manifest 與 Service Worker 註冊。
- `manifest.json`：App 名稱、圖示、啟動畫面與顯示方式。
- `service-worker.js`：快取遊戲檔案，支援離線啟動。
- `icons/`：主畫面圖示。

## 用 iPad 部署（GitHub Pages）
1. 解壓縮 ZIP。
2. 在 GitHub 建立一個新的 Public Repository。
3. 將 `index.html`、`manifest.json`、`service-worker.js` 和 `icons` 資料夾上傳到 Repository 根目錄。
4. 在 Repository 的 Settings → Pages，選擇 Deploy from a branch。
5. Branch 選 `main`，資料夾選 `/ (root)`，按 Save。
6. 等待 GitHub Pages 提供 HTTPS 網址。
7. 用 iPad 的 Safari 開啟該網址，保持網路連線並等待頁面載入完成。
8. Safari 分享 → 加入主畫面。
9. 再次開啟遊戲，確認可正常運作；之後開啟飛航模式測試離線。

## 重要提醒
- 第一次安裝及首次快取必須有網路。
- Service Worker 只能在 HTTPS 或 localhost 等安全來源運作。
- 這是可加入主畫面的 PWA，不是已上架 App Store / Google Play 的原生 App。
- 本專案原始遊戲是單一 HTML 檔，程式內使用 localStorage 儲存部分遊戲設定與紀錄。
- 若未來新增外部圖片、音效、字型或 API，必須把必要資源放進專案並更新 `service-worker.js` 的快取清單。
