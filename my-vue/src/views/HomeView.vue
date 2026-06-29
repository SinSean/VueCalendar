<script setup>
import { ref } from 'vue'
import dayjs from 'dayjs'
import CalendarGrid from '@/components/CalendarGrid.vue'

const calendarRef = ref(null)
const displayedMonth = ref(dayjs())
const jumpInput = ref(dayjs().format('YYYY-MM'))

const sampleEvents = ref([
  { id: 1, title: '團隊週會', date: dayjs().format('YYYY-MM-DD') },
  { id: 2, title: '產品發布', date: dayjs().add(3, 'day').format('YYYY-MM-DD') },
  { id: 3, title: '客戶會議', date: dayjs().add(3, 'day').format('YYYY-MM-DD') },
  { id: 4, title: '健身房', date: dayjs().subtract(2, 'day').format('YYYY-MM-DD') },
  { id: 5, title: '下月企劃會議', date: dayjs().add(1, 'month').format('YYYY-MM-DD') },
  { id: 6, title: '上月結算', date: dayjs().subtract(1, 'month').format('YYYY-MM-DD') },
])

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

    <CalendarGrid
      ref="calendarRef"
      class="flex-1 overflow-hidden"
      :events="sampleEvents"
      :initial-date="displayedMonth"
      @active-month-change="handleActiveMonthChange"
    />
  </main>
</template>
