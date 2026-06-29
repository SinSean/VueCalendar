<script setup>
import dayjs from 'dayjs'
import { computed, ref } from 'vue'

const props = defineProps({
  monthDate: { type: Object, required: true },
  events: { type: Array, default: () => [] },
})

const calendarDays = computed(() => {
  const gridStart = props.monthDate.startOf('month').startOf('week')
  const today = dayjs()

  return Array.from({ length: 42 }, (_, index) => {
    const date = gridStart.add(index, 'day')

    return {
      date,
      isCurrentMonth: date.month() === props.monthDate.month(),
      isToday: date.isSame(today, 'day'),
      events: props.events.filter((event) => dayjs(event.date).isSame(date, 'day')),
    }
  })
})

const dragOverKey = ref(null)

function onEventDragStart(e, event) {
  e.dataTransfer.setData('text/plain', String(event.id))
}

function onCellDragEnter(day) {
  dragOverKey.value = day.date.format('YYYY-MM-DD')
}

function onCellDragLeave(e, day) {
  if (e.currentTarget.contains(e.relatedTarget)) return
  if (dragOverKey.value === day.date.format('YYYY-MM-DD')) dragOverKey.value = null
}

function onCellDrop(e, day) {
  dragOverKey.value = null
  const id = e.dataTransfer.getData('text/plain')
  const target = props.events.find((event) => String(event.id) === id)
  if (target) target.date = day.date.format('YYYY-MM-DD')
}
</script>

<template>
  <div class="grid grid-cols-7" style="grid-auto-rows: 7rem">
    <div
      v-for="day in calendarDays"
      :key="day.date.format('YYYY-MM-DD')"
      class="m-1 flex flex-col overflow-hidden rounded-xl border border-slate-700/50 bg-slate-800/40 p-2 transition-all duration-200 hover:bg-slate-700/60"
      :class="{ 'border-2 border-blue-500': dragOverKey === day.date.format('YYYY-MM-DD') }"
      @dragover.prevent
      @dragenter="onCellDragEnter(day)"
      @dragleave="onCellDragLeave($event, day)"
      @drop.prevent="onCellDrop($event, day)"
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
          draggable="true"
          class="mb-1 cursor-grab truncate rounded bg-emerald-700 px-1 text-xs text-white active:cursor-grabbing"
          @dragstart="onEventDragStart($event, event)"
        >
          {{ event.title }}
        </div>
      </div>
    </div>
  </div>
</template>
