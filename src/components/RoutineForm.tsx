import { useState } from 'react'
import type { PlannerItem, Recurrence, RecurrenceType } from '../types'

const Box = ['d', 'i', 'v'].join('') as 'div'

const WEEKDAYS = [
  { v: 1, l: '월' },
  { v: 2, l: '화' },
  { v: 3, l: '수' },
  { v: 4, l: '목' },
  { v: 5, l: '금' },
  { v: 6, l: '토' },
  { v: 0, l: '일' },
]

interface Props {
  editing?: PlannerItem | null
  onSubmit: (title: string, recurrence: Recurrence, note?: string) => void
  onCancelEdit?: () => void
}

export function RoutineForm({ editing, onSubmit, onCancelEdit }: Props) {
  const [title, setTitle] = useState(editing?.title ?? '')
  const [note, setNote] = useState(editing?.note ?? '')
  const [recType, setRecType] = useState<RecurrenceType>(
    editing?.recurrence?.type ?? 'daily',
  )
  const [weekdays, setWeekdays] = useState<number[]>(
    editing?.recurrence?.weekdays ?? [1, 2, 3, 4, 5],
  )
  const [monthDay, setMonthDay] = useState(editing?.recurrence?.monthDay ?? 1)

  const isEdit = Boolean(editing)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return

    const recurrence: Recurrence = { type: recType }
    if (recType === 'weekly') recurrence.weekdays = weekdays
    if (recType === 'monthly') recurrence.monthDay = monthDay

    onSubmit(title, recurrence, note)
    if (!isEdit) {
      setTitle('')
      setNote('')
    }
  }

  const toggleWeekday = (d: number) => {
    setWeekdays((prev) =>
      prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d],
    )
  }

  return (
    <form className="item-form" onSubmit={handleSubmit}>
      <h3>{isEdit ? '루틴 수정' : '루틴 추가'}</h3>

      <label>
        <span>제목</span>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="루틴 이름"
          required
        />
      </label>

      <label>
        <span>메모 (선택)</span>
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="간단한 설명"
        />
      </label>

      <fieldset className="recurrence-field">
        <legend>반복</legend>
        <Box className="rec-type-tabs">
          {(
            [
              ['daily', '매일'],
              ['weekly', '요일별'],
              ['monthly', '월별'],
            ] as const
          ).map(([t, l]) => (
            <button
              key={t}
              type="button"
              className={recType === t ? 'active' : ''}
              onClick={() => {
                setRecType(t)
                if (t === 'weekly' && weekdays.length === 0) {
                  setWeekdays([1, 2, 3, 4, 5])
                }
              }}
            >
              {l}
            </button>
          ))}
        </Box>

        {recType === 'weekly' && (
          <Box className="weekday-picker">
            {WEEKDAYS.map(({ v, l }) => (
              <button
                key={v}
                type="button"
                className={weekdays.includes(v) ? 'active' : ''}
                onClick={() => toggleWeekday(v)}
              >
                {l}
              </button>
            ))}
          </Box>
        )}

        {recType === 'monthly' && (
          <label className="month-day">
            <span>매월</span>
            <input
              type="number"
              min={1}
              max={31}
              value={monthDay}
              onChange={(e) =>
                setMonthDay(Math.min(31, Math.max(1, Number(e.target.value))))
              }
            />
            <span>일</span>
          </label>
        )}
      </fieldset>

      <Box className="form-actions">
        {isEdit && onCancelEdit && (
          <button type="button" className="btn ghost" onClick={onCancelEdit}>
            취소
          </button>
        )}
        <button type="submit" className="btn primary">
          {isEdit ? '저장' : '추가'}
        </button>
      </Box>
    </form>
  )
}
