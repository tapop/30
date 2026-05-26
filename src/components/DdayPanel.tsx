import { D_DAY } from '../types'
import { getDdayStats } from '../utils/dday'
import { parseDateKey } from '../utils/date'

interface Props {
  journeyStart: string
  todayProgress: number
  onJourneyStartChange: (iso: string) => void
  onOpenStats: () => void
}

export function DdayPanel({
  journeyStart,
  todayProgress,
  onJourneyStartChange,
  onOpenStats,
}: Props) {
  const stats = getDdayStats(parseDateKey(journeyStart))
  const ddayLabel = D_DAY.toLocaleDateString('ko-KR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })

  return (
    <section className="dday-panel">
      <header className="dday-header">
        <h2>{ddayLabel}</h2>
      </header>

      <section className="countdown">
        {stats.isPast ? (
          <p className="countdown-main past">목표일이 지났습니다</p>
        ) : (
          <>
            <p className="countdown-main">
              <span className="count-num">{stats.daysLeft}</span>
              <span className="count-unit">일</span>
              <span className="count-num">{stats.hoursLeft}</span>
              <span className="count-unit">시간</span>
              <span className="count-num">{stats.minutesLeft}</span>
              <span className="count-unit">분</span>
            </p>
            <p className="countdown-label">남음</p>
          </>
        )}
      </section>

      <section className="progress-block">
        <div className="progress-row progress-row-with-btn">
          <span>진행도</span>
          <span className="progress-row-end">
            <span className="progress-pct">{stats.timeProgress}%</span>
            <button
              type="button"
              className="btn-stats"
              onClick={onOpenStats}
              title="시작일부터 수행 기록 보기"
            >
              기록
            </button>
          </span>
        </div>
        <div
          className="progress-track"
          role="progressbar"
          aria-valuenow={stats.timeProgress}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="progress-fill time"
            style={{ width: `${stats.timeProgress}%` }}
          />
        </div>
        <label className="journey-start">
          <span>시작일</span>
          <input
            type="date"
            value={journeyStart}
            onChange={(e) => onJourneyStartChange(e.target.value)}
          />
        </label>
      </section>

      <section className="progress-block">
        <div className="progress-row">
          <span>오늘 수행률</span>
          <span className="progress-pct">{todayProgress}%</span>
        </div>
        <div
          className="progress-track"
          role="progressbar"
          aria-valuenow={todayProgress}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="progress-fill today"
            style={{ width: `${todayProgress}%` }}
          />
        </div>
        <p className="progress-hint">오늘의 루틴·과제만 반영</p>
      </section>
    </section>
  )
}
