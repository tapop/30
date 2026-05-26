import { useMemo, useState } from 'react'
import { DdayPanel } from './components/DdayPanel'
import { StatsModal } from './components/StatsModal'
import { EntryChecklist } from './components/EntryChecklist'
import { RemainingChecklist } from './components/RemainingChecklist'
import { ManageList } from './components/ManageList'
import { RoutineChecklist } from './components/RoutineChecklist'
import { RoutineForm } from './components/RoutineForm'
import { TaskForm } from './components/TaskForm'
import { usePlanner } from './hooks/usePlanner'
import type { ItemKind, PlannerItem, Recurrence } from './types'
import { routineCompletionId } from './utils/completion'
import { formatKoreanDate } from './utils/date'

type Tab = 'today' | 'manage'

function newId() {
  return crypto.randomUUID()
}

export default function App() {
  const [tab, setTab] = useState<Tab>('today')
  const [manageKind, setManageKind] = useState<ItemKind>('routine')
  const [editing, setEditing] = useState<PlannerItem | null>(null)
  const [statsOpen, setStatsOpen] = useState(false)
  const [email, setEmail] = useState('')

  const {
    state,
    today,
    routinesToday,
    todayTaskEntries,
    remainingTaskGroups,
    todayProgress,
    journeyStats,
    isEntryDone,
    toggleComplete,
    addRoutine,
    addTask,
    updateItem,
    removeItem,
    setJourneyStart,
    syncStatus,
    signIn,
    signOut,
    resolveConflict,
  } = usePlanner()

  const allOfKind = useMemo(
    () => state.items.filter((i) => i.kind === manageKind),
    [state.items, manageKind],
  )

  const isRoutineDone = (id: string) =>
    isEntryDone(routineCompletionId(id), true)

  const handleRoutineSubmit = (
    title: string,
    recurrence: Recurrence,
    note?: string,
  ) => {
    if (editing?.kind === 'routine') {
      updateItem(editing.id, { title, recurrence, note })
      setEditing(null)
    } else {
      addRoutine(title, recurrence, note)
    }
  }

  const handleTaskSubmit = (
    title: string,
    deadline: string,
    subtasks: { title: string; dueDate: string }[],
    note?: string,
  ) => {
    const mapped = subtasks.map((s, i) => ({
      id: editing?.subtasks?.[i]?.id ?? newId(),
      title: s.title,
      dueDate: s.dueDate,
    }))

    if (editing?.kind === 'task') {
      updateItem(editing.id, { title, deadline, subtasks: mapped, note })
      setEditing(null)
    } else {
      addTask(title, deadline, subtasks, note)
    }
  }

  const startEdit = (item: PlannerItem) => {
    setEditing(item)
    setManageKind(item.kind)
    setTab('manage')
  }

  return (
    <section className="app">
      <header className="app-header">
        <h1 className="site-title">발췌</h1>
        <section className={`sync-panel ${syncStatus.mode}`}>
          <div>
            <strong>Sync</strong>
            <p>{syncStatus.message}</p>
            {syncStatus.userEmail && <small>{syncStatus.userEmail}</small>}
          </div>

          {syncStatus.mode === 'signed-out' ? (
            <form
              className="sync-form"
              onSubmit={(event) => {
                event.preventDefault()
                void signIn(email)
              }}
            >
              <input
                type="email"
                placeholder="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
              <button type="submit">Sign in</button>
            </form>
          ) : syncStatus.userEmail ? (
            <button type="button" className="sync-link" onClick={signOut}>
              Sign out
            </button>
          ) : null}

          {syncStatus.mode === 'conflict' && (
            <div className="sync-actions">
              <button type="button" onClick={() => resolveConflict('remote')}>
                Use server
              </button>
              <button type="button" onClick={() => resolveConflict('local')}>
                Keep this
              </button>
            </div>
          )}
        </section>
      </header>

      <main className="layout">
        <DdayPanel
          journeyStart={state.journeyStart}
          todayProgress={todayProgress}
          onJourneyStartChange={setJourneyStart}
          onOpenStats={() => setStatsOpen(true)}
        />

        {statsOpen && (
          <StatsModal
            stats={journeyStats}
            onClose={() => setStatsOpen(false)}
          />
        )}

        <section className="workspace">
          <p className="today-label">{formatKoreanDate(today)}</p>

          <nav className="tabs">
            <button
              type="button"
              className={tab === 'today' ? 'active' : ''}
              onClick={() => setTab('today')}
            >
              오늘 할 일
            </button>
            <button
              type="button"
              className={tab === 'manage' ? 'active' : ''}
              onClick={() => {
                setTab('manage')
                setEditing(null)
              }}
            >
              등록 · 관리
            </button>
          </nav>

          <div key={tab} className="tab-panel">
          {tab === 'today' ? (
            <>
              <RoutineChecklist
                items={routinesToday}
                isDone={isRoutineDone}
                onToggle={(id) =>
                  toggleComplete(routineCompletionId(id), true)
                }
                onEdit={startEdit}
                onDelete={removeItem}
              />
              <EntryChecklist
                title="오늘의 과제"
                entries={todayTaskEntries}
                isDone={(id) => isEntryDone(id, false)}
                onToggle={(id) => toggleComplete(id, false)}
                onEdit={startEdit}
                onDelete={removeItem}
                emptyText="오늘 마감인 과제가 없습니다."
                perDay={false}
              />
              <RemainingChecklist
                groups={remainingTaskGroups}
                isDone={(id) => isEntryDone(id, false)}
                onToggle={(id) => toggleComplete(id, false)}
                onEdit={startEdit}
                onDelete={removeItem}
                emptyText="예정된 잔여 업무가 없습니다."
              />
            </>
          ) : (
            <>
              <nav className="kind-switch">
                <button
                  type="button"
                  className={manageKind === 'routine' ? 'active' : ''}
                  onClick={() => {
                    setManageKind('routine')
                    setEditing(null)
                  }}
                >
                  루틴
                </button>
                <button
                  type="button"
                  className={manageKind === 'task' ? 'active' : ''}
                  onClick={() => {
                    setManageKind('task')
                    setEditing(null)
                  }}
                >
                  과제
                </button>
              </nav>

              {manageKind === 'routine' ? (
                <RoutineForm
                  key={editing?.kind === 'routine' ? editing.id : 'new-r'}
                  editing={editing?.kind === 'routine' ? editing : null}
                  onSubmit={handleRoutineSubmit}
                  onCancelEdit={() => setEditing(null)}
                />
              ) : (
                <TaskForm
                  key={editing?.kind === 'task' ? editing.id : 'new-t'}
                  editing={editing?.kind === 'task' ? editing : null}
                  completions={state.completions}
                  onSubmit={handleTaskSubmit}
                  onCancelEdit={() => setEditing(null)}
                />
              )}

              <section className="manage-section">
                <h3>전체 {manageKind === 'routine' ? '루틴' : '과제'}</h3>
                <ManageList
                  items={allOfKind}
                  completions={state.completions}
                  onEdit={startEdit}
                  onDelete={(id) => {
                    removeItem(id)
                    if (editing?.id === id) setEditing(null)
                  }}
                />
              </section>
            </>
          )}
          </div>
        </section>
      </main>
    </section>
  )
}
