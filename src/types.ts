export type ItemKind = 'routine' | 'task'

export type RecurrenceType = 'daily' | 'weekly' | 'monthly' | 'none'

export interface Recurrence {
  type: RecurrenceType
  weekdays?: number[]
  monthDay?: number
}

export interface SubTask {
  id: string
  title: string
  dueDate: string
}

export interface PlannerItem {
  id: string
  title: string
  kind: ItemKind
  note?: string
  createdAt: string
  recurrence?: Recurrence
  deadline?: string
  subtasks?: SubTask[]
}

export interface CompletedTaskRecord {
  id: string
  task: PlannerItem
  completedAt: string
}

export interface ChecklistEntry {
  completionId: string
  title: string
  detail?: string
  editItem: PlannerItem
}

export interface RemainingSubtaskRow {
  completionId: string
  title: string
  dueDate: string
  isFinal?: boolean
}

export interface RemainingTaskGroup {
  task: PlannerItem
  nearest: RemainingSubtaskRow | null
  rows: RemainingSubtaskRow[]
  finalDeadline?: string
}

export interface PlannerState {
  items: PlannerItem[]
  completions: Record<string, string[]>
  /** 완료 체크한 날짜 (YYYY-MM-DD) */
  completionMeta: Record<string, string>
  /** 전체 완료된 과제 보관 */
  completedTasks: CompletedTaskRecord[]
  journeyStart: string
}

export type StatStatus = 'success' | 'fail' | 'pending'

export interface StatEntry {
  id: string
  title: string
  status: StatStatus
  dateLabel: string
  parent?: string
}

export interface CategoryStats {
  success: number
  fail: number
  pending: number
  total: number
  entries: StatEntry[]
}

export interface JourneyStats {
  periodLabel: string
  routines: CategoryStats
  tasks: CategoryStats
}

export const D_DAY = new Date('2034-12-24T23:59:59')
