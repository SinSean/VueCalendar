<script setup>
import dayjs from 'dayjs'
import { computed, ref } from 'vue'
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

const gridContainerRef = ref(null)

const gridStart = computed(() => props.monthDate.startOf('month').startOf('week'))

// 背景層：42 個日期格資料（不含事件）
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

// 事件層：計算每個事件在每週列中的橫跨片段，並分配垂直槽位避免重疊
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
    const startRow = Math.floor(startDayIdx / 7)
    const endRow = Math.floor(endDayIdx / 7)

    for (let row = startRow; row <= endRow; row++) {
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

  // 依列索引和起始欄位排序，確保貪婪槽位分配結果穩定
  rawSegments.sort((a, b) =>
    a.rowIndex !== b.rowIndex ? a.rowIndex - b.rowIndex : a.startColumn - b.startColumn,
  )

  // rowSlotEnds[列][槽位] = 該槽位最後佔用的結束欄號；用於尋找可用槽位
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

// 根據滑鼠座標換算出對應的格子日期
function calcDateFromPointer(e) {
  const rect = gridContainerRef.value.getBoundingClientRect()
  const col = Math.max(0, Math.min(6, Math.floor((e.clientX - rect.left) / (rect.width / 7))))
  const row = Math.max(0, Math.min(5, Math.floor((e.clientY - rect.top) / CELL_HEIGHT_PX)))
  return gridStart.value.add(row * 7 + col, 'day')
}

const dragOverKey = ref(null)

function onBarDragStart(e, seg) {
  const sourceDate = calcDateFromPointer(e)
  e.dataTransfer.setData(
    'text/plain',
    JSON.stringify({ id: seg.eventId, sourceDate: sourceDate.format('YYYY-MM-DD') }),
  )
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

    <!-- 事件層：橫跨長條，以絕對定位覆蓋於背景層之上 -->
    <div class="pointer-events-none absolute inset-0">
      <div
        v-for="seg in eventSegments"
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
    </div>
  </div>
</template>
