# VueCalendar 框架與架構文件

## 技術棧

| 類別 | 套件 | 版本 |
|------|------|------|
| 前端框架 | Vue 3 (Composition API + `<script setup>`) | ^3.5.38 |
| 建置工具 | Vite | ^8.0.16 |
| 狀態管理 | Pinia (Setup Store 語法) | ^3.0.4 |
| 路由 | Vue Router | ^5.1.0 |
| CSS 框架 | Tailwind CSS v4 (via `@tailwindcss/vite`) | ^4.3.1 |
| 日期處理 | Day.js + `isBetween` plugin | ^1.11.21 |
| 工具函式 | @vueuse/core (`useIntersectionObserver`) | ^14.3.0 |
| Linter | oxlint + ESLint + Prettier | — |

---

## 目錄結構

```
my-vue/
├── index.html
├── vite.config.js
├── src/
│   ├── main.js                         # 應用程式入口；掛載 Pinia、Router、dayjs plugins
│   ├── App.vue                         # 根元件，僅包含 <RouterView>
│   ├── router/
│   │   └── index.js                    # 路由定義（/ → HomeView, /about → AboutView）
│   ├── stores/
│   │   ├── counter.js                  # Pinia 預設範例（未使用）
│   │   └── calendarStore.js            # 日曆事件狀態與樂觀更新邏輯
│   ├── views/
│   │   ├── HomeView.vue                # 主頁面；月份導航控制 + 錯誤通知
│   │   └── AboutView.vue               # 靜態說明頁（lazy-loaded）
│   └── components/
│       ├── CalendarGrid.vue            # 無限捲動容器 + 拖曳時自動捲動
│       ├── CalendarMonthBlock.vue      # 單月虛擬化容器（延遲渲染）
│       └── CalendarMonthGrid.vue       # 6×7 日期格 + 橫跨事件長條
```

---

## 元件層級

```
HomeView.vue
│  持有月份導航狀態（displayedMonth）
│  讀取 calendarStore.events
│  顯示錯誤通知（store.errorMessage）
│
└── CalendarGrid.vue
    │  無限捲動（IntersectionObserver 哨兵）
    │  偵測當前可見月份（activeMonthKey）
    │  拖曳時邊緣自動捲動（requestAnimationFrame 迴圈）
    │  暴露 jumpToDate() 供父元件呼叫
    │
    └── CalendarMonthBlock.vue（× N 個月份）
        │  保留固定高度佔位（712px）
        │  透過 IntersectionObserver 延遲渲染（rootMargin: ±800px）
        │  暴露 blockEl 供 CalendarGrid 取得捲動目標
        │
        └── CalendarMonthGrid.vue
            │  背景層：42 個日期格（顯示日期數字 + 接收 drop）
            └── 事件層：橫跨長條（absolute 定位，覆蓋於背景層之上）
```

---

## 狀態管理（calendarStore.js）

### 狀態

| 名稱 | 型別 | 說明 |
|------|------|------|
| `events` | `Ref<Event[]>` | 所有日曆事件 |
| `errorMessage` | `Ref<string \| null>` | API 失敗時的錯誤通知文字 |

### 事件資料結構

```js
{
  id: Number,
  title: String,
  start: 'YYYY-MM-DD',  // 開始日期
  end: 'YYYY-MM-DD',    // 結束日期（單日事件 start === end）
}
```

### 動作

**`updateEventDates(eventId, newStart, newEnd)`**

樂觀更新流程：
1. 備份當前 `events` 快照
2. 立即更新本地狀態（畫面即時反應）
3. `setTimeout 1000ms` 模擬後端 API
4. `Math.random() < 0.15` → 15% 機率模擬失敗
   - 失敗：還原快照、寫入 `errorMessage`、3 秒後自動清除

---

## 核心設計

### 1. 無限捲動

`CalendarGrid` 在滾動容器的頭尾各放一個 1px 的哨兵元素（`topSentinel` / `bottomSentinel`）。`useIntersectionObserver` 偵測哨兵進入視窗時：
- 底部哨兵觸發 → 向陣列尾端 push 一個月份
- 頂部哨兵觸發 → 向陣列頭部 unshift 一個月份，並補正 `scrollTop` 防止畫面跳動

### 2. 虛擬化渲染

`CalendarMonthBlock` 預留固定高度（`712px = 40px 標題 + 6 × 112px 週列`），只有當月份區塊進入 viewport ±800px 範圍時才掛載 `CalendarMonthGrid`，減少 DOM 節點數。

### 3. 橫跨事件長條演算法

`CalendarMonthGrid` 將事件按週列切割後，執行兩個步驟：

**切割（Segmentation）**：每個事件依週行分割成 1 至多個片段，計算片段的 `startColumn`（1–7）與 `spanLength`。

**槽位分配（Slot Assignment）**：將同一週列的片段依 `startColumn` 排序，用貪婪法為每個片段尋找垂直上最低的可用槽位（`verticalSlot`），避免長條重疊。

**定位**：
```
top  = rowIndex × 112px + 36px（標題高度）+ verticalSlot × 22px
left = (startColumn - 1) / 7 × 100% + 4px
width = spanLength / 7 × 100% - 8px
```

### 4. 拖曳平移（Delta 機制）

拖曳長條時：
- `@dragstart`：以滑鼠座標反算點擊的格子日期作為 `sourceDate`，連同 `eventId` 存入 `dataTransfer`
- `@drop`：取得 `targetDate`，計算 `delta = targetDate - sourceDate`
- 呼叫 `store.updateEventDates(id, start + delta, end + delta)` → 整條事件平移，保留跨度

### 5. 拖曳時自動捲動

`CalendarGrid` 在滾動容器上監聽 `@dragover`，若滑鼠距容器頂/底 < 100px：
- 啟動 `requestAnimationFrame` 遞迴迴圈，每幀移動 8px
- 滑鼠離開容器（`@dragleave`）或拖曳結束（`document dragend`）時停止迴圈
- 與哨兵 `IntersectionObserver` 邏輯互不干擾

### 6. 溢出處理與 Popover

**最大可見槽位（`MAX_VISIBLE_SLOTS = 3`）**：`eventSegments` 計算出所有片段含 `verticalSlot`；`visibleSegments` 過濾只保留 `verticalSlot < 3` 的片段實際渲染。

**溢出計算（`overflowCells`）**：遍歷所有 `verticalSlot >= 3` 的片段，對其覆蓋的每個日期格以 `Set<eventId>` 去重計數，輸出 `{ dayIdx, count, dateKey }[]`。

**`+X 項` 指示器**：位於事件層（`z-10` 確保在事件長條之上），以絕對定位放在格子下緣（`top = row × 112 + 90px`）。`@pointerdown.stop` 阻止事件冒泡，避免 `onClickOutside` 在點擊時誤觸發，確保切換開關邏輯正確。

**Popover**：
- 狀態：`popover: { dateKey, dateLabel, events, x, y } | null`
- 定位：`position: fixed`，位於格子上方水平置中（`transform: translate(-50%, -100%)`）
- `<Teleport to="body">` 避免被 `overflow-hidden` 裁切
- 關閉時機：`onClickOutside`（`@vueuse/core`）、`Escape` 鍵（`useEventListener`）、再次點擊同格子（切換）
- Popover 內事件保持 `draggable="true"`；`@dragstart` 只寫入 `dataTransfer`（`sourceDate = popover.dateKey`），**不**立即關閉 Popover，避免 DOM 節點被移除而中斷瀏覽器拖曳初始化；改由 `@dragend` 在拖曳完整結束後（無論成功或取消）關閉 Popover
