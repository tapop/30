export function routineCompletionId(id: string) {
  return `r:${id}`
}

export function subtaskCompletionId(parentId: string, subId: string) {
  return `s:${parentId}:${subId}`
}

export function taskIdFromCompletionId(completionId: string): string | null {
  if (completionId.startsWith('s:')) {
    const parts = completionId.split(':')
    return parts[1] ?? null
  }
  return null
}

export function isRoutineDoneOnDate(
  completions: Record<string, string[]>,
  completionId: string,
  dateKey: string,
): boolean {
  return (completions[dateKey] ?? []).includes(completionId)
}

export function isSubtaskDone(
  completions: Record<string, string[]>,
  completionId: string,
): boolean {
  return Object.values(completions).some((ids) => ids.includes(completionId))
}

export function isDone(
  completions: Record<string, string[]>,
  completionId: string,
  dateKey: string,
  perDay: boolean,
): boolean {
  return perDay
    ? isRoutineDoneOnDate(completions, completionId, dateKey)
    : isSubtaskDone(completions, completionId)
}

export function getCompletionDate(
  completions: Record<string, string[]>,
  completionMeta: Record<string, string>,
  completionId: string,
): string | null {
  if (completionMeta[completionId]) return completionMeta[completionId]
  for (const [date, ids] of Object.entries(completions)) {
    if (ids.includes(completionId)) return date
  }
  return null
}
