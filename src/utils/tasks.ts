import type {
  ChecklistEntry,
  PlannerItem,
  RemainingSubtaskRow,
  RemainingTaskGroup,
} from '../types'
import { formatShortDate, parseDateKey, toDateKey } from './date'
import {
  isSubtaskDone,
  subtaskCompletionId,
} from './completion'

function compareDateKeys(a: string, b: string) {
  return a.localeCompare(b)
}

export function taskProgress(
  task: PlannerItem,
  completions: Record<string, string[]>,
): { done: number; total: number; percent: number } {
  const subs = task.subtasks ?? []
  if (subs.length === 0) {
    const id = subtaskCompletionId(task.id, '__deadline__')
    const done = isSubtaskDone(completions, id) ? 1 : 0
    return { done, total: 1, percent: done * 100 }
  }
  const done = subs.filter((s) =>
    isSubtaskDone(completions, subtaskCompletionId(task.id, s.id)),
  ).length
  const total = subs.length
  return {
    done,
    total,
    percent: total === 0 ? 0 : Math.round((done / total) * 1000) / 10,
  }
}

export function isTaskFullyDone(
  task: PlannerItem,
  completions: Record<string, string[]>,
) {
  const { done, total } = taskProgress(task, completions)
  return done >= total && total > 0
}

export function getTodayTaskEntries(
  tasks: PlannerItem[],
  today: Date,
  completions: Record<string, string[]>,
): ChecklistEntry[] {
  const todayKey = toDateKey(today)
  const entries: ChecklistEntry[] = []

  for (const task of tasks) {
    for (const sub of task.subtasks ?? []) {
      if (sub.dueDate !== todayKey) continue
      entries.push({
        completionId: subtaskCompletionId(task.id, sub.id),
        title: sub.title,
        detail: task.title,
        editItem: task,
      })
    }

    if (
      task.deadline === todayKey &&
      !isTaskFullyDone(task, completions) &&
      (task.subtasks ?? []).length === 0
    ) {
      entries.push({
        completionId: subtaskCompletionId(task.id, '__deadline__'),
        title: task.title,
        detail: `마감 ${formatShortDate(parseDateKey(task.deadline))}`,
        editItem: task,
      })
    }
  }

  return entries.sort((a, b) => a.title.localeCompare(b.title, 'ko'))
}

function futureSubtaskRows(
  task: PlannerItem,
  todayKey: string,
): RemainingSubtaskRow[] {
  return (task.subtasks ?? [])
    .filter((sub) => compareDateKeys(sub.dueDate, todayKey) > 0)
    .map((sub) => ({
      completionId: subtaskCompletionId(task.id, sub.id),
      title: sub.title,
      dueDate: sub.dueDate,
    }))
    .sort((a, b) => compareDateKeys(a.dueDate, b.dueDate))
}

function firstIncomplete(
  rows: RemainingSubtaskRow[],
  completions: Record<string, string[]>,
): RemainingSubtaskRow | null {
  return rows.find((r) => !isSubtaskDone(completions, r.completionId)) ?? null
}

export function getRemainingTaskGroups(
  tasks: PlannerItem[],
  today: Date,
  completions: Record<string, string[]>,
): RemainingTaskGroup[] {
  const todayKey = toDateKey(today)
  const groups: RemainingTaskGroup[] = []

  for (const task of tasks) {
    if (isTaskFullyDone(task, completions)) continue

    const subs = task.subtasks ?? []
    const finalDeadline =
      task.deadline && compareDateKeys(task.deadline, todayKey) > 0
        ? task.deadline
        : undefined

    if (subs.length > 0) {
      const rows = futureSubtaskRows(task, todayKey)
      if (rows.length === 0) continue

      const nearest = firstIncomplete(rows, completions)
      groups.push({
        task,
        nearest,
        rows,
        finalDeadline,
      })
      continue
    }

    if (finalDeadline) {
      const completionId = subtaskCompletionId(task.id, '__deadline__')
      const row: RemainingSubtaskRow = {
        completionId,
        title: task.title,
        dueDate: finalDeadline,
        isFinal: true,
      }
      groups.push({
        task,
        nearest: row,
        rows: [row],
        finalDeadline,
      })
    }
  }

  return groups.sort((a, b) => {
    const da = a.nearest?.dueDate ?? a.finalDeadline ?? ''
    const db = b.nearest?.dueDate ?? b.finalDeadline ?? ''
    return compareDateKeys(da, db)
  })
}
