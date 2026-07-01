<script setup>
import { ref, nextTick, onMounted, onUnmounted } from 'vue'
import dayjs from 'dayjs'
import { useIntersectionObserver } from '@vueuse/core'
import CalendarMonthBlock from './CalendarMonthBlock.vue'

const props = defineProps({
  events: { type: Array, default: () => [] },
  initialDate: { type: Object, default: () => dayjs() },
})

const emit = defineEmits(['active-month-change'])

const MONTHS_BEFORE = 3
const MONTHS_AFTER = 3
const weekdayLabels = ['日', '一', '二', '三', '四', '五', '六']

function monthKey(date) {
  return date.format('YYYY-MM')
}

function buildMonthRange(center, before, after) {
  const start = center.startOf('month').subtract(before, 'month')
  return Array.from({ length: before + after + 1 }, (_, index) => {
    const date = start.add(index, 'month')
    return { key: monthKey(date), date }
  })
}

const months = ref(buildMonthRange(props.initialDate, MONTHS_BEFORE, MONTHS_AFTER))
const activeMonthKey = ref(months.value[MONTHS_BEFORE].key)

const scrollContainer = ref(null)
const topSentinel = ref(null)
const bottomSentinel = ref(null)
const blockRefs = new Map()

function setBlockRef(key, component) {
  if (component) blockRefs.set(key, component)
  else blockRefs.delete(key)
}

function getBlockEl(key) {
  return blockRefs.get(key)?.blockEl
}

useIntersectionObserver(
  bottomSentinel,
  ([entry]) => {
    if (!entry?.isIntersecting) return
    const last = months.value[months.value.length - 1].date
    const next = last.add(1, 'month')
    months.value.push({ key: monthKey(next), date: next })
  },
  { root: scrollContainer },
)

let isPrepending = false
let isAdjustingScroll = false

useIntersectionObserver(
  topSentinel,
  async ([entry]) => {
    if (!entry?.isIntersecting || isPrepending) return
    isPrepending = true
    const container = scrollContainer.value
    const prevScrollHeight = container.scrollHeight
    const first = months.value[0].date
    const previous = first.subtract(1, 'month')
    months.value.unshift({ key: monthKey(previous), date: previous })
    await nextTick()
    isAdjustingScroll = true
    container.scrollTop += container.scrollHeight - prevScrollHeight
    requestAnimationFrame(() => {
      isAdjustingScroll = false
    })
    isPrepending = false
  },
  { root: scrollContainer },
)

let scrollFrame = null

function updateActiveMonth() {
  const container = scrollContainer.value
  if (!container) return
  const containerTop = container.getBoundingClientRect().top
  let current = null

  for (const month of months.value) {
    const el = getBlockEl(month.key)
    if (!el) continue
    if (el.getBoundingClientRect().top - containerTop <= 1) {
      current = month.key
    } else {
      break
    }
  }

  if (!current || current === activeMonthKey.value) return

  activeMonthKey.value = current
  const found = months.value.find((month) => month.key === current)
  if (found) emit('active-month-change', found.date)
}

function onScroll() {
  if (isAdjustingScroll || scrollFrame) return
  scrollFrame = requestAnimationFrame(() => {
    updateActiveMonth()
    scrollFrame = null
  })
}

async function jumpToDate(target) {
  const center = target.startOf('month')
  months.value = buildMonthRange(center, MONTHS_BEFORE, MONTHS_AFTER)
  activeMonthKey.value = monthKey(center)
  emit('active-month-change', center)

  await nextTick()
  await nextTick()

  getBlockEl(activeMonthKey.value)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

// 拖曳時的邊緣自動捲動
const SCROLL_THRESHOLD_PX = 100
const SCROLL_SPEED_PX = 8
let autoScrollDirection = null
let autoScrollRAF = null

function runAutoScroll() {
  const container = scrollContainer.value
  if (!container || !autoScrollDirection) {
    autoScrollRAF = null
    return
  }
  if (autoScrollDirection === 'up') container.scrollTop -= SCROLL_SPEED_PX
  else container.scrollTop += SCROLL_SPEED_PX
  autoScrollRAF = requestAnimationFrame(runAutoScroll)
}

function onScrollContainerDragOver(e) {
  const container = scrollContainer.value
  if (!container) return
  const rect = container.getBoundingClientRect()
  const distTop = e.clientY - rect.top
  const distBottom = rect.bottom - e.clientY

  if (distTop < SCROLL_THRESHOLD_PX && distTop >= 0) autoScrollDirection = 'up'
  else if (distBottom < SCROLL_THRESHOLD_PX && distBottom >= 0) autoScrollDirection = 'down'
  else autoScrollDirection = null

  if (!autoScrollRAF && autoScrollDirection) {
    autoScrollRAF = requestAnimationFrame(runAutoScroll)
  }
}

function onScrollContainerDragLeave(e) {
  if (!scrollContainer.value?.contains(e.relatedTarget)) {
    stopAutoScroll()
  }
}

function stopAutoScroll() {
  autoScrollDirection = null
  if (autoScrollRAF) {
    cancelAnimationFrame(autoScrollRAF)
    autoScrollRAF = null
  }
}

onMounted(async () => {
  await nextTick()
  getBlockEl(activeMonthKey.value)?.scrollIntoView({ behavior: 'auto', block: 'start' })
  document.addEventListener('dragend', stopAutoScroll)
})

onUnmounted(() => {
  document.removeEventListener('dragend', stopAutoScroll)
  stopAutoScroll()
})

defineExpose({ jumpToDate })
</script>

<template>
  <div class="flex h-full flex-col bg-slate-900">
    <div class="grid grid-cols-7 border-b border-slate-700 text-center text-sm font-medium text-slate-400">
      <div v-for="label in weekdayLabels" :key="label" class="py-2">{{ label }}</div>
    </div>

    <div
      ref="scrollContainer"
      class="flex-1 overflow-y-auto"
      @scroll="onScroll"
      @dragover="onScrollContainerDragOver"
      @dragleave="onScrollContainerDragLeave"
    >
      <div ref="topSentinel" class="h-px"></div>

      <CalendarMonthBlock
        v-for="month in months"
        :key="month.key"
        :ref="(component) => setBlockRef(month.key, component)"
        :month-date="month.date"
        :events="events"
      />

      <div ref="bottomSentinel" class="h-px"></div>
    </div>
  </div>
</template>
