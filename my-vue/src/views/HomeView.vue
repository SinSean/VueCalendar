<script setup>
import { ref, computed } from 'vue'
import dayjs from 'dayjs'
import CalendarGrid from '@/components/CalendarGrid.vue'

const currentDate = ref(dayjs())

const monthLabel = computed(() => currentDate.value.format('YYYY 年 M 月'))

const sampleEvents = [
  { id: 1, title: '團隊週會', date: dayjs().format('YYYY-MM-DD') },
  { id: 2, title: '產品發布', date: dayjs().add(3, 'day').format('YYYY-MM-DD') },
  { id: 3, title: '客戶會議', date: dayjs().add(3, 'day').format('YYYY-MM-DD') },
  { id: 4, title: '健身房', date: dayjs().subtract(2, 'day').format('YYYY-MM-DD') },
]

function goToPreviousMonth() {
  currentDate.value = currentDate.value.subtract(1, 'month')
}

function goToNextMonth() {
  currentDate.value = currentDate.value.add(1, 'month')
}

function goToToday() {
  currentDate.value = dayjs()
}
</script>

<template>
  <main class="flex h-screen flex-col bg-slate-900 text-slate-200">
    <div class="flex items-center justify-between border-b border-slate-700 px-4 py-3">
      <h1 class="text-lg font-semibold">{{ monthLabel }}</h1>
      <div class="flex items-center gap-2">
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

    <CalendarGrid class="flex-1 overflow-hidden" :current-date="currentDate" :events="sampleEvents" />
  </main>
</template>
