import { D_DAY } from '../types'

export interface DdayStats {
  daysLeft: number
  hoursLeft: number
  minutesLeft: number
  totalMs: number
  elapsedMs: number
  timeProgress: number
  isPast: boolean
}

export function getDdayStats(journeyStart: Date, now = new Date()): DdayStats {
  const end = D_DAY.getTime()
  const start = journeyStart.getTime()
  const current = now.getTime()

  const totalMs = Math.max(end - start, 1)
  const elapsedMs = Math.min(Math.max(current - start, 0), totalMs)
  const timeProgress = Math.round((elapsedMs / totalMs) * 1000) / 10

  const diff = end - current
  const isPast = diff <= 0

  const abs = Math.abs(diff)
  const daysLeft = Math.floor(abs / (1000 * 60 * 60 * 24))
  const hoursLeft = Math.floor((abs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60))
  const minutesLeft = Math.floor((abs % (1000 * 60 * 60)) / (1000 * 60))

  return {
    daysLeft,
    hoursLeft,
    minutesLeft,
    totalMs,
    elapsedMs,
    timeProgress: isPast ? 100 : timeProgress,
    isPast,
  }
}
