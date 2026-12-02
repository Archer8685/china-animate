# 熱門中國動漫熱門影片排行

響應式 [破曉動漫社](https://www.youtube.com/@DawnAnimeClub)、[小七動漫社](https://www.youtube.com/@aiStory008_01)、[KK動漫社 Anime Club](https://www.youtube.com/@kkanimeclub)、[盛世短劇](https://www.youtube.com/@shengshidrama) 與 [天天看動漫](https://www.youtube.com/channel/UCt42cIL0kxzKTrJE9k1A0QA)、[月月動漫社](https://www.youtube.com/channel/UCCYQt74pW9UEu-XIRFOYkxA) YouTube 合併熱門影片排行，支援每日、每週、每月、每季、每年、頻道篩選，以及影片名稱或頻道名稱搜尋。排行規則為「期間內上架的影片，依目前觀看數排序」。每個頻道各自保留播放清單與影片快取，只補抓新增內容。

影片列表每批顯示 30 部；點選影片標題可切換「同系列」與「相關」推薦。同系列依作品名精準配對並排除季數、集數及合集範圍；相關推薦則依角色、題材與主題詞尋找其他作品。推薦結果可直接觀看，也可繼續作為下一輪探索起點。

手機與桌機皆可點縮圖前往 YouTube、點影片標題開啟相關影片面板；首頁標籤使用與相關影片相同的語意關聯詞，不顯示原始宣傳 hashtag。

首頁預設每週排行，片單每頁 30 部，使用「上一頁／下一頁」分批讀取。所有歷史影片可在「全部」瀏覽與搜尋；影片探索僅於開啟面板後分批比對，最多顯示 60 部最新的同系列影片與 8 部相關影片。

YouTube 簡體中文標題會在每日資料更新時轉換為台灣繁體中文並寫入快取，因此顯示與搜尋皆使用繁體中文。

網站右上角的「立即更新」會開啟 GitHub Actions 手動更新頁；儲存庫管理員登入後執行 `Run workflow`，即可立即重新抓取頻道資料並部署，YouTube API 金鑰不會暴露在瀏覽器端。

排行顯示觀看數、上傳日期與影片長度；影片長度屬於固定資訊，首次取得後會永久沿用快取。

線上網站：[https://archer8685.github.io/china-animate/](https://archer8685.github.io/china-animate/)

## 本機啟動

```bash
npm install
npm run dev
```

## 更新 YouTube 資料

1. 在 Google Cloud Console 啟用 **YouTube Data API v3** 並建立 API Key。
2. 設定環境變數後執行：

```powershell
$env:YOUTUBE_API_KEY="你的金鑰"
npm run fetch:videos
```

正式部署到 GitHub 後，在儲存庫的 `Settings → Secrets and variables → Actions` 新增 `YOUTUBE_API_KEY`。內建 GitHub Actions 會在台北時間每日 02:20 更新資料，也可手動執行。

更新採增量快取：影片基本資料只在首次發現時抓取；觀看數依影片新舊分級更新，30 天內每日、31–90 天每週、90 天以上每月，避免每天重抓完整頻道。

## 建置

```bash
npm run build
```

產物位於 `dist/`，可部署到任何靜態網站服務。
