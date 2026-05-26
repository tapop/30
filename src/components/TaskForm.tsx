import { useState } from 'react'
import type { PlannerItem } from '../types'
import { toDateKey } from '../utils/date'
import { taskProgress } from '../utils/tasks'

const Box = ['d', 'i', 'v'].join('') as 'div'

interface SubTaskDraft {
  key: string
  title: string
  dueDate: string
}

interface Props {
  editing?: PlannerItem | null
  completions?: Record<string, string[]>
  onSubmit: (
    title: string,
    deadline: string,
    subtasks: { title: string; dueDate: string }[],
    note?: string,
  ) => void
  onCancelEdit?: () => void
}

function emptySubDraft(): SubTaskDraft {
  return { key: crypto.randomUUID(), title: '', dueDate: '' }
}

export function TaskForm({
  editing,
  completions = {},
  onSubmit,
  onCancelEdit,
}: Props) {
  const [title, setTitle] = useState(editing?.title ?? '')
  const [note, setNote] = useState(editing?.note ?? '')
  const [deadline, setDeadline] = useState(
    editing?.deadline ?? toDateKey(new Date()),
  )
  const [subtasks, setSubtasks] = useState<SubTaskDraft[]>(() => {
    if (editing?.subtasks?.length) {
      return editing.subtasks.map((s) => ({
        key: s.id,
        title: s.title,
        dueDate: s.dueDate,
      }))
    }
    return [emptySubDraft()]
  })

  const isEdit = Boolean(editing)
  const progress = editing ? taskProgress(editing, completions) : null

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim() || !deadline) return

    const validSubs = subtasks
      .filter((s) => s.title.trim() && s.dueDate)
      .map((s) => ({ title: s.title.trim(), dueDate: s.dueDate }))

    for (const s of validSubs) {
      if (s.dueDate > deadline) {
        alert('세부 과제 마감일은 과제 최종 마감일 이전이어야 합니다.')
        return
      }
    }

    onSubmit(title, deadline, validSubs, note)
    if (!isEdit) {
      setTitle('')
      setNote('')
      setDeadline(toDateKey(new Date()))
      setSubtasks([emptySubDraft()])
    }
  }

  const updateSub = (key: string, patch: Partial<SubTaskDraft>) => {
    setSubtasks((prev) =>
      prev.map((s) => (s.key === key ? { ...s, ...patch } : s)),
    )
  }

  const removeSub = (key: string) => {
    setSubtasks((prev) =>
      prev.length <= 1 ? prev : prev.filter((s) => s.key !== key),
    )
  }

  return (
    <form className="item-form" onSubmit={handleSubmit}>
      <h3>{isEdit ? '과제 수정' : '과제 추가'}</h3>

      {progress && progress.total > 0 && (
        <Box className="task-progress-preview">
          <Box className="progress-row">
            <span>진행도</span>
            <span className="progress-pct">{progress.percent}%</span>
          </Box>
          <Box className="progress-track">
            <Box
              className="progress-fill task"
              style={{ width: `${progress.percent}%` }}
            />
          </Box>
          <p className="progress-hint">
            세부 과제 {progress.done}/{progress.total} 완료
          </p>
        </Box>
      )}

      <label>
        <span>과제명</span>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="예: 레포트 작성"
          required
        />
      </label>

      <label>
        <span>최종 마감일</span>
        <input
          type="date"
          value={deadline}
          onChange={(e) => setDeadline(e.target.value)}
          required
        />
      </label>

      <label>
        <span>메모 (선택)</span>
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="간단한 설명"
        />
      </label>

      <fieldset className="subtasks-field">
        <legend>세부 과제</legend>
        <p className="field-hint">
          단계별 마감일을 설정하세요. 오늘 날짜와 일치하면 「오늘의 과제」에,
          이후 날짜는 「잔여 업무」에 표시됩니다.
        </p>
        <ul className="subtask-list">
          {subtasks.map((sub, index) => (
            <li key={sub.key}>
              <span className="sub-index">{index + 1}</span>
              <input
                value={sub.title}
                onChange={(e) => updateSub(sub.key, { title: e.target.value })}
                placeholder="예: 초고 작성"
              />
              <input
                type="date"
                value={sub.dueDate}
                max={deadline}
                onChange={(e) =>
                  updateSub(sub.key, { dueDate: e.target.value })
                }
              />
              <button
                type="button"
                className="btn-icon"
                onClick={() => removeSub(sub.key)}
                aria-label="세부 과제 삭제"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
        <button
          type="button"
          className="btn ghost add-sub"
          onClick={() => setSubtasks((prev) => [...prev, emptySubDraft()])}
        >
          + 세부 과제 추가
        </button>
      </fieldset>

      <Box className="form-actions">
        {isEdit && onCancelEdit && (
          <button type="button" className="btn ghost" onClick={onCancelEdit}>
            취소
          </button>
        )}
        <button type="submit" className="btn primary">
          {isEdit ? '저장' : '추가'}
        </button>
      </Box>
    </form>
  )
}
