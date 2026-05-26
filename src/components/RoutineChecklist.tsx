import type { PlannerItem } from '../types'
import { recurrenceLabel } from '../utils/recurrence'

interface Props {
  items: PlannerItem[]
  isDone: (id: string) => boolean
  onToggle: (id: string) => void
  onEdit: (item: PlannerItem) => void
  onDelete: (id: string) => void
}

export function RoutineChecklist({
  items,
  isDone,
  onToggle,
  onEdit,
  onDelete,
}: Props) {
  if (items.length === 0) {
    return (
      <section className="checklist">
        <h3>오늘의 루틴</h3>
        <p className="empty">오늘 예정된 루틴이 없습니다.</p>
      </section>
    )
  }

  const done = items.filter((i) => isDone(i.id)).length

  return (
    <section className="checklist">
      <header className="checklist-header">
        <h3>오늘의 루틴</h3>
        <span className="checklist-count">
          {done}/{items.length}
        </span>
      </header>
      <ul>
        {items.map((item) => {
          const checked = isDone(item.id)
          return (
            <li key={item.id} className={checked ? 'done' : ''}>
              <label className="check-row">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggle(item.id)}
                />
                <span className="check-title">{item.title}</span>
              </label>
              {item.note && <p className="item-note">{item.note}</p>}
              {item.recurrence && (
                <span className="item-rec">
                  {recurrenceLabel(item.recurrence)}
                </span>
              )}
              <span className="item-actions">
                <button type="button" onClick={() => onEdit(item)}>
                  수정
                </button>
                <button
                  type="button"
                  className="danger"
                  onClick={() => onDelete(item.id)}
                >
                  삭제
                </button>
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
