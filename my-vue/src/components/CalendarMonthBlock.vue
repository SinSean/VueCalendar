<script setup>
import { ref, computed } from 'vue'
import { useIntersectionObserver } from '@vueuse/core'
import CalendarMonthGrid from './CalendarMonthGrid.vue'

const props = defineProps({
  monthDate: { type: Object, required: true },
  events: { type: Array, default: () => [] },
})

const ROW_HEIGHT_PX = 112
const HEADER_HEIGHT_PX = 40
const BLOCK_HEIGHT_PX = HEADER_HEIGHT_PX + ROW_HEIGHT_PX * 6

const blockEl = ref(null)
const isNearViewport = ref(false)

useIntersectionObserver(
  blockEl,
  ([entry]) => {
    isNearViewport.value = entry?.isIntersecting ?? false
  },
  { rootMargin: '800px 0px 800px 0px' },
)

const monthLabel = computed(() => props.monthDate.format('YYYY 年 M 月'))

defineExpose({ blockEl })
</script>

<template>
  <div ref="blockEl" :style="{ minHeight: `${BLOCK_HEIGHT_PX}px` }">
    <template v-if="isNearViewport">
      <div class="sticky top-0 z-10 bg-slate-900 px-4 py-2 text-sm font-semibold text-slate-300">
        {{ monthLabel }}
      </div>
      <CalendarMonthGrid :month-date="monthDate" :events="events" />
    </template>
  </div>
</template>
