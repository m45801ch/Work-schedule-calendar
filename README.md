# 四班三輪值班表

四班（A、B、C、D）三輪（早班、中班、夜班）20 天循環值班表，支援台灣假日標示、整頁月曆、篩選與匯出。可安裝為 PWA，離線也能使用。

線上版本：https://m45801ch.github.io/Work-schedule-calendar/

## 功能

### 兩種版面
- **顯示列表**：依日期列出每天的大夜、早班、中班、休假，以及各班人員。
- **顯示整頁**：整月月曆格，每格顯示該日各班班別，方便一次看完整月。

### 月份切換
- 標題列可用年份、月份選單與左右箭頭切換月份。
- 點「今日」可跳回當月。
- **手機左右滑動**：往左滑切換到下個月，往右滑切換到上個月，跨年度會自動切換年份。

### 篩選
- 點篩選圖示可選開始月份與結束月份，選完立即查詢；整頁模式會顯示區間內所有月份。
- 可依班別（A/B/C/D）與時段（早班、中班、夜班、休假）篩選。
- 上方圖例可直接點擊：點時段只顯示該時段，再點一次取消。

### 假日自動更新
- 開啟頁面時自動從 jsDelivr CDN 讀取開源 TaiwanCalendar 的年度 JSON，標示國定假日、農曆節日（春節、端午、中秋等）、補假與補班日。
- 資料會快取在瀏覽器與 Service Worker，離線或 CDN 失敗時改用內建假日表，不影響班表。
- 假日資料來源：政府資料開放平臺（行政院人事行政總處辦公日曆表）。

### 點日期放大
- 在整頁月曆點任一天，會跳出視窗放大顯示日期、星期、完整假日名稱與各班班別。

### 匯出
- 點下載圖示可匯出班表，格式有 **JPG（預設）、PDF、CSV、ICS**。
- **ICS（匯入 Google 日曆）**：選 ICS 後選要匯入的班別（A/B/C/D，可多選，至少選一班；四班全選含休假時每天會有早／中／夜／休假各一筆）與班次時段（早班／中班／大夜，可單選或多選，預設三種全選；休假由「含休假」勾選控制），可勾選含休假、上班前 1 小時提醒，再匯出選擇月份、整年份或自訂日期區間（起訖日含當天、最多 5 年，畫面會先顯示預計筆數）；下載 .ics 後到 Google 日曆網頁版「設定 → 匯入與匯出 → 匯入」選擇檔案與目標日曆即可（Google 日曆手機 App 本身不能匯入檔案；手機可用瀏覽器開 calendar.google.com 並切換「電腦版網站」做同樣步驟，匯入後 App 會同步顯示）（建議先新增一個「排班表」日曆再匯入，方便日後整批刪除或更新）。早班 08:00–16:00、中班 16:00–隔日 00:00、夜班 00:00–08:00，休假為全天事件。
- **Android App 一鍵寫入**（v2.1.0 起）：在 App 內選 ICS、班別與日期區間後，點「載入手機日曆清單」並選擇目標日曆（選 Google 帳號的日曆會自動同步到 Google 日曆），再按「一鍵寫入手機日曆」；已存在的相同班次會自動跳過，不會重複匯入。
- 可匯出選擇月份或整年份；PDF 一個月一頁，JPG 年份為一張長圖。
- 匯出表格含班別欄框線與時段底色。

### 時段底圖與配色
- 早班（藍天）、中班（夕陽）、夜班（星空）、休假（草原）四種時段底圖，透明度約 50%，列表與整頁模式都有套用。
- 班別文字固定顏色（A 深藍、B 深紫、C 深綠、D 深紅），加上粗斜體、白色描邊與陰影，在底圖上清楚可見。

### 今日提示
- 今日的日期格以醒目標示；點圖例的「今日」會捲動到當日，並播放心跳動畫。

### PWA
- 使用 `vite-plugin-pwa` 產生 service worker 與 manifest，可安裝到手機或電腦桌面。
- 圖片採 CacheFirst 快取，離線可開啟。

## 本機開發

需要 Node.js。

```bash
npm install
npm run dev
```

開啟終端機顯示的網址（預設 http://localhost:3000）。

### 建置與預覽

```bash
npm run build
npm run preview
```

### 產生圖示（選用）

```bash
npm run generate-icons
```

會由大圖產生 `public/icon-192.png` 與 `public/icon-512.png`。

## 部署

推送到 `main` 分支後，GitHub Actions（`.github/workflows/deploy.yml`）會自動建置並部署到 GitHub Pages。

## 支援的部署平台

| 平台 | 網址 | 建置方式 | 路徑前綴 |
| --- | --- | --- | --- |
| GitHub Pages | https://m45801ch.github.io/Work-schedule-calendar/ | Actions 執行 `npm run build:pages` | `/Work-schedule-calendar/` |
| Vercel | https://work-schedule-calendar.vercel.app/ | `npm run build` | `/` |
| Netlify | https://zingy-malasada-02711a.netlify.app/ | `npm run build`（`netlify.toml`） | `/` |
| Android App | APK | `npm run android:sync` | `/` |

只有 GitHub Pages 需要用 `build:pages` 建置；其他平台用一般 `build` 即可，互不衝突。

## Android App

此專案以 Capacitor 包成 Android App，內含建置好的網頁，離線也能使用。

### 安裝

APK 檔位於 `builds/WorkScheduleCalendar-v2.0.0.apk`，傳到手機後點擊安裝（需允許安裝未知來源 App）。

### 簽章金鑰

- 金鑰檔：`android/keystore/work-schedule-release.keystore`
- 別名：`workschedule`
- 密碼與設定：`android/keystore.properties`

這把金鑰用來簽所有版本，所以要更新時不用重新安裝。請務必備份金鑰檔與密碼；金鑰遺失後，就無法再直接覆蓋更新。
金鑰與密碼不提交到 Git（已在 `android/.gitignore` 排除）。

若舊版 App 是用其他金鑰簽的，第一次改用這把金鑰時需先移除舊版一次。

### 重新建置 APK

```bash
npm run android:sync
cd android
./gradlew assembleRelease
```

或在 Windows 使用 `npm run android:apk`。
產出檔在 `android/app/build/outputs/apk/release/app-release.apk`。

發佈新版本時，請調整 `android/app/build.gradle` 的 `versionCode`（每次加 1）與 `versionName`。
