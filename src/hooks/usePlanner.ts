import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { AuthChangeEvent, Session } from '@supabase/supabase-js'
import type {
  ItemKind,
  PlannerItem,
  PlannerState,
  Recurrence,
  SubTask,
} from '../types'
import {
  isDone,
  isSubtaskDone,
  routineCompletionId,
  subtaskCompletionId,
  taskIdFromCompletionId,
} from '../utils/completion'
import { toDateKey } from '../utils/date'
import { isRoutineDueOnDate } from '../utils/recurrence'
import { computeJourneyStats } from '../utils/stats'
import {
  getRemainingTaskGroups,
  getTodayTaskEntries,
  isTaskFullyDone,
} from '../utils/tasks'
import { isSupabaseConfigured, supabase } from '../lib/supabase'

const STORAGE_KEY = 'personal-planner-v3'
const SYNC_DEBOUNCE_MS = 600
const SYNC_POLL_MS = 30_000

type SyncMode =
  | 'local'
  | 'signed-out'
  | 'loading'
  | 'synced'
  | 'saving'
  | 'conflict'
  | 'error'

interface RemoteSnapshot {
  state: PlannerState
  revision: number
  updatedAt: string
}

interface PlannerStateRow {
  state: PlannerState
  revision: number
  updated_at: string
}

interface PendingConflict {
  local: PlannerState
  remote: RemoteSnapshot
}

export interface SyncStatus {
  mode: SyncMode
  message: string
  userEmail?: string
  conflict?: {
    localRevision: number | null
    remoteRevision: number
    remoteUpdatedAt: string
  }
}

function defaultState(): PlannerState {
  return {
    items: [],
    completions: {},
    completionMeta: {},
    completedTasks: [],
    journeyStart: toDateKey(new Date()),
  }
}

function migrateItem(raw: Record<string, unknown>): PlannerItem {
  const item = raw as PlannerItem
  if (item.kind === 'routine' && item.recurrence) return item
  if (item.kind === 'task') {
    return {
      ...item,
      recurrence: undefined,
      deadline: item.deadline ?? toDateKey(new Date()),
      subtasks: item.subtasks ?? [],
    }
  }
  return item
}

function backfillCompletionMeta(state: PlannerState): PlannerState {
  if (Object.keys(state.completionMeta).length > 0) return state
  const meta = { ...state.completionMeta }
  for (const [date, ids] of Object.entries(state.completions)) {
    for (const id of ids) {
      if (!meta[id]) meta[id] = date
    }
  }
  return { ...state, completionMeta: meta }
}

function normalizeState(parsed: Partial<PlannerState>): PlannerState {
  const base: PlannerState = {
    ...defaultState(),
    ...parsed,
    items: (parsed.items ?? []).map((i) =>
      migrateItem(i as unknown as Record<string, unknown>),
    ),
    completionMeta: parsed.completionMeta ?? {},
    completedTasks: parsed.completedTasks ?? [],
  }
  return backfillCompletionMeta(base)
}

function loadState(): PlannerState {
  try {
    for (const key of [
      STORAGE_KEY,
      'personal-planner-v2',
      'personal-planner-v1',
    ]) {
      const raw = localStorage.getItem(key)
      if (!raw) continue
      const parsed = JSON.parse(raw) as Partial<PlannerState>
      const state = normalizeState(parsed)
      if (key !== STORAGE_KEY) saveState(state)
      return state
    }
    return defaultState()
  } catch {
    return defaultState()
  }
}

function saveState(state: PlannerState) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
}

function serializeState(state: PlannerState) {
  return JSON.stringify(state)
}

function newId() {
  return crypto.randomUUID()
}

function applyCompletionMeta(
  meta: Record<string, string>,
  completionId: string,
  dateKey: string,
  add: boolean,
) {
  const next = { ...meta }
  if (add) next[completionId] = dateKey
  else delete next[completionId]
  return next
}

function archiveIfComplete(prev: PlannerState, taskId: string): PlannerState {
  const task = prev.items.find((t) => t.id === taskId && t.kind === 'task')
  if (!task || !isTaskFullyDone(task, prev.completions)) return prev

  const exists = prev.completedTasks.some((c) => c.id === taskId)
  if (exists) {
    return { ...prev, items: prev.items.filter((i) => i.id !== taskId) }
  }

  return {
    ...prev,
    items: prev.items.filter((i) => i.id !== taskId),
    completedTasks: [
      ...prev.completedTasks,
      {
        id: taskId,
        task: { ...task },
        completedAt: toDateKey(new Date()),
      },
    ],
  }
}

function restoreIfArchived(prev: PlannerState, taskId: string): PlannerState {
  const record = prev.completedTasks.find((c) => c.id === taskId)
  if (!record) return prev
  return {
    ...prev,
    items: prev.items.some((i) => i.id === taskId)
      ? prev.items
      : [...prev.items, record.task],
    completedTasks: prev.completedTasks.filter((c) => c.id !== taskId),
  }
}

export function usePlanner() {
  const [state, setState] = useState<PlannerState>(loadState)
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(() => ({
    mode: isSupabaseConfigured ? 'loading' : 'local',
    message: isSupabaseConfigured
      ? 'Checking Supabase session...'
      : 'Supabase env is missing. Using this browser only.',
  }))
  const today = useMemo(() => new Date(), [])
  const dateKey = toDateKey(today)

  const remoteRevisionRef = useRef<number | null>(null)
  const userIdRef = useRef<string | null>(null)
  const userEmailRef = useRef<string | undefined>(undefined)
  const lastSavedRemoteJsonRef = useRef('')
  const conflictRef = useRef<PendingConflict | null>(null)
  const stateRef = useRef(state)

  useEffect(() => {
    stateRef.current = state
    saveState(state)
  }, [state])

  const readRemoteState = useCallback(
    async (userId: string): Promise<RemoteSnapshot | null> => {
      if (!supabase) return null

      const { data, error } = await supabase
        .from('planner_states')
        .select('state, revision, updated_at')
        .eq('user_id', userId)
        .maybeSingle<PlannerStateRow>()

      if (error) throw error
      if (!data) return null

      return {
        state: normalizeState(data.state),
        revision: data.revision,
        updatedAt: data.updated_at,
      }
    },
    [],
  )

  const insertRemoteState = useCallback(
    async (userId: string, nextState: PlannerState) => {
      if (!supabase) return null

      const { data, error } = await supabase
        .from('planner_states')
        .upsert({
          user_id: userId,
          state: nextState,
          revision: 1,
        })
        .select('revision, updated_at')
        .single<Pick<PlannerStateRow, 'revision' | 'updated_at'>>()

      if (error) throw error
      return data
    },
    [],
  )

  const updateRemoteState = useCallback(
    async (
      userId: string,
      nextState: PlannerState,
      expectedRevision: number,
    ) => {
      if (!supabase) return null

      const { data, error } = await supabase
        .from('planner_states')
        .update({
          state: nextState,
          revision: expectedRevision + 1,
          updated_at: new Date().toISOString(),
        })
        .eq('user_id', userId)
        .eq('revision', expectedRevision)
        .select('revision, updated_at')
        .maybeSingle<Pick<PlannerStateRow, 'revision' | 'updated_at'>>()

      if (error) throw error
      return data
    },
    [],
  )

  const forceRemoteState = useCallback(
    async (userId: string, nextState: PlannerState, currentRevision: number) => {
      if (!supabase) return null

      const { data, error } = await supabase
        .from('planner_states')
        .upsert({
          user_id: userId,
          state: nextState,
          revision: currentRevision + 1,
          updated_at: new Date().toISOString(),
        })
        .select('revision, updated_at')
        .single<Pick<PlannerStateRow, 'revision' | 'updated_at'>>()

      if (error) throw error
      return data
    },
    [],
  )

  const markSynced = useCallback(
    (
      nextState: PlannerState,
      revision: number,
      userEmail?: string,
      message = 'Synced with Supabase.',
    ) => {
      remoteRevisionRef.current = revision
      lastSavedRemoteJsonRef.current = serializeState(nextState)
      conflictRef.current = null
      setSyncStatus({
        mode: 'synced',
        message,
        userEmail,
      })
    },
    [],
  )

  const saveRemote = useCallback(
    async (nextState: PlannerState) => {
      if (!supabase || !userIdRef.current || conflictRef.current) return

      const userId = userIdRef.current
      const serialized = serializeState(nextState)
      if (serialized === lastSavedRemoteJsonRef.current) return

      try {
        setSyncStatus((prev) => ({
          ...prev,
          mode: 'saving',
          message: 'Saving to Supabase...',
        }))

        if (remoteRevisionRef.current === null) {
          const inserted = await insertRemoteState(userId, nextState)
          if (!inserted) return
          markSynced(
            nextState,
            inserted.revision,
            userEmailRef.current,
            'Saved to Supabase.',
          )
          return
        }

        const expectedRevision = remoteRevisionRef.current
        const updated = await updateRemoteState(
          userId,
          nextState,
          expectedRevision,
        )

        if (updated) {
          markSynced(
            nextState,
            updated.revision,
            userEmailRef.current,
            'Saved to Supabase.',
          )
          return
        }

        const remote = await readRemoteState(userId)
        if (!remote) {
          remoteRevisionRef.current = null
          return
        }

        conflictRef.current = { local: nextState, remote }
        setSyncStatus({
          mode: 'conflict',
          message:
            'Another device saved newer data. Choose which version to keep.',
          userEmail: userEmailRef.current,
          conflict: {
            localRevision: expectedRevision,
            remoteRevision: remote.revision,
            remoteUpdatedAt: remote.updatedAt,
          },
        })
      } catch (error) {
        setSyncStatus((prev) => ({
          ...prev,
          mode: 'error',
          message:
            error instanceof Error
              ? error.message
              : 'Failed to save to Supabase.',
        }))
      }
    },
    [insertRemoteState, markSynced, readRemoteState, updateRemoteState],
  )

  useEffect(() => {
    if (!supabase || !userIdRef.current) return
    const timer = window.setTimeout(() => {
      void saveRemote(state)
    }, SYNC_DEBOUNCE_MS)

    return () => window.clearTimeout(timer)
  }, [saveRemote, state])

  const refreshRemote = useCallback(
    async (userId: string, userEmail?: string) => {
      try {
        const currentState = stateRef.current
        const remote = await readRemoteState(userId)
        const localJson = serializeState(currentState)

        if (!remote) {
          const inserted = await insertRemoteState(userId, currentState)
          if (!inserted) return
          markSynced(
            currentState,
            inserted.revision,
            userEmail,
            'Created Supabase planner state.',
          )
          return
        }

        const remoteJson = serializeState(remote.state)
        if (
          remote.revision !== remoteRevisionRef.current &&
          localJson !== lastSavedRemoteJsonRef.current &&
          lastSavedRemoteJsonRef.current !== ''
        ) {
          conflictRef.current = { local: currentState, remote }
          setSyncStatus({
            mode: 'conflict',
            message:
              'Remote data changed while this device also has local edits.',
            userEmail,
            conflict: {
              localRevision: remoteRevisionRef.current,
              remoteRevision: remote.revision,
              remoteUpdatedAt: remote.updatedAt,
            },
          })
          return
        }

        if (remoteJson !== localJson) setState(remote.state)
        markSynced(remote.state, remote.revision, userEmail)
      } catch (error) {
        setSyncStatus({
          mode: 'error',
          message:
            error instanceof Error
              ? error.message
              : 'Failed to load Supabase data.',
          userEmail,
        })
      }
    },
    [insertRemoteState, markSynced, readRemoteState],
  )

  useEffect(() => {
    if (!supabase) return

    let mounted = true

    const applySession = async (session: Session | null) => {
      if (!mounted) return

      if (!session?.user) {
        userIdRef.current = null
        userEmailRef.current = undefined
        remoteRevisionRef.current = null
        lastSavedRemoteJsonRef.current = ''
        conflictRef.current = null
        setSyncStatus({
          mode: 'signed-out',
          message: 'Sign in to sync PC and phone.',
        })
        return
      }

      userIdRef.current = session.user.id
      userEmailRef.current = session.user.email ?? undefined
      setSyncStatus({
        mode: 'loading',
        message: 'Loading Supabase data...',
        userEmail: userEmailRef.current,
      })
      await refreshRemote(session.user.id, userEmailRef.current)
    }

    supabase.auth.getSession().then(({ data }) => {
      void applySession(data.session)
    })

    const { data } = supabase.auth.onAuthStateChange(
      (_event: AuthChangeEvent, session: Session | null) => {
        void applySession(session)
      },
    )

    return () => {
      mounted = false
      data.subscription.unsubscribe()
    }
  }, [refreshRemote])

  useEffect(() => {
    if (!supabase) return

    const syncIfVisible = () => {
      if (document.visibilityState === 'visible' && userIdRef.current) {
        void refreshRemote(userIdRef.current, userEmailRef.current)
      }
    }

    const timer = window.setInterval(() => {
      if (userIdRef.current) {
        void refreshRemote(userIdRef.current, userEmailRef.current)
      }
    }, SYNC_POLL_MS)

    window.addEventListener('focus', syncIfVisible)
    document.addEventListener('visibilitychange', syncIfVisible)

    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', syncIfVisible)
      document.removeEventListener('visibilitychange', syncIfVisible)
    }
  }, [refreshRemote])

  const signIn = useCallback(async (email: string) => {
    if (!supabase) return

    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: window.location.origin,
      },
    })

    if (error) {
      setSyncStatus((prev) => ({
        ...prev,
        mode: 'error',
        message: error.message,
      }))
      return
    }

    setSyncStatus({
      mode: 'signed-out',
      message: 'Check your email for the sign-in link.',
      userEmail: email,
    })
  }, [])

  const signOut = useCallback(async () => {
    if (!supabase) return
    await supabase.auth.signOut()
  }, [])

  const resolveConflict = useCallback(
    async (strategy: 'local' | 'remote') => {
      const conflict = conflictRef.current
      const userId = userIdRef.current
      if (!conflict || !userId) return

      if (strategy === 'remote') {
        setState(conflict.remote.state)
        markSynced(
          conflict.remote.state,
          conflict.remote.revision,
          userEmailRef.current,
          'Remote version accepted.',
        )
        return
      }

      try {
        setSyncStatus((prev) => ({
          ...prev,
          mode: 'saving',
          message: 'Overwriting remote data...',
        }))
        const saved = await forceRemoteState(
          userId,
          conflict.local,
          conflict.remote.revision,
        )
        if (!saved) return
        setState(conflict.local)
        markSynced(
          conflict.local,
          saved.revision,
          userEmailRef.current,
          'Local version saved to Supabase.',
        )
      } catch (error) {
        setSyncStatus((prev) => ({
          ...prev,
          mode: 'error',
          message:
            error instanceof Error
              ? error.message
              : 'Failed to resolve sync conflict.',
        }))
      }
    },
    [forceRemoteState, markSynced],
  )

  const journeyStats = useMemo(
    () => computeJourneyStats(state, today),
    [state, today],
  )

  const routinesToday = useMemo(
    () =>
      state.items.filter(
        (i) => i.kind === 'routine' && isRoutineDueOnDate(i, today),
      ),
    [state.items, today],
  )

  const tasks = useMemo(
    () => state.items.filter((i) => i.kind === 'task'),
    [state.items],
  )

  const todayTaskEntries = useMemo(
    () => getTodayTaskEntries(tasks, today, state.completions),
    [tasks, today, state.completions],
  )

  const remainingTaskGroups = useMemo(
    () => getRemainingTaskGroups(tasks, today, state.completions),
    [tasks, today, state.completions],
  )

  const isEntryDone = useCallback(
    (completionId: string, perDay: boolean) =>
      isDone(state.completions, completionId, dateKey, perDay),
    [state.completions, dateKey],
  )

  const todayProgress = useMemo(() => {
    const routineIds = routinesToday.map((r) => routineCompletionId(r.id))
    const taskIds = todayTaskEntries
      .filter((e) => !e.completionId.startsWith('remaining:'))
      .map((e) => e.completionId)

    const all = [...routineIds, ...taskIds]
    if (all.length === 0) return 0

    const done = all.filter((id) => {
      const perDay = id.startsWith('r:')
      return isDone(state.completions, id, dateKey, perDay)
    }).length

    return Math.round((done / all.length) * 1000) / 10
  }, [routinesToday, todayTaskEntries, state.completions, dateKey])

  const toggleComplete = useCallback(
    (completionId: string, perDay: boolean) => {
      if (completionId.startsWith('remaining:')) return

      setState((prev) => {
        let next: PlannerState = prev

        if (perDay) {
          const list = prev.completions[dateKey] ?? []
          const has = list.includes(completionId)
          const nextList = has
            ? list.filter((id) => id !== completionId)
            : [...list, completionId]
          next = {
            ...prev,
            completions: { ...prev.completions, [dateKey]: nextList },
            completionMeta: applyCompletionMeta(
              prev.completionMeta,
              completionId,
              dateKey,
              !has,
            ),
          }
        } else {
          const todayList = prev.completions[dateKey] ?? []
          const has = isSubtaskDone(prev.completions, completionId)
          const taskId = taskIdFromCompletionId(completionId)

          if (has) {
            const nextCompletions: Record<string, string[]> = {}
            for (const [k, ids] of Object.entries(prev.completions)) {
              const filtered = ids.filter((id) => id !== completionId)
              if (filtered.length > 0) nextCompletions[k] = filtered
            }
            next = {
              ...prev,
              completions: nextCompletions,
              completionMeta: applyCompletionMeta(
                prev.completionMeta,
                completionId,
                dateKey,
                false,
              ),
            }
            if (taskId) next = restoreIfArchived(next, taskId)
          } else {
            next = {
              ...prev,
              completions: {
                ...prev.completions,
                [dateKey]: [...todayList, completionId],
              },
              completionMeta: applyCompletionMeta(
                prev.completionMeta,
                completionId,
                dateKey,
                true,
              ),
            }
            if (taskId) next = archiveIfComplete(next, taskId)
          }
        }

        return next
      })
    },
    [dateKey],
  )

  const addRoutine = useCallback(
    (title: string, recurrence: Recurrence, note?: string) => {
      const item: PlannerItem = {
        id: newId(),
        title: title.trim(),
        kind: 'routine',
        recurrence,
        note: note?.trim() || undefined,
        createdAt: new Date().toISOString(),
      }
      setState((prev) => ({ ...prev, items: [...prev.items, item] }))
    },
    [],
  )

  const addTask = useCallback(
    (
      title: string,
      deadline: string,
      subtasks: Omit<SubTask, 'id'>[],
      note?: string,
    ) => {
      const item: PlannerItem = {
        id: newId(),
        title: title.trim(),
        kind: 'task',
        deadline,
        subtasks: subtasks.map((s) => ({
          id: newId(),
          title: s.title.trim(),
          dueDate: s.dueDate,
        })),
        note: note?.trim() || undefined,
        createdAt: new Date().toISOString(),
      }
      setState((prev) => ({ ...prev, items: [...prev.items, item] }))
    },
    [],
  )

  const updateItem = useCallback((id: string, patch: Partial<PlannerItem>) => {
    setState((prev) => {
      let next: PlannerState = {
        ...prev,
        items: prev.items.map((i) => (i.id === id ? { ...i, ...patch } : i)),
      }
      const updated = next.items.find((i) => i.id === id)
      if (updated?.kind === 'task') {
        next = archiveIfComplete(next, id)
      }
      const archived = next.completedTasks.find((c) => c.id === id)
      if (archived) {
        next = {
          ...next,
          completedTasks: next.completedTasks.map((c) =>
            c.id === id ? { ...c, task: { ...c.task, ...patch } } : c,
          ),
        }
      }
      return next
    })
  }, [])

  const removeItem = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      items: prev.items.filter((i) => i.id !== id),
      completedTasks: prev.completedTasks.filter((c) => c.id !== id),
      completions: Object.fromEntries(
        Object.entries(prev.completions).map(([k, ids]) => [
          k,
          ids.filter((x) => !x.includes(id)),
        ]),
      ),
      completionMeta: Object.fromEntries(
        Object.entries(prev.completionMeta).filter(
          ([key]) => !key.includes(id),
        ),
      ),
    }))
  }, [])

  const setJourneyStart = useCallback((isoDate: string) => {
    setState((prev) => ({ ...prev, journeyStart: isoDate }))
  }, [])

  return {
    state,
    today,
    dateKey,
    journeyStats,
    routinesToday,
    todayTaskEntries,
    remainingTaskGroups,
    todayProgress,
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
  }
}
