<script setup>
import { ref } from 'vue'
import dayjs from 'dayjs'
import CalendarGrid from '@/components/CalendarGrid.vue'
import { useCalendarStore } from '@/stores/calendarStore'

const store = useCalendarStore()

const calendarRef = ref(null)
const displayedMonth = ref(dayjs())
const jumpInput = ref(dayjs().format('YYYY-MM'))

function handleActiveMonthChange(date) {
  displayedMonth.value = date
  jumpInput.value = date.format('YYYY-MM')
}

function goToToday() {
  calendarRef.value?.jumpToDate(dayjs())
}

function goToPreviousMonth() {
  calendarRef.value?.jumpToDate(displayedMonth.value.subtract(1, 'month'))
}

function goToNextMonth() {
  calendarRef.value?.jumpToDate(displayedMonth.value.add(1, 'month'))
}

function jumpToSelectedMonth() {
  if (!jumpInput.value) return
  calendarRef.value?.jumpToDate(dayjs(`${jumpInput.value}-01`))
}
</script>

<template>
  <main class="flex h-screen flex-col bg-slate-900 text-slate-200">
    <div class="flex items-center justify-between border-b border-slate-700 px-4 py-3">
      <h1 class="text-lg font-semibold">{{ displayedMonth.format('YYYY 年 M 月') }}</h1>
      <div class="flex items-center gap-2">
        <input
          v-model="jumpInput"
          type="month"
          class="rounded border border-slate-600 bg-slate-800 px-2 py-1 text-sm"
          @change="jumpToSelectedMonth"
        />
        <button
          class="rounded border border-slate-600 px-3 py-1 text-sm hover:bg-slate-800"
          @click="goToToday"
        >
          今天
        </button>
        <button
          class="rounded border border-slate-600 px-2 py-1 text-sm hover:bg-slate-800"
          @click="goToPreviousMonth"
        >
          ‹
        </button>
        <button
          class="rounded border border-slate-600 px-2 py-1 text-sm hover:bg-slate-800"
          @click="goToNextMonth"
        >
          ›
        </button>
      </div>
    </div>

    <Transition name="toast">
      <div
        v-if="store.errorMessage"
        class="absolute bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-lg border border-red-500/40 bg-red-900/80 px-4 py-3 text-sm text-red-200 shadow-lg backdrop-blur"
      >
        <span>{{ store.errorMessage }}</span>
        <button
          class="shrink-0 text-red-400 hover:text-red-200"
          @click="store.clearError"
        >
          ✕
        </button>
      </div>
    </Transition>

    <CalendarGrid
      ref="calendarRef"
      class="flex-1 overflow-hidden"
      :events="store.events"
      :initial-date="displayedMonth"
      @active-month-change="handleActiveMonthChange"
    />
  </main>
</template>

<style scoped>
.toast-enter-active,
.toast-leave-active {
  transition:
    opacity 0.25s,
    transform 0.25s;
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateX(-50%) translateY(0.5rem);
}
</style>
