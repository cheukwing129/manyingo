# Manyingo 教師權限設定

公開入口為 [教師分析](https://manyingo.pages.dev/teacher)。本站使用 Firebase 專案 `manjingo-95d9a`，請留意專案名稱和網址的拼法不同。每位獲授權的教師均可看全站匿名彙總，請先核實教師身份。現階段沒有按班別分隔。

## 一、取得自己的 UID

1. 用獨立 Chrome 或 Safari 開啟教師分析，按「Google 教師登入」，選擇要授權的 Google 帳戶。
2. 首次登入後應看到電郵、UID 和「此帳戶尚未獲授權」。保留分頁，複製 UID 及電郵。若第一次彈出視窗被擋，允許此網站彈窗後再試。
3. 管理員可在 [Firebase Authentication 的 Users](https://console.firebase.google.com/project/manjingo-95d9a/authentication/users) 搜尋該電郵，核對 User UID 和 Google 供應商。請勿使用學生匿名帳戶的 UID 或 Google 的帳戶編號。

## 二、管理員在 Firebase 設定名單

1. 開啟 [Firestore Data](https://console.firebase.google.com/project/manjingo-95d9a/firestore/databases/-default-/data)，選取 `(default)` 資料庫。
2. 在最左一欄按 Add collection 或 Start collection，建立根集合 `teacherAccess`。若已有此集合，進入後按 Add document。不要建在 users 下。
3. Document ID 直接填入該教師的 UID，保留大小寫，不使用 Auto ID。已有同一文件時請先核對內容，僅編輯下列欄位。

| Field | Type | Value |
|---|---|---|
| email | string | 第一步顯示的完整 Google 電郵 |
| enabled | boolean | true |

4. 按 Save。文件位置應為 `teacherAccess/該教師的UID`。切回網站按「重新驗證」。如曾重新整理，重新按「Google 教師登入」。
5. 看到「教師權限已確認」後，先選最近 1 天並按「讀取全站統計」。若出現沒有達標題目的訊息，代表查詢成功，可改試 7、30 或 60 天。每個題號和版本最少須有 10 個帳戶，重做配對另需 10 個。舊資料留在版本不明分組。常見錯項只顯示現版且至少有 3 人選過的項目。

## 三、僅在提示缺少索引時處理

1. 在 Firestore Database → Indexes → Single field 找尋集合群組 `answerLogs` 的欄位 `answeredAt`。已有此欄位的自訂設定時編輯原項。
2. 若沒有，按 Add exemption，Collection ID 填 `answerLogs`，Field path 填 `answeredAt`。選 Collection group 範圍，按 Next，啟用 Ascending。保留原有 Collection 範圍及其他索引設定。請勿停用所有索引。
3. 儲存並等候索引完成，再回教師頁重新讀取。若 Firebase 介面不同，可在 [Google Cloud Firestore 索引](https://console.cloud.google.com/firestore/databases/-default-/indexes?project=manjingo-95d9a) 查看單欄索引。目標是 `answerLogs / answeredAt / Collection group / Ascending`。
4. 超過 5,000 筆時請縮短期間。連 1 天也超過時，改用[離線報告](teacher-analysis-20261226.md)。每次未命中快取的查詢最多查 5,001 筆，會產生 Firestore 讀取用量。彙總結果按期間在同一伺服器執行個體快取最多 5 分鐘，每次仍先重新讀取教師權限。

## 四、只有登入有問題才檢查

- Google 未啟用時，前往 [Authentication](https://console.firebase.google.com/project/manjingo-95d9a/authentication/providers) → Sign-in method → Google，啟用並選擇支援電郵，再儲存。
- 若見 unauthorized-domain，檢查 Authentication → Settings → Authorized domains 有沒有 `manyingo.pages.dev`。填網域時不加 https 或路徑。
- 若見 redirect_uri_mismatch，在 [Google Auth Platform → Clients](https://console.cloud.google.com/auth/clients?project=manjingo-95d9a) 選 Firebase Google 登入正在用的 Web client，核對 Authorized redirect URIs 包含 `https://manyingo.pages.dev/__/auth/handler`。保留舊網址，毋須重建 OAuth client。
- 不需另設 GitHub Secrets、Cloudflare 變數或建立服務帳戶。不要向教師分發私鑰，也不要把 teacherAccess 或 answerLogs 改成公開讀寫。

## 五、收回授權及驗收

把指定文件的 enabled 改成布林值 false，儲存後再次查詢應遭拒。已載入的報告不會遙距消失，共用裝置請按「登出」。再次授權時才改回 true。教師登入只在當前頁面記憶體保留，不會取代學生登入。關閉頁面不會登出整個 Google 帳戶。

以 ce42b57 為基準。已測試未授權、缺少已驗證電郵、權限變更、快取、索引錯誤、樣本不足、資料上限及模擬登入登出。實際 Google 授權及資料庫查詢需用指定帳戶完成上述設定後驗收。
