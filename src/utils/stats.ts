import type {
  CategoryStats,
  CompletedTaskRecord,
  JourneyStats,
  PlannerItem,
  PlannerState,
  StatEntry,
  StatStatus,
} from '../types'
import {
  getCompletionDate,
  routineCompletionId,
  subtaskCompletionId,
} from './completion'
import {
  compareDateKeys,
  eachDateKey,
  formatKoreanDate,
  parseDateKey,
  toDateKey,
} from './date'
import { isRoutineDueOnDate } from './recurrence'

function emptyCategory(): CategoryStats {
  return { success: 0, fail: 0, pending: 0, total: 0, entries: [] }
}

function addEntry(
  cat: CategoryStats,
  entry: StatEntry,
  status: StatStatus,
) {
  cat.entries.push(entry)
  cat.total += 1
  cat[status] += 1
}

function allTasks(state: PlannerState): PlannerItem[] {
  const archived = (state.completedTasks ?? []).map((c) => c.task)
  return [...state.items.filter((i) => i.kind === 'task'), ...archived]
}

export function computeJourneyStats(
  state: PlannerState,
  today: Date,
): JourneyStats {
  const todayKey = toDateKey(today)
  const start = state.journeyStart
  const routines = emptyCategory()
  const tasks = emptyCategory()

  const periodLabel = `${formatKoreanDate(parseDateKey(start))} ~ ${formatKoreanDate(today)}`

  for (const dateKey of eachDateKey(start, todayKey)) {
    const isPast = compareDateKeys(dateKey, todayKey) < 0

    for (const item of state.items.filter((i) => i.kind === 'routine')) {
      if (!isRoutineDueOnDate(item, parseDateKey(dateKey))) continue

      const cid = routineCompletionId(item.id)
      const done = (state.completions[dateKey] ?? []).includes(cid)
      let status: StatStatus = 'pending'
      if (done) status = 'success'
      else if (isPast) status = 'fail'

      addEntry(
        routines,
        {
          id: `${cid}:${dateKey}`,
          title: item.title,
          status,
          dateLabel: dateKey,
        },
        status,
      )
    }
  }

  const evaluateDue = (
    completionId: string,
    title: string,
    dueDate: string,
    parent?: string,
  ) => {
    if (compareDateKeys(dueDate, start) < 0) return
    if (compareDateKeys(dueDate, todayKey) > 0) return

    const completedAt = getCompletionDate(
      state.completions,
      state.completionMeta ?? {},
      completionId,
    )
    const isPastDue = compareDateKeys(dueDate, todayKey) < 0
    const isToday = dueDate === todayKey

    let status: StatStatus = 'pending'
    if (completedAt) {
      status =
        compareDateKeys(completedAt, dueDate) <= 0 ? 'success' : 'success'
    } else if (isPastDue) {
      status = 'fail'
    } else if (isToday) {
      status = 'pending'
    }

    addEntry(
      tasks,
      {
        id: completionId,
        title,
        status,
        dateLabel: dueDate,
        parent,
      },
      status,
    )
  }

  for (const task of allTasks(state)) {
    const subs = task.subtasks ?? []
    if (subs.length > 0) {
      for (const sub of subs) {
        evaluateDue(
          subtaskCompletionId(task.id, sub.id),
          sub.title,
          sub.dueDate,
          task.title,
        )
      }
    } else if (task.deadline) {
      evaluateDue(
        subtaskCompletionId(task.id, '__deadline__'),
        task.title,
        task.deadline,
      )
    }
  }

  const sortEntries = (a: StatEntry, b: StatEntry) =>
    compareDateKeys(b.dateLabel, a.dateLabel)

  routines.entries.sort(sortEntries)
  tasks.entries.sort(sortEntries)

  return { periodLabel, routines, tasks }
}
