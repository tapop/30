import { useState } from 'react'
import type { PlannerItem, RemainingTaskGroup } from '../types'
import { formatShortDate, parseDateKey } from '../utils/date'

interface Props {
  groups: RemainingTaskGroup[]
  isDone: (completionId: string) => boolean
  onToggle: (completionId: string) => void
  onEdit: (item: PlannerItem) => void
  onDelete: (itemId: string) => void
  emptyText: string
}

function SubtaskRow({
  row,
  index,
  isDone,
  onToggle,
  showOrder,
}: {
  row: RemainingTaskGroup['rows'][0]
  index?: number
  isDone: (id: string) => boolean
  onToggle: (id: string) => void
  showOrder?: boolean
}) {
  const checked = isDone(row.completionId)

  return (
    <li
      className={checked ? 'done' : ''}
      style={showOrder && index !== undefined ? { animationDelay: `${index * 40}ms` } : undefined}
    >
      <label className="check-row remaining-sub-row">
        <input
          type="checkbox"
          checked={checked}
          onChange={() => onToggle(row.completionId)}
        />
        {showOrder && index !== undefined && (
          <span className="sub-order">{index + 1}</span>
        )}
        <span className="sub-name">{row.title}</span>
        <span className="sub-date">
          {formatShortDate(parseDateKey(row.dueDate))}까지
        </span>
      </label>
    </li>
  )
}

export function RemainingChecklist({
  groups,
  isDone,
  onToggle,
  onEdit,
  onDelete,
  emptyText,
}: Props) {
  const [expanded, setExpanded] = useState<Set<string>>(new Set())

  if (groups.length === 0) {
    return (
      <section className="checklist">
        <h3>잔여 업무</h3>
        <p className="empty">{emptyText}</p>
      </section>
    )
  }

  const toggleExpand = (taskId: string) => {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(taskId)) next.delete(taskId)
      else next.add(taskId)
      return next
    })
  }

  return (
    <section className="checklist remaining-checklist">
      <header className="checklist-header">
        <h3>잔여 업무</h3>
        <span className="checklist-count">{groups.length}건</span>
      </header>
      <ul>
        {groups.map((group) => {
          const { task, nearest, rows, finalDeadline } = group
          const hasSubs = (task.subtasks ?? []).length > 0
          const canExpand = hasSubs && rows.length > 0
          const isOpen = expanded.has(task.id)

          const finalLabel = finalDeadline
            ? formatShortDate(parseDateKey(finalDeadline))
            : null

          return (
            <li
              key={task.id}
              className={`remaining-card animate-in${isDone(rows[0]?.completionId) && !hasSubs ? ' done' : ''}`}
            >
              <div className="remaining-top">
                {hasSubs ? (
                  <button
                    type="button"
                    className="remaining-header"
                    onClick={() => canExpand && toggleExpand(task.id)}
                    aria-expanded={canExpand ? isOpen : undefined}
                    disabled={!canExpand}
                  >
                    {canExpand && (
                      <span className="remaining-chevron" aria-hidden />
                    )}
                    {!canExpand && (
                      <span className="remaining-chevron placeholder" />
                    )}
                    <span className="check-title">{task.title}</span>
                  </button>
                ) : (
                  <label className="check-row remaining-header-plain">
                    <input
                      type="checkbox"
                      checked={isDone(rows[0].completionId)}
                      onChange={() => onToggle(rows[0].completionId)}
                    />
                    <span className="check-title">{task.title}</span>
                  </label>
                )}

                {finalLabel && (
                  <span className="remaining-final">최종 {finalLabel}</span>
                )}
              </div>

              {hasSubs && nearest && (
                <div className="remaining-body">
                  <p
                    className={`item-note remaining-nearest remaining-preview${isOpen ? ' is-hidden' : ''}`}
                    aria-hidden={isOpen}
                  >
                    {nearest.title} ·{' '}
                    {formatShortDate(parseDateKey(nearest.dueDate))}까지
                  </p>
                  <section
                    className={`remaining-expand${isOpen ? ' is-open' : ''}`}
                    aria-hidden={!isOpen}
                  >
                    <div className="remaining-expand-inner">
                      <ol className="remaining-sublist">
                        {rows.map((row, index) => (
                          <SubtaskRow
                            key={row.completionId}
                            row={row}
                            index={index}
                            isDone={isDone}
                            onToggle={onToggle}
                            showOrder
                          />
                        ))}
                      </ol>
                    </div>
                  </section>
                </div>
              )}

              <span className="item-actions">
                <button type="button" onClick={() => onEdit(task)}>
                  수정
                </button>
                <button
                  type="button"
                  className="danger"
                  onClick={() => onDelete(task.id)}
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
