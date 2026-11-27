# 正義：一場思辨之旅｜3D知識星球互動觀星儀

以哈佛大學政治哲學教授**麥可・桑德爾（Michael J. Sandel）**經典著作《正義：一場思辨之旅》（*Justice: What's the Right Thing to Do?*）全書 **10 個單元**為核心，運用 **Three.js** 即時 3D 幾何雕塑與 **Tone.js** 天球和聲合成技術打造的互動哲學教學網站。支援完整 **RWD 響應式跨裝置操控**與 **PWA 漸進式網頁應用程式（離線瀏覽／安裝至主畫面）**。

---

## 專案特色

### 1. Three.js 實際 3D 星系幾何模型與多層次光源
- **思辨母星與黃銅渾天儀核心**：中心母星繪有程序化經緯地形紋理，外環三層反向運轉的古典渾天儀環（`TorusGeometry`）與北極立體「正義天秤」冠冕，點擊即可開啟**全書總覽與個人正義羅盤**。
- **10 顆專屬 3D 雕塑知識星球**：依全書三大哲學軸線——**福祉軸（琥珀金）**、**自由軸（天球青）**、**美德軸（赤陶紅）**——分佈於傾斜軌道公轉，每顆星球皆以專屬 3D 幾何結構詮釋該章核心思想。
- **真實立體光影與星芒後製**：結合 `HemisphereLight`、中心母星 `PointLight`、冷暖雙向輪廓 `DirectionalLight` 與 `UnrealBloomPass` 微光暈。

### 2. 跨裝置 RWD 響應式操控與一鍵「回到全景」
- **桌面電腦**：滑鼠左鍵拖曳旋轉、滾輪縮放、右鍵平移；懸停星球觸發星塵微音，點擊平滑飛行聚焦，教學面板停靠於右側。
- **手機與平板（直向／橫向自適應）**：
  - 3D 畫布支援**單指拖曳旋轉**、**雙指捏合縮放**與輕觸選取星球。
  - **手機直向模式**：教學抽屜自動轉為底部滑出面板，並附有頂部拖曳／點擊把手，可切換「展開閱讀」與「收合預覽（同時檢視上方 3D 星球）」。
  - **手機橫向模式**：自動切換為右側緊湊面板，避免遮蔽星體視野，並支援全機型安全區域（`safe-area-inset`）與動態視窗高度（`100dvh`）。
- **回到全景按鈕**：頂部常駐「**回到全景**」按鈕（桌面亦支援 `Esc` 鍵），一鍵將鏡頭與視線目標平滑飛回全星系俯瞰視角。

### 3. 互動教學三部曲與 Tone.js 天球和聲
- **核心講堂**：整理各章核心論證、經典真實案例與哲學家名言。
- **思辨困境**：重現桑德爾課堂兩難情境，選擇立場後即時獲得「**桑德爾的蘇格拉底式追問**」，並動態更新個人三軸正義思辨光譜。
- **概念檢核**：隨堂單選題測驗與詳解，探索進度與作答紀錄自動儲存於瀏覽器 `localStorage`。
- **Tone.js 互動音訊**：內建 `PolySynth` 宇宙環境音墊與 `FMSynth` 星球專屬和弦，依三大哲學軸線呈現不同泛音音色。

### 4. PWA 離線快取與桌面／手機安裝
- 內建 `manifest.json`、向量與多尺寸 PNG 圖示（含 Android `maskable` 與 iOS `apple-touch-icon`）及 `sw.js` Service Worker。
- 採用 App Shell 預快取搭配 CDN 執行期快取策略，首次連線載入後即可支援**離線開啟與互動**，並可透過頂部「**安裝 App**」按鈕安裝為獨立視窗應用程式。

---

## 10 個單元與 3D 星球幾何對照表

| 單元 | 章節名稱 | 哲學主軸 | 代表哲學家 | 3D 星球幾何雕塑設計 |
| :---: | :--- | :---: | :--- | :--- |
| **01** | 福祉、自由、美德（三個出發點） | 福祉軸 | 桑德爾 | 三色交錯軌道環繞啟明星 |
| **02** | 最多數人的最大幸福（功利主義） | 福祉軸 | 邊沁、彌爾 | 多面琥珀核心＋多數幸福微衛星群對照單一暗影衛星 |
| **03** | 我身我命歸我有（自由至上主義） | 自由軸 | 諾齊克、海耶克 | 八面體晶稜核心＋自我所有權防護晶格籠 |
| **04** | 募兵制與代理孕母（市場的角色） | 自由軸 | 亞當・斯密、桑德爾 | 雙子伴星繞共同質心旋轉＋黃金交易環 |
| **05** | 人權是普世價值（康德的自由主義） | 自由軸 | 康德 | 柏拉圖正十二面體純粹理性晶體＋正交定言令式光環 |
| **06** | 為底層爭平等（羅爾斯的自由主義） | 自由軸 | 羅爾斯 | 內層核心外覆半透明雙層「無知之幕」網殼 |
| **07** | 特定族群的大學門檻（優惠待遇） | 自由軸 | 德沃金、桑德爾 | 子午拱門環＋六角階梯座 |
| **08** | 適才適性適本質（亞里士多德） | 美德軸 | 亞里士多德 | 赤陶星體纏繞黃金比例螺旋上升笛音軌跡 |
| **09** | 有歸屬就有責任（社群主義） | 美德軸 | 麥金泰爾、桑德爾 | `TorusKnot` 連理紐帶結環抱星球 |
| **10** | 從美德到共善（重建公民意識） | 美德軸 | 桑德爾 | 十二列柱公民廣場（Agora）冠冕星 |

---

## 專案目錄結構（GitHub 完整架構）

```text
justice-3d-planet/
├── index.html                        # 網站首頁（含 Three.js Import Map、RWD 結構與 PWA 標籤）
├── manifest.json                     # PWA Web App Manifest 設定檔
├── sw.js                             # PWA Service Worker（App Shell 與 CDN 離線快取）
├── .nojekyll                         # GitHub Pages 停用 Jekyll 編譯標記
├── .gitignore                        # Git 忽略清單
├── README.md                         # 專案說明與部署指南
├── css/
│   └── planet-ui.css                 # 觀星儀設計系統與全斷點 RWD 響應式樣式表
├── js/
│   ├── chapters-data.js              # 10 個單元完整教學講義、思辨困境與題庫資料
│   ├── sound-engine.js               # Tone.js 天球和聲與互動音效合成引擎
│   ├── scene-3d.js                   # Three.js 3D 星球模型、光源、觸控／滑鼠鏡頭控制
│   ├── app.js                        # 教學介面互動邏輯、個人正義羅盤與狀態儲存
│   └── pwa.js                        # Service Worker 註冊、安裝提示與版本更新通知
└── assets/
    └── icons/
        ├── icon.svg                  # 可縮放天球正義天秤向量圖示
        ├── favicon-32.png            # 32x32 網頁頁籤圖示
        ├── apple-touch-icon.png      # 180x180 iOS 加入主畫面圖示
        ├── icon-192.png              # 192x192 PWA 標準圖示
        ├── icon-512.png              # 512x512 PWA 高解析啟動圖示
        └── icon-maskable-512.png     # 512x512 Android 自動裁切安全區圖示
```

---

## 本機執行方式

### 方式一：本機 HTTP 伺服器（推薦，可完整測試 PWA 與 Service Worker）
於專案根目錄啟動任一靜態伺服器：

```bash
# 使用 Python 3
python -m http.server 8080

# 或使用 Node.js npx
npx serve -l 8080 .
```
接著開啟瀏覽器前往 `http://localhost:8080` 即可體驗完整 3D 互動與 PWA 安裝功能。

### 方式二：直接開啟檔案
直接雙擊 `index.html` 亦可正常載入 3D 星系與音訊互動（瀏覽器於 `file://` 協定下會自動略過 Service Worker 註冊且不影響操作）。

---

## 上傳 GitHub 與開啟 GitHub Pages 部署步驟

1. **在 GitHub 建立新儲存庫（Repository）**，例如命名為 `justice-3d-planet`。
2. **於專案資料夾初始化 Git 並推送檔案**：

```bash
cd justice-3d-planet
git init
git add .
git commit -m "feat: Justice 10-unit 3D Knowledge Planet with RWD and PWA"
git branch -M main
git remote add origin https://github.com/<你的GitHub帳號>/justice-3d-planet.git
git push -u origin main
```

3. **啟用 GitHub Pages（HTTPS 環境自動支援 PWA 安裝）**：
   - 進入 GitHub 儲存庫的 **Settings** > **Pages**。
   - 在 **Build and deployment** 下方的 **Source** 選擇 `Deploy from a branch`。
   - **Branch** 選擇 `main` 與 `/(root)`，點擊 **Save**。
   - 等待約 1 分鐘後，即可透過 `https://<你的GitHub帳號>.github.io/justice-3d-planet/` 在電腦與手機瀏覽器開啟並安裝為 PWA 應用程式。

---

## 技術規格與授權說明
- **3D 渲染引擎**：[Three.js r160](https://threejs.org/) (`WebGLRenderer`, `OrbitControls`, `UnrealBloomPass`)
- **即時合成音訊**：[Tone.js v14](https://tonejs.github.io/) (`PolySynth`, `FMSynth`, `Reverb`, `FeedbackDelay`)
- **內容致敬與教學用途**：本專案章節架構與思辨案例取材自 Michael J. Sandel《正義：一場思辨之旅》（*Justice: What's the Right Thing to Do?*），僅供哲學思辨教學與互動網頁技術展示使用。
