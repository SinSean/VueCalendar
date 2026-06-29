<script setup>
import dayjs from 'dayjs'
import { computed } from 'vue'

const props = defineProps({
  currentDate: { type: Object, required: true },
  events: { type: Array, default: () => [] },
})

const weekdayLabels = ['日', '一', '二', '三', '四', '五', '六']

const calendarDays = computed(() => {
  const gridStart = props.currentDate.startOf('month').startOf('week')
  const today = dayjs()

  return Array.from({ length: 42 }, (_, index) => {
    const date = gridStart.add(index, 'day')

    return {
      date,
      isCurrentMonth: date.month() === props.currentDate.month(),
      isToday: date.isSame(today, 'day'),
      events: props.events.filter((event) => dayjs(event.date).isSame(date, 'day')),
    }
  })
})
</script>

<template>
  <div class="flex h-full flex-col bg-slate-900">
    <div class="grid grid-cols-7 border-b border-slate-700 text-center text-sm font-medium text-slate-400">
      <div v-for="label in weekdayLabels" :key="label" class="py-2">{{ label }}</div>
    </div>

    <div class="grid flex-1 grid-cols-7 grid-rows-6 auto-rows-fr">
      <div
        v-for="day in calendarDays"
        :key="day.date.format('YYYY-MM-DD')"
        class="flex flex-col overflow-hidden border-b border-r border-slate-700 p-1"
      >
        <span
          class="mb-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-sm"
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

        <div class="flex flex-col overflow-hidden">
          <div
            v-for="event in day.events"
            :key="event.id"
            class="mb-1 truncate rounded bg-emerald-700 px-1 text-xs text-white"
          >
            {{ event.title }}
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
