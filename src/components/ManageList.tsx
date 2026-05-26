import type { PlannerItem } from '../types'
import { formatShortDate, parseDateKey } from '../utils/date'
import { recurrenceLabel } from '../utils/recurrence'
import { taskProgress } from '../utils/tasks'

interface Props {
  items: PlannerItem[]
  completions: Record<string, string[]>
  onEdit: (item: PlannerItem) => void
  onDelete: (id: string) => void
}

export function ManageList({ items, completions, onEdit, onDelete }: Props) {
  if (items.length === 0) {
    return <p className="empty">등록된 항목이 없습니다.</p>
  }

  return (
    <ul className="manage-list">
      {items.map((item) => {
        const isTask = item.kind === 'task'
        const progress = isTask ? taskProgress(item, completions) : null

        return (
          <li key={item.id}>
            <span className={`kind-tag ${item.kind}`}>
              {isTask ? '과제' : '루틴'}
            </span>
            <span className="manage-title">{item.title}</span>
            <span className="manage-rec">
              {isTask && item.deadline
                ? `마감 ${formatShortDate(parseDateKey(item.deadline))}${
                    progress && progress.total > 0
                      ? ` · ${progress.percent}%`
                      : ''
                  }`
                : item.recurrence
                  ? recurrenceLabel(item.recurrence)
                  : ''}
            </span>
            {isTask && (item.subtasks?.length ?? 0) > 0 && (
              <ul className="manage-subtasks">
                {item.subtasks!.map((s) => (
                  <li key={s.id}>
                    {s.title} ·{' '}
                    {formatShortDate(parseDateKey(s.dueDate))}
                  </li>
                ))}
              </ul>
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
  )
}
