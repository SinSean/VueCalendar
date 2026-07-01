<script setup>
import dayjs from 'dayjs'
import { computed, ref } from 'vue'
import { onClickOutside, useEventListener } from '@vueuse/core'
import { useCalendarStore } from '@/stores/calendarStore'

const props = defineProps({
  monthDate: { type: Object, required: true },
  events: { type: Array, default: () => [] },
})

const store = useCalendarStore()

// 必須與 style="grid-auto-rows: 7rem" 的 7rem 換算一致（基準字型 16px）
const CELL_HEIGHT_PX = 112
// 格子上方留給日期數字的高度：margin(4) + padding(8) + h-6(24) = 36px
const DATE_HEADER_PX = 36
const EVENT_BAR_HEIGHT_PX = 20
const EVENT_BAR_GAP_PX = 2
// 每格最多顯示的垂直槽位數；超過此數的片段以「+X 項」指示器替代
const MAX_VISIBLE_SLOTS = 3

const gridContainerRef = ref(null)
const popoverRef = ref(null)

const gridStart = computed(() => props.monthDate.startOf('month').startOf('week'))

const calendarDays = computed(() => {
  const today = dayjs()
  return Array.from({ length: 42 }, (_, i) => {
    const date = gridStart.value.add(i, 'day')
    return {
      date,
      dateKey: date.format('YYYY-MM-DD'),
      isCurrentMonth: date.month() === props.monthDate.month(),
      isToday: date.isSame(today, 'day'),
    }
  })
})

// 計算所有事件的列分段並分配垂直槽位（含隱藏片段，用於溢出計算）
const eventSegments = computed(() => {
  const gs = gridStart.value
  const gridEnd = gs.add(41, 'day')
  const rawSegments = []

  for (const event of props.events) {
    const evStart = dayjs(event.start)
    const evEnd = dayjs(event.end)
    if (evEnd.isBefore(gs, 'day') || evStart.isAfter(gridEnd, 'day')) continue

    const clippedStart = evStart.isBefore(gs, 'day') ? gs : evStart
    const clippedEnd = evEnd.isAfter(gridEnd, 'day') ? gridEnd : evEnd
    const startDayIdx = clippedStart.diff(gs, 'day')
    const endDayIdx = clippedEnd.diff(gs, 'day')

    for (let row = Math.floor(startDayIdx / 7); row <= Math.floor(endDayIdx / 7); row++) {
      const segStartIdx = Math.max(startDayIdx, row * 7)
      const segEndIdx = Math.min(endDayIdx, row * 7 + 6)
      rawSegments.push({
        eventId: event.id,
        title: event.title,
        start: event.start,
        end: event.end,
        rowIndex: row,
        startColumn: segStartIdx - row * 7 + 1,
        spanLength: segEndIdx - segStartIdx + 1,
      })
    }
  }

  rawSegments.sort((a, b) =>
    a.rowIndex !== b.rowIndex ? a.rowIndex - b.rowIndex : a.startColumn - b.startColumn,
  )

  // rowSlotEnds[列][槽位] = 該槽位最後佔用的結束欄號；用於貪婪分配
  const rowSlotEnds = Array.from({ length: 6 }, () => [])
  return rawSegments.map((seg) => {
    const slots = rowSlotEnds[seg.rowIndex]
    const endCol = seg.startColumn + seg.spanLength - 1
    let slot = slots.findIndex((end) => end < seg.startColumn)
    if (slot === -1) {
      slot = slots.length
      slots.push(endCol)
    } else {
      slots[slot] = endCol
    }
    return { ...seg, verticalSlot: slot }
  })
})

// 僅渲染不超過最大槽位數的片段
const visibleSegments = computed(() =>
  eventSegments.value.filter((seg) => seg.verticalSlot < MAX_VISIBLE_SLOTS),
)

// 各格子的隱藏事件數量；用 Set 確保同一事件跨多天只計一次
const overflowCells = computed(() => {
  const hidden = new Map() // dayIdx -> Set<eventId>
  for (const seg of eventSegments.value) {
    if (seg.verticalSlot < MAX_VISIBLE_SLOTS) continue
    for (let i = 0; i < seg.spanLength; i++) {
      const dayIdx = seg.rowIndex * 7 + (seg.startColumn - 1) + i
      if (!hidden.has(dayIdx)) hidden.set(dayIdx, new Set())
      hidden.get(dayIdx).add(seg.eventId)
    }
  }
  return [...hidden.entries()]
    .map(([dayIdx, ids]) => ({
      dayIdx,
      count: ids.size,
      dateKey: calendarDays.value[dayIdx]?.dateKey,
    }))
    .filter((item) => item.dateKey)
})

// 各格子所有事件 ID（含可見與隱藏），供 Popover 列出完整清單
const allEventsByDate = computed(() => {
  const map = new Map()
  for (const seg of eventSegments.value) {
    for (let i = 0; i < seg.spanLength; i++) {
      const dayIdx = seg.rowIndex * 7 + (seg.startColumn - 1) + i
      const dateKey = calendarDays.value[dayIdx]?.dateKey
      if (!dateKey) continue
      if (!map.has(dateKey)) map.set(dateKey, new Set())
      map.get(dateKey).add(seg.eventId)
    }
  }
  return map
})

function segmentStyle(seg) {
  const top =
    seg.rowIndex * CELL_HEIGHT_PX +
    DATE_HEADER_PX +
    seg.verticalSlot * (EVENT_BAR_HEIGHT_PX + EVENT_BAR_GAP_PX)
  return {
    top: `${top}px`,
    left: `calc(${((seg.startColumn - 1) / 7) * 100}% + 4px)`,
    width: `calc(${(seg.spanLength / 7) * 100}% - 8px)`,
    height: `${EVENT_BAR_HEIGHT_PX}px`,
  }
}

function overflowBadgeStyle(dayIdx) {
  const row = Math.floor(dayIdx / 7)
  const col = dayIdx % 7
  return {
    position: 'absolute',
    // 距列頂底部留 22px，確保不超出格子下緣（格子視覺底 = row*112+108，22px 高度從 86px 開始）
    top: `${row * CELL_HEIGHT_PX + CELL_HEIGHT_PX - 22}px`,
    left: `calc(${(col / 7) * 100}% + 4px)`,
    width: `calc(${100 / 7}% - 8px)`,
  }
}

// Popover 狀態
const popover = ref(null)

function openPopover(e, dayIdx) {
  const day = calendarDays.value[dayIdx]

  // 再次點擊同一格子時切換關閉
  if (popover.value?.dateKey === day.dateKey) {
    closePopover()
    return
  }

  const eventIds = allEventsByDate.value.get(day.dateKey) ?? new Set()
  const rect = gridContainerRef.value.getBoundingClientRect()
  popover.value = {
    dateKey: day.dateKey,
    dateLabel: day.date.format('YYYY年M月D日'),
    events: props.events.filter((ev) => eventIds.has(ev.id)),
    x: rect.left + ((dayIdx % 7) + 0.5) * (rect.width / 7),
    y: rect.top + Math.floor(dayIdx / 7) * CELL_HEIGHT_PX,
  }
}

function closePopover() {
  popover.value = null
}

// 點擊 Popover 外部時關閉（@pointerdown.stop 在觸發按鈕上已阻止冒泡，避免與切換邏輯衝突）
onClickOutside(popoverRef, closePopover)
// Escape 鍵關閉 Popover
useEventListener(document, 'keydown', (e) => {
  if (e.key === 'Escape') closePopover()
})

// 拖曳相關
const dragOverKey = ref(null)

function calcDateFromPointer(e) {
  const rect = gridContainerRef.value.getBoundingClientRect()
  const col = Math.max(0, Math.min(6, Math.floor((e.clientX - rect.left) / (rect.width / 7))))
  const row = Math.max(0, Math.min(5, Math.floor((e.clientY - rect.top) / CELL_HEIGHT_PX)))
  return gridStart.value.add(row * 7 + col, 'day')
}

function startDrag(e, eventId, sourceDateStr) {
  e.dataTransfer.setData('text/plain', JSON.stringify({ id: eventId, sourceDate: sourceDateStr }))
}

function onBarDragStart(e, seg) {
  startDrag(e, seg.eventId, calcDateFromPointer(e).format('YYYY-MM-DD'))
}

function onPopoverBarDragStart(e, event) {
  // sourceDate 設為開啟 Popover 的那一天
  // 不在 dragstart 立即關閉 Popover，避免 DOM 節點被移除而中斷瀏覽器拖曳初始化
  // 改由 @dragend 在拖曳完整結束後關閉（無論成功或取消）
  startDrag(e, event.id, popover.value.dateKey)
}

function onBarDragOver(e) {
  dragOverKey.value = calcDateFromPointer(e).format('YYYY-MM-DD')
}

function onCellDragEnter(day) {
  dragOverKey.value = day.dateKey
}

function onContainerDragLeave(e) {
  if (!gridContainerRef.value?.contains(e.relatedTarget)) {
    dragOverKey.value = null
  }
}

function executeDrop(e, targetDate) {
  dragOverKey.value = null
  let payload
  try {
    payload = JSON.parse(e.dataTransfer.getData('text/plain'))
  } catch {
    return
  }
  const delta = targetDate.diff(dayjs(payload.sourceDate), 'day')
  const event = store.events.find((ev) => ev.id === payload.id)
  if (!event) return
  store.updateEventDates(
    payload.id,
    dayjs(event.start).add(delta, 'day').format('YYYY-MM-DD'),
    dayjs(event.end).add(delta, 'day').format('YYYY-MM-DD'),
  )
}

function onCellDrop(e, day) {
  executeDrop(e, day.date)
}

function onBarDrop(e) {
  executeDrop(e, calcDateFromPointer(e))
}
</script>

<template>
  <div
    ref="gridContainerRef"
    class="relative grid grid-cols-7 overflow-hidden"
    style="grid-auto-rows: 7rem"
    @dragleave="onContainerDragLeave"
  >
    <!-- 背景層：42 個日期格，負責顯示日期數字及接收拖放 -->
    <div
      v-for="day in calendarDays"
      :key="day.dateKey"
      class="m-1 flex flex-col overflow-hidden rounded-xl border border-slate-700/50 bg-slate-800/40 p-2 transition-all duration-200 hover:bg-slate-700/60"
      :class="{ 'border-2 border-blue-500': dragOverKey === day.dateKey }"
      @dragover.prevent
      @dragenter="onCellDragEnter(day)"
      @drop.prevent="onCellDrop($event, day)"
    >
      <span
        class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-sm"
        :class="[
          day.isToday
            ? 'bg-blue-600 text-white'
            : day.isCurrentMonth
              ? 'text-slate-200'
              : 'text-slate-500',
        ]"
      >
        {{ day.date.date() }}
      </span>
    </div>

    <!-- 事件層：可見橫跨長條 + 溢出指示器，以絕對定位覆蓋於背景層之上 -->
    <div class="pointer-events-none absolute inset-0">
      <!-- 可見事件長條（verticalSlot < MAX_VISIBLE_SLOTS） -->
      <div
        v-for="seg in visibleSegments"
        :key="`${seg.eventId}-${seg.rowIndex}`"
        class="pointer-events-auto absolute cursor-grab truncate rounded bg-emerald-700 px-1 text-xs leading-5 text-white active:cursor-grabbing"
        :style="segmentStyle(seg)"
        draggable="true"
        @dragstart="onBarDragStart($event, seg)"
        @dragover.prevent="onBarDragOver($event)"
        @drop.prevent="onBarDrop($event)"
      >
        {{ seg.title }}
      </div>

      <!-- 溢出指示器：顯示被隱藏的事件數量，z-10 確保蓋在事件長條之上 -->
      <div
        v-for="item in overflowCells"
        :key="`overflow-${item.dateKey}`"
        class="pointer-events-auto absolute z-10 flex justify-end pr-1"
        :style="overflowBadgeStyle(item.dayIdx)"
      >
        <button
          class="rounded px-1 text-xs text-slate-400 hover:bg-slate-700 hover:text-slate-200"
          @pointerdown.stop
          @click="openPopover($event, item.dayIdx)"
        >
          +{{ item.count }} 項
        </button>
      </div>
    </div>
  </div>

  <!-- Popover：Teleport 至 body 避免被 overflow-hidden 裁切，層級最高 -->
  <Teleport to="body">
    <div
      v-if="popover"
      ref="popoverRef"
      class="fixed z-50 w-52 rounded-xl border border-slate-600 bg-slate-800 p-3 shadow-xl"
      :style="{
        left: `${popover.x}px`,
        top: `${popover.y}px`,
        transform: 'translate(-50%, -100%) translateY(-8px)',
      }"
    >
      <div class="mb-2 border-b border-slate-600 pb-2 text-xs font-semibold text-slate-300">
        {{ popover.dateLabel }}
      </div>
      <div class="flex flex-col gap-1">
        <div
          v-for="event in popover.events"
          :key="event.id"
          draggable="true"
          class="cursor-grab truncate rounded bg-emerald-700 px-2 py-0.5 text-xs text-white active:cursor-grabbing"
          @dragstart="onPopoverBarDragStart($event, event)"
          @dragend="closePopover"
        >
          {{ event.title }}
        </div>
      </div>
    </div>
  </Teleport>
</template>
