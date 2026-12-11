# UML Behavioral Diagram Studio — Stage 2 三圖合一整合編輯器

本專案為 **Combined Task 2 — Stage 2** 整合成果，以 **Groups M&N State Machine Diagram**（React 19 + TypeScript + Vite）作為單一應用程式基底，原生整合 **Groups J&K Sequence Diagram** 與 **Groups Q&T Activity Diagram**，在同一套介面中提供三種 UML 2.5 行為圖的專業繪圖、自動排版、動態互動編輯與存檔還原能力。

---

## 核心功能一覽

### 統一外殼與共用功能
- **三圖即時切換（零 `<iframe>`）**：頂部頁籤隨時切換 **State Machine**、**Sequence**、**Activity**，保留未儲存編輯與視角，並隔離鍵盤快捷鍵（`Delete`、`Escape`、`Ctrl+Z`、`Ctrl+S` 只作用於目前分頁）。
- **全域 Smart Open（`Open File (Smart)`）**：在頂部直接開啟任意 `.json` 或 `.smd.json`，自動依 `format` 標頭或結構特徵辨識圖種、自動切換至對應分頁並載入。
- **一致操作體驗**：三種圖表皆支援瀏覽器 `Save to Browser` / `開啟瀏覽器存檔`、`Open JSON`、`Save JSON`（三圖統一支援 `Ctrl+S` / `Cmd+S` 直接下載目前分頁 JSON）、`Export SVG`、`Auto Layout` 以及縮放（`−` / `%` / `+` / `Fit to View`）。
- **Process Algebra 基礎預留**：統一存檔 `format`/`version` 標頭，並於節點／訊息保留 `interaction` 欄位與文件層級 `meta.source`。

### 三種圖表工作區
1. **State Machine Diagram（Groups M&N）**：
   - 8 組內建範例（含 Group M 演算法基準與 Group N UML 2.5 範例）、LR/TB 雙向 Sugiyama 排版。
   - 支援 14 種 UML 元件（含 10 種偽狀態）、複合狀態、正交並行區域、右鍵收合／展開、右側 Inspector 屬性編輯與非阻斷 UML 2.5.1 即時診斷。
2. **Sequence Diagram（Groups J&K 最新版 `ce23186`）**：
   - 7 組內建範例（含 Auto-Ordering、UML 2.5.1 Full Showcase、Login & Retry、Six-Lifeline Editing Demo 及 3 組 `Pretty / ...` 範例）。
   - 完整 UML 2.5.1 渲染（對齊老師指定 J 組 `29f137e` 實心／開口箭頭與 `25×10` 五角形標籤幾何、8 種訊息箭頭、Actor / 立體型別生命線、Activation、12 種 Combined Fragment、可拖曳 `6 4` 虛線 Operand 分隔線與 Guard、`Ref`、`encloseChildren` 巢狀框自動包覆與寬標題／文字零重疊排版），支援 Pretty Sequence JSON 匯入、直接滑鼠滾輪縮放（含空白處拖曳平移）與 `Fit to View`。
3. **Activity Diagram（Groups Q&T 最新版 `3813259`）**：
   - 34 組內建範例（4 組圖資料＋30 組程序代數範例）與隨機圖產生器。
   - 支援泳道感知 Sugiyama 智慧排版與 PrettyAD 結構化排版、17 種 UML 節點符號、Pin、可中斷／結構化區域、註解、程序代數對話框、Undo/Redo 與 JSON/SVG/PNG 匯出。
   - **階層子活動 Subactivity（Group I&P，`julie0128ni/activity_diagram_IP` @ `16ab261`）**：右鍵節點 **Create Subactivity Rooted Here**；右鍵虛線框 **Create Enclosing / Nested Subactivity**、**Modify Subactivity**（橘＝可移除、綠＝可加入、藍＝必須保留，右鍵 **Accept / Reject Update** 或 Esc）、**Remove Subactivity**（保留節點）。驗證單一入口、Fork/Join 不可被切開、巢狀不可部分重疊；破壞子活動的一般編輯會被擋下並還原。子活動存在同一份 Activity JSON 的 `hierarchies` 欄位，與 Undo/Redo、Save to Browser、Save JSON（Ctrl+S）、Smart Open、Export SVG/PNG 共用。範例選單內有「子活動 Subactivity 示範（三層巢狀）」。

### Block Definition Diagram（Groups M&N）
第四個分頁是一張空白畫布，用來手動繪製 SysML 區塊定義圖：
- **區塊**：雙擊空白處，或按 `+ Block` 後點畫布。類型有 `«block»`、`«interfaceBlock»`、`«constraint»`、`«valueType»`，可在右側填寫 `parts`、`values`、`operations`、`constraints`。
- **關係**：選擇組合、聚合、關聯、繼承或相依，按 `+ 關係` 後依序點兩個區塊（組合／聚合先點「整體」，繼承先點「子」區塊）；可填名稱與兩端多重性。
- 拖曳移動、滾輪縮放、`Delete` 刪除、`Ctrl+Z` / `Ctrl+Y` 復原重做；支援瀏覽器存檔、JSON 開啟／儲存與 SVG 匯出。
- 目前不含自動排版與 Process Algebra。

---

## 快速開始（本機啟動）

### 環境需求
- **Node.js 18+**（附 `npm`）
- **Python 3**（僅執行全量檢核腳本 `scripts/run_checks.py` 時需要）

### 安裝與啟動
```bash
git clone https://github.com/ATOMIC-138/UML-Behavioral-Diagram-Stage2.git
cd UML-Behavioral-Diagram-Stage2
npm install
npm run dev
```
啟動後開啟終端機顯示的網址（預設 `http://localhost:5173/`）即可使用。

### 測試與建置指令
```bash
# TypeScript 型別檢查
npm run typecheck

# 自動化單元與整合測試（23 測試檔 / 249 項測試，含 Group I&P 子活動 28 項）
npm test

# 正式環境打包（輸出至 dist/）與本機預覽
npm run build
npm run preview

# 一鍵執行全部檢核（typecheck + test + build）
py scripts/run_checks.py
```

---

## Smart Open 支援檔案格式

| 圖表類型 | 支援的 JSON 格式 |
| :--- | :--- |
| **State Machine** | 本系統匯出 JSON（`format: "state-machine-diagram"` / `schemaVersion: "1.0" | "1.1"`）、Group M 外部邏輯圖 JSON、Group N `*.smd.json`（`0.1.0-draft`） |
| **Sequence** | 本系統匯出 JSON（`format: "sequence-diagram"`）、J&K `LayoutModel` / `RawDiagram` JSON、Pretty Sequence（`algebra` + `model.participants`）JSON |
| **Activity** | Q&T 存檔 JSON（`format: "activity-diagram-layout"` v1 / v2，可含 Group I&P `hierarchies`）、一般泳道活動圖 JSON（連線 `kind` 或 `type: "objectFlow"`）、PrettyAD Diagram Model JSON |
| **Block Definition** | 本系統匯出 JSON（`format: "block-definition-diagram"`） |

---

## 部署至 Vercel

專案已包含 [vercel.json](vercel.json)，可直接於 [Vercel](https://vercel.com/) 匯入本 GitHub 儲存庫並使用預設設定（Build Command: `npm run build`、Output Directory: `dist`）一鍵部署。

---

## 專案目錄結構

```text
UML-Behavioral-Diagram-Stage2/
├── index.html                          # 單頁應用入口
├── vercel.json                         # Vercel 靜態部署設定
├── INTEGRATION_REPORT.md               # Stage 2 整合架構、驗證數據與遺留項目報告
├── public/
│   └── activity-lib/                   # Groups Q&T Activity 引擎（PrettyAD + Sugiyama + 作用域化 editor）
├── fixtures/                           # State Machine 8 組內建範例（.json / .smd.json）
├── src/
│   ├── App.tsx                         # Stage 2 統一外殼（三頁籤切換 + 全域 Smart Open）
│   ├── shared/                         # 三圖共通契約（diagramContract.ts、download.ts）
│   ├── ui/                             # StateMachineWorkspace、SequenceWorkspace、ActivityWorkspace 等
│   ├── model/ & layout/ & editor/      # Groups M&N State Machine 核心引擎
│   ├── sequence/                       # Groups J&K Sequence 最新引擎（含 pretty/ 與 nesting.js）
│   ├── bdd/                            # Groups M&N Block Definition Diagram（資料、繪圖、存檔）
│   └── activity/                       # Activity 腳本單例載入器（loadActivityEngine.ts）
└── tests/                              # 22 組自動化測試（含 Stage 1 回歸 + Stage 2 整合、J 組幾何與靜態腳本語法驗證）
```

詳細整合架構與尚未涵蓋之未來擴充項目請見 [INTEGRATION_REPORT.md](INTEGRATION_REPORT.md)。
