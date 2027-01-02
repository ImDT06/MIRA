import { addDays, dueLabel, uid } from '../../lib/utils'
import { logActivity } from '../../store/log'
import { getData, updateData, useApp } from '../../store/useApp'
import { peekLastUndo, takeLastUndo, toast, useToast } from '../../store/useToast'
import type { Activity, AgentOp, Collection, ConfirmCard, Goal, Habit, Mood, Personality, Task, ThemePref, UndoData, UserData, WorkflowId } from '../../store/types'
import { patchCard, undoActivity, undoEntry, type MessageRef } from '../chat/actions'
import { deleteMemory } from '../memory/actions'

type Listed = { id: string; title: string }
export const listOf = (data: UserData, collection: Collection) => data[collection] as Listed[]

const NOUN: Record<Collection, string> = { tasks: 'việc', notes: 'ghi chú', goals: 'mục tiêu', habits: 'thói quen', events: 'sự kiện' }
export const nounOf = (collection: Collection) => NOUN[collection]

const done = (text: string) => `Đã ${text.charAt(0).toLowerCase()}${text.slice(1)}`

// Sửa dữ liệu, ghi Nhật ký và cho hoàn tác; dùng cho mọi thao tác MIRA làm theo lời nhắn.
export function perform(text: string, recipe: (data: UserData) => UndoData | undefined, origin?: Activity['origin']) {
  let entryId = ''
  let undoable = false
  updateData((data) => {
    const undo = recipe(data)
    undoable = Boolean(undo)
    entryId = logActivity(data, { text, permission: 'Trong MIRA', undo, origin, irreversible: undo ? undefined : true })
  })
  toast(done(text), undoable ? () => undoEntry(entryId) : undefined)
}

const patchItem = (text: string, collection: Collection, id: string, patch: Record<string, unknown>, origin?: Activity['origin']) =>
  perform(
    text,
    (data) => {
      const item = listOf(data, collection).find((entry) => entry.id === id) as (Listed & Record<string, unknown>) | undefined
      if (!item) return undefined
      const from = Object.fromEntries(Object.keys(patch).map((key) => [key, item[key]]))
      Object.assign(item, patch)
      return { kind: 'patch', collection, id, from }
    },
    origin,
  )

export const completeTask = (task: Task) => patchItem(`Đánh dấu xong “${task.title}”`, 'tasks', task.id, { status: 'Đã xong' })

export const markHabit = (habit: Habit) => patchItem(`Ghi nhận “${habit.title}” hôm nay`, 'habits', habit.id, { doneDates: [...habit.doneDates, addDays(0)] })

export const setGoalProgress = (goal: Goal, progress: number) =>
  patchItem(`Cập nhật “${goal.title}” lên ${progress}%`, 'goals', goal.id, { progress, status: progress >= 100 ? 'Hoàn thành' : 'Đang thực hiện' })

// Mục trong thẻ xác nhận có thể đã bị xóa từ chỗ khác trước khi người dùng đồng ý.
export const opStillValid = (op: AgentOp, data: UserData = getData()) => {
  if (op.type === 'remove') return listOf(data, op.collection).some((item) => item.id === op.id)
  if (op.type === 'forget') return data.memories.some((memory) => memory.id === op.id)
  if (op.type === 'retime') return data.tasks.some((task) => task.id === op.id)
  return true
}

function runOp(op: AgentOp, origin: MessageRef) {
  const data = getData()
  if (op.type === 'remove') {
    const item = listOf(data, op.collection).find((entry) => entry.id === op.id)
    if (!item) return
    perform(
      `Xóa ${NOUN[op.collection]} “${item.title}”`,
      (draft) => {
        const list = listOf(draft, op.collection)
        list.splice(
          list.findIndex((entry) => entry.id === op.id),
          1,
        )
        return { kind: 'restore', collection: op.collection, item }
      },
      origin,
    )
  } else if (op.type === 'forget') {
    // Không giữ bản sao của ký ức đã xóa, kể cả trong Nhật ký.
    deleteMemory(op.id)
    updateData((draft) => void logActivity(draft, { text: 'Xóa 1 ký ức', permission: 'Trong MIRA', irreversible: true }))
  } else if (op.type === 'retime') {
    const task = data.tasks.find((entry) => entry.id === op.id)
    if (task) patchItem(`Đổi hạn “${task.title}” sang ${dueLabel(op.due).toLowerCase()}, ${op.time}`, 'tasks', op.id, { due: op.due, time: op.time }, origin)
  } else {
    const id = uid()
    const goal = op.type === 'add-goal'
    perform(
      `Thêm ${goal ? 'mục tiêu' : 'thói quen'} “${op.title}”`,
      (draft) => {
        if (goal) draft.goals.push({ id, title: op.title, progress: 0, status: 'Đang thực hiện' })
        else draft.habits.push({ id, title: op.title, doneDates: [] })
        return { kind: 'drop', collection: goal ? 'goals' : 'habits', id }
      },
      origin,
    )
  }
}

export function executeConfirm(ref: MessageRef) {
  let op: AgentOp | undefined
  patchCard(ref, 'confirm', (card: ConfirmCard, data) => {
    const valid = opStillValid(card.op, data)
    card.state = valid ? 'done' : 'rejected'
    if (valid) op = { ...card.op }
  })
  if (op) runOp(op, ref)
  else useToast.getState().show({ text: 'Mục này đã thay đổi nên mình không làm gì', kind: 'error' })
}

// Các thay đổi nhỏ trong Cài đặt: làm ngay, hoàn tác được, không ghi vào Nhật ký.
const swap = (text: string, apply: (data: UserData) => void, restore: (data: UserData) => void) => {
  updateData(apply)
  toast(done(text), () => updateData(restore))
}

export function changeTheme(theme: ThemePref) {
  const { theme: previous, setTheme } = useApp.getState()
  setTheme(theme)
  toast(`Đã đổi sang giao diện ${theme === 'dark' ? 'tối' : theme === 'light' ? 'sáng' : 'theo máy'}`, () => setTheme(previous))
}

export function changePersonality(personality: Personality) {
  const previous = getData().settings.personality
  swap(
    `Đổi tính cách sang ${personality.toLowerCase()}`,
    (data) => void (data.settings.personality = personality),
    (data) => void (data.settings.personality = previous),
  )
}

export function changeNotifications(enabled: boolean) {
  const previous = getData().settings.notifications
  swap(
    `${enabled ? 'Bật' : 'Tắt'} thông báo`,
    (data) => void (data.settings.notifications = enabled),
    (data) => void (data.settings.notifications = previous),
  )
}

export function changeSlow(enabled: boolean) {
  const previous = getData().slowDate
  swap(
    `${enabled ? 'Bật' : 'Tắt'} chế độ chậm lại`,
    (data) => void (data.slowDate = enabled ? addDays(0) : null),
    (data) => void (data.slowDate = previous),
  )
}

export function changeWorkflow(id: WorkflowId, enabled: boolean) {
  const workflow = getData().workflows.find((item) => item.id === id)
  if (!workflow) return
  const set = (value: boolean) => (data: UserData) => {
    const target = data.workflows.find((item) => item.id === id)
    if (target) target.enabled = value
  }
  swap(`${enabled ? 'Bật' : 'Tắt'} ${workflow.title}`, set(enabled), set(workflow.enabled))
}

export function saveMood(mood: Mood | null) {
  const { checkin, slowDate } = getData()
  swap(
    mood ? `Ghi nhận hôm nay bạn thấy ${mood.toLowerCase()}` : 'Bỏ qua check-in hôm nay',
    (data) => {
      data.checkin = { date: addDays(0), mood }
      if (mood === 'Mệt') data.slowDate = addDays(0)
    },
    (data) => {
      data.checkin = checkin
      data.slowDate = slowDate
    },
  )
}

// Việc sẽ được hoàn tác khi người dùng nhắn “hoàn tác”: việc vừa làm, hoặc mục gần nhất trong Nhật ký.
export function nextUndo(data: UserData): { text: string; run: () => void } | null {
  const last = peekLastUndo()
  if (last) {
    return {
      text: last.text,
      run: () => {
        takeLastUndo()?.run()
        toast('Đã hoàn tác')
      },
    }
  }
  const entry = data.activity.find((item) => item.undo && !item.undone && !item.irreversible && (item.permission !== 'Google Calendar' || data.connections.calendar))
  return entry ? { text: entry.text, run: () => undoActivity(entry) } : null
}
