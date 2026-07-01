import { ref } from 'vue'
import { defineStore } from 'pinia'
import dayjs from 'dayjs'

export const useCalendarStore = defineStore('calendar', () => {
  const events = ref([
    { id: 1, title: '團隊週會', start: dayjs().format('YYYY-MM-DD'), end: dayjs().format('YYYY-MM-DD') },
    { id: 2, title: '產品發布', start: dayjs().add(3, 'day').format('YYYY-MM-DD'), end: dayjs().add(5, 'day').format('YYYY-MM-DD') },
    { id: 3, title: '客戶會議', start: dayjs().add(3, 'day').format('YYYY-MM-DD'), end: dayjs().add(3, 'day').format('YYYY-MM-DD') },
    { id: 4, title: '健身房', start: dayjs().subtract(2, 'day').format('YYYY-MM-DD'), end: dayjs().subtract(2, 'day').format('YYYY-MM-DD') },
    { id: 5, title: '下月企劃會議', start: dayjs().add(1, 'month').format('YYYY-MM-DD'), end: dayjs().add(1, 'month').add(2, 'day').format('YYYY-MM-DD') },
    { id: 6, title: '上月結算', start: dayjs().subtract(1, 'month').format('YYYY-MM-DD'), end: dayjs().subtract(1, 'month').format('YYYY-MM-DD') },
    { id: 7, title: '我的新事件', start: '2026-07-15', end: '2026-07-17' },
    { id: 8, title: '測試事件', start: '2026-07-15', end: '2026-07-31' },
    { id: 9, title: '測AAA', start: '2026-07-15', end: '2026-07-17' },
    { id: 10, title: '測BBB', start: '2026-07-15', end: '2026-07-17' },
    { id: 11, title: '測CCC', start: '2026-07-15', end: '2026-07-17' },
  ])

  const errorMessage = ref(null)

  function updateEventDates(eventId, newStart, newEnd) {
    // 備份目前狀態，供回滾使用
    const snapshot = events.value.map((e) => ({ ...e }))

    const target = events.value.find((e) => e.id === eventId)
    if (!target) return

    const titleForError = target.title

    // 樂觀更新：立即反映至本地狀態
    target.start = newStart
    target.end = newEnd

    // 模擬後端 API 請求（延遲 1000ms）
    setTimeout(() => {
      const isFailure = Math.random() < 0.15

      if (isFailure) {
        // 回滾至備份狀態
        events.value = snapshot
        errorMessage.value = `更新事件「${titleForError}」失敗，已還原至原始狀態。`
        console.warn('[calendarStore] API 模擬失敗，已回滾事件日期')

        // 3 秒後自動清除錯誤通知
        setTimeout(() => {
          errorMessage.value = null
        }, 3000)
      }
    }, 1000)
  }

  function clearError() {
    errorMessage.value = null
  }

  return { events, errorMessage, updateEventDates, clearError }
})
