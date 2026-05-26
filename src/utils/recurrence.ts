import type { PlannerItem, Recurrence } from '../types'
import { daysInMonth } from './date'

export function isRoutineDueOnDate(item: PlannerItem, date: Date): boolean {
  if (item.kind !== 'routine' || !item.recurrence) return false
  const { recurrence } = item

  switch (recurrence.type) {
    case 'daily':
      return true
    case 'weekly': {
      const days = recurrence.weekdays ?? []
      return days.length === 0 || days.includes(date.getDay())
    }
    case 'monthly': {
      const target = recurrence.monthDay ?? 1
      const last = daysInMonth(date.getFullYear(), date.getMonth() + 1)
      const day = Math.min(target, last)
      return date.getDate() === day
    }
    default:
      return false
  }
}

export function recurrenceLabel(r: Recurrence): string {
  const weekdayNames = ['일', '월', '화', '수', '목', '금', '토']
  switch (r.type) {
    case 'none':
      return '반복 없음'
    case 'daily':
      return '매일'
    case 'weekly': {
      const days = (r.weekdays ?? []).sort((a, b) => a - b)
      if (days.length === 0) return '매주'
      return `매주 ${days.map((d) => weekdayNames[d]).join(', ')}`
    }
    case 'monthly':
      return `매월 ${r.monthDay ?? 1}일`
    default:
      return ''
  }
}
