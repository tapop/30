export function toDateKey(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function formatShortDate(d: Date): string {
  return d.toLocaleDateString('ko-KR', { month: 'numeric', day: 'numeric' })
}

export function formatKoreanDate(d: Date): string {
  return d.toLocaleDateString('ko-KR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  })
}

export function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate()
}

export function compareDateKeys(a: string, b: string): number {
  return a.localeCompare(b)
}

/** 시작일~종료일 포함, 하루씩 순회 */
export function* eachDateKey(from: string, to: string) {
  const end = parseDateKey(to)
  const cur = parseDateKey(from)
  while (cur <= end) {
    yield toDateKey(cur)
    cur.setDate(cur.getDate() + 1)
  }
}
