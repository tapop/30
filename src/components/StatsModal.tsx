import type { CategoryStats, JourneyStats } from '../types'
import { formatShortDate, parseDateKey } from '../utils/date'

interface Props {
  stats: JourneyStats
  onClose: () => void
}

function statusLabel(status: string) {
  switch (status) {
    case 'success':
      return '완료'
    case 'fail':
      return '미완료'
    default:
      return '진행 중'
  }
}

function CategoryBlock({
  title,
  data,
}: {
  title: string
  data: CategoryStats
}) {
  return (
    <section className="stats-category">
      <header className="stats-category-header">
        <h3>{title}</h3>
        <div className="stats-pills">
          <span className="pill success">완료 {data.success}</span>
          <span className="pill fail">미완료 {data.fail}</span>
          <span className="pill pending">진행 {data.pending}</span>
        </div>
      </header>
      {data.total === 0 ? (
        <p className="empty">해당 기간에 집계할 항목이 없습니다.</p>
      ) : (
        <ul className="stats-list">
          {data.entries.map((e) => (
            <li key={e.id} className={`stats-item ${e.status}`}>
              <span className={`stats-status ${e.status}`}>
                {statusLabel(e.status)}
              </span>
              <span className="stats-item-title">
                {e.parent ? (
                  <>
                    <span className="stats-parent">{e.parent}</span>
                    {e.title}
                  </>
                ) : (
                  e.title
                )}
              </span>
              <span className="stats-date">
                {formatShortDate(parseDateKey(e.dateLabel))}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export function StatsModal({ stats, onClose }: Props) {
  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="stats-title"
      onClick={onClose}
    >
      <section
        className="modal stats-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="modal-header">
          <h2 id="stats-title">수행 기록</h2>
          <button
            type="button"
            className="modal-close"
            onClick={onClose}
            aria-label="닫기"
          >
            ×
          </button>
        </header>
        <p className="stats-period">{stats.periodLabel}</p>
        <p className="stats-desc">
          시작일부터 오늘까지 예정된 루틴·과제 중 완료·미완료·진행 중 항목입니다.
          완료한 과제는 기록에 보관됩니다.
        </p>

        <CategoryBlock title="루틴" data={stats.routines} />
        <CategoryBlock title="과제 · 세부 과제" data={stats.tasks} />

        <footer className="modal-footer">
          <button type="button" className="btn primary" onClick={onClose}>
            닫기
          </button>
        </footer>
      </section>
    </div>
  )
}
