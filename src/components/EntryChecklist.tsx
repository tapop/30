import type { ChecklistEntry } from '../types'

interface Props {
  title: string
  entries: ChecklistEntry[]
  isDone: (completionId: string) => boolean
  onToggle: (completionId: string, perDay: boolean) => void
  onEdit: (item: ChecklistEntry['editItem']) => void
  onDelete: (itemId: string) => void
  emptyText: string
  perDay?: boolean
  readOnly?: boolean
}

export function EntryChecklist({
  title,
  entries,
  isDone,
  onToggle,
  onEdit,
  onDelete,
  emptyText,
  perDay = false,
  readOnly = false,
}: Props) {
  if (entries.length === 0) {
    return (
      <section className="checklist">
        <h3>{title}</h3>
        <p className="empty">{emptyText}</p>
      </section>
    )
  }

  const done = entries.filter((e) => {
    if (readOnly || e.completionId.startsWith('remaining:')) return false
    return isDone(e.completionId)
  }).length
  const countable = entries.filter(
    (e) => !readOnly && !e.completionId.startsWith('remaining:'),
  ).length

  return (
    <section className="checklist">
      <header className="checklist-header">
        <h3>{title}</h3>
        {!readOnly && countable > 0 && (
          <span className="checklist-count">
            {done}/{countable}
          </span>
        )}
      </header>
      <ul>
        {entries.map((entry) => {
          const isRemaining = entry.completionId.startsWith('remaining:')
          const checkable = !readOnly && !isRemaining
          const checked = checkable && isDone(entry.completionId)

          return (
            <li
              key={entry.completionId}
              className={checked ? 'done' : isRemaining ? 'remaining-row' : ''}
            >
              {checkable ? (
                <label className="check-row">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggle(entry.completionId, perDay)}
                  />
                  <span className="check-title">{entry.title}</span>
                </label>
              ) : (
                <p className="check-title static">{entry.title}</p>
              )}
              {entry.detail && (
                <p className="item-note">{entry.detail}</p>
              )}
              <span className="item-actions">
                <button type="button" onClick={() => onEdit(entry.editItem)}>
                  수정
                </button>
                <button
                  type="button"
                  className="danger"
                  onClick={() => onDelete(entry.editItem.id)}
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
