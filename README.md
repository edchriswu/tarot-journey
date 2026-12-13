# 歡迎來到角爸塔羅遊戲網站（arcana.jbtarot.com）

塔羅異世界的瀏覽器小遊戲。不用註冊、不用安裝，打開就能玩。

**從共同首頁進入：https://arcana.jbtarot.com/**（GitHub 鏡像：https://edchriswu.github.io/tarot-journey/）

| 遊戲 | 網址 | 說明 |
|---|---|---|
| 我來異世界可不想再成為塔羅師 | https://arcana.jbtarot.com/story/ | 視覺小說遊戲。跟著綾走過赤原、澄湖、風城、金穗谷，踏上愚人之旅；約 30 分鐘，可以分次走完。 |
| 來異世界找塔羅師 | https://arcana.jbtarot.com/ （共同首頁的「大眾占卜」） | 帶一個問題來，讓綾為你抽三張牌。 |

- 進度、暱稱、問題和心得只存在你自己的瀏覽器裡，不會傳到任何伺服器。
- 為了改進遊戲，遊戲會匿名記錄你怎麼玩：一個隨機的玩家編號、按了哪些按鈕、看到哪一頁、在哪裡離開，傳到作者自己的 Google 試算表。紀錄裡沒有名字、聯絡方式，也沒有你打的暱稱或問題。不想被記錄，可以在遊戲的「隱私說明」按「不要傳送我的遊玩紀錄」。
- 字型和程式都放在這個網站裡；只有上面的遊玩紀錄和回饋表單會連到 Google。

## 角爸塔羅的工具與課程（2026-12-13 從 jbtarot.com 併進來）

jbtarot.com 已改成整站轉址到這裡（路徑照舊，例如 jbtarot.com/universe/ → arcana.jbtarot.com/universe/）。

- 首頁三款遊戲下方：塔羅工具、塔羅課程、文章、聯絡方式——文字和連結在 `index.html` 的 `TAROT` 設定。
- `universe/`（塔羅宇宙）、`liunian/`（流年查詢）、`handout/`（互動講義）：直接放在這裡的靜態網頁。
- `course/`、`posts/`、`about/`、`community/`、`privacy/`、`terms/`、`_astro/`、`images/`、`js/`：由 edchriswu/chingtarot 的 Astro 原始碼產生。要改這些頁的文字，改 chingtarot 的 `src/`，執行 `npx astro build --config astro.static.mjs`，再把 `dist/` 裡這幾個資料夾複製過來。

## 檔案結構

- `index.html`、`data.js`、`data/`、`img/`：共同首頁與《來異世界找塔羅師》
- `story/`：《我來異世界可不想再成為塔羅師》（v1.59）；人物立繪放在 `story/img/sprite/`，檔名對照見該資料夾的 README
- `fonts/`、`lib/`：兩款遊戲共用的字型與 QR code 產生程式

## 圖片與字型

- 塔羅牌面：Pamela Colman Smith 繪、A. E. Waite 設計，1909 年 Rider 版，公有領域（掃描來源：Wikimedia Commons）。
- 區域封面、人物肖像、人物立繪：作者自製。
- 字型：芫荽（Iansui）、思源宋體（Noto Serif TC）、Great Vibes、Alex Brush，皆為 SIL Open Font License。
- QR code 產生程式：qrcode-generator（Kazuhiko Arase，MIT License）。

## 著作權

劇本、人物與場景美術、解牌說法（`data/case-options.js`、`data.js`）由作者創作，保留所有權利。歡迎遊玩與分享網址；未經同意，請勿轉載、擷取內容，或用於其他遊戲、資料庫、程式或 AI 訓練。上面列出的公有領域牌面與開放授權字型、程式不在此限。
