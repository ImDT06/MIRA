import { addDays, clockNow, dueLabel, toMinutes, uid } from '../../lib/utils'
import { logActivity } from '../../store/log'
import { isOpenTask, occursOn, visibleEvents } from '../../store/selectors'
import { getData, updateData } from '../../store/useApp'
import { useSim } from '../../store/useSim'
import { useToast, toast } from '../../store/useToast'
import type { Activity, Card, RescheduleItem, Slot, UserData } from '../../store/types'
import type { ActionSummary } from '../permissions/ActionConfirm'
import { addLink } from '../links/links'
import { findConversation } from './engine'

export interface MessageRef {
  conversationId: string
  messageId: string
}

export const patchCard = <K extends Card['kind']>(
  ref: MessageRef,
  kind: K,
  recipe: (card: Extract<Card, { kind: K }>, data: UserData) => void,
) =>
  updateData((data) => {
    const message = findConversation(data, ref.conversationId)?.messages.find((item) => item.id === ref.messageId)
    if (message?.card?.kind === kind) recipe(message.card as Extract<Card, { kind: K }>, data)
  })

export function swapSlot(ref: MessageRef, takenId: string, replacement: Slot) {
  patchCard(ref, 'schedule', (card) => {
    card.slots = card.slots.map((slot) => (slot.id === takenId ? replacement : slot)).sort((a, b) => a.weekday - b.weekday)
    card.alternatives = card.alternatives.filter((slot) => slot.id !== replacement.id)
  })
}

export function addIeltsGoal(ref: MessageRef) {
  const goalId = uid()
  patchCard(ref, 'schedule', (card, data) => {
    card.goalId = goalId
    data.goals.push({ id: goalId, title: 'IELTS 6.5', progress: 0, status: 'Đang thực hiện' })
  })
  toast('Đã thêm mục tiêu IELTS 6.5', () =>
    patchCard(ref, 'schedule', (card, data) => {
      card.goalId = undefined
      data.goals = data.goals.filter((goal) => goal.id !== goalId)
    }),
  )
}

// Hoàn tác dùng chung cho snackbar và Nhật ký hành động; thẻ hoặc lần chạy gốc trở về “Đang chờ xác nhận”.
export const undoEntry = (id: string) =>
  updateData((data) => {
    const entry = data.activity.find((item) => item.id === id)
    if (!entry?.undo || entry.undone) return
    const { undo, origin } = entry
    if (undo.kind === 'events') data.events = data.events.filter((event) => !undo.ids.includes(event.id))
    if (undo.kind === 'note') data.notes = data.notes.filter((note) => note.id !== undo.noteId)
    if (undo.kind === 'newTask') data.tasks = data.tasks.filter((task) => task.id !== undo.taskId)
    if (undo.kind === 'tasks') {
      for (const { taskId, from } of undo.items) {
        const task = data.tasks.find((item) => item.id === taskId)
        if (task) task.due = from
      }
    }
    if (undo.kind === 'restore') (data[undo.collection] as Array<{ id: string }>).push(undo.item)
    if (undo.kind === 'drop') {
      const list = data[undo.collection] as Array<{ id: string }>
      const index = list.findIndex((item) => item.id === undo.id)
      if (index >= 0) list.splice(index, 1)
    }
    if (undo.kind === 'reminder') {
      data.reminders = data.reminders.filter((item) => item.id !== undo.id)
      if (undo.from) data.reminders.push(undo.from)
    }
    if (undo.kind === 'plan') {
      data.tasks = data.tasks.filter((task) => !undo.tasks.includes(task.id))
      data.events = data.events.filter((event) => !undo.events.includes(event.id))
      const task = undo.steps && data.tasks.find((item) => item.id === undo.steps?.taskId)
      if (task) task.steps = undo.steps?.from
    }
    if (undo.kind === 'patch') {
      const item = (data[undo.collection] as Array<{ id: string }>).find(({ id: itemId }) => itemId === undo.id)
      if (item) Object.assign(item, undo.from)
    }
    entry.undone = true
    if (!origin) return
    if ('messageId' in origin) {
      const card = findConversation(data, origin.conversationId)?.messages.find((item) => item.id === origin.messageId)?.card
      if (card?.kind === 'schedule' || card?.kind === 'reschedule' || card?.kind === 'note' || card?.kind === 'task' || card?.kind === 'confirm' || card?.kind === 'plan') card.state = 'draft'
    } else {
      const run = data.workflows.find((item) => item.id === origin.workflowId)?.runs.find((item) => item.id === origin.runId)
      if (run?.proposal) run.proposal.state = 'pending'
    }
  })

export const undoActivity = (entry: Activity) => {
  undoEntry(entry.id)
  toast('Đã hoàn tác')
}

const slotTaken = (data: UserData, slot: Slot, date?: string) =>
  visibleEvents(data).some((event) => (date ? occursOn(event, date) : event.weekday === slot.weekday) && toMinutes(event.start) < toMinutes(slot.end) && toMinutes(event.end) > toMinutes(slot.start))

// Kiểm tra lại lịch ngay trước khi tạo; trả về khung bị trùng nếu có.
export function findConflict(slots: Slot[], alternatives: Slot[], date?: string): { taken: Slot; replacement?: Slot } | null {
  const data = getData()
  const sim = useSim.getState()
  const taken = slots.find((slot) => slotTaken(data, slot, date)) ?? (sim.scheduleConflict ? slots[0] : undefined)
  if (!taken) return null
  sim.set({ scheduleConflict: false })
  return { taken, replacement: alternatives.find((slot) => !slotTaken(data, slot, date)) }
}

export function executeSchedule(ref: MessageRef) {
  let count = 0
  let entryId = ''
  patchCard(ref, 'schedule', (card, data) => {
    card.onGoogle = data.connections.calendar
    const ids = card.slots.map((slot) => {
      const id = uid()
      data.events.push({ id, title: card.title, weekday: slot.weekday, start: slot.start, end: slot.end, source: 'mira', recurring: !card.date, date: card.date })
      return id
    })
    count = ids.length
    card.state = 'done'
    entryId = logActivity(data, {
      text: `Tạo ${count} sự kiện “${card.title}”`,
      permission: card.onGoogle ? 'Google Calendar' : 'Trong MIRA',
      undo: { kind: 'events', ids },
      origin: ref,
    })
  })
  toast(`Đã tạo ${count} sự kiện`, () => undoEntry(entryId))
}

export const dayName = (iso: string) => (iso === addDays(1) ? 'mai' : iso === addDays(0) ? 'hôm nay' : `ngày ${dueLabel(iso)}`)

// Các việc trong đề xuất vẫn còn nguyên như lúc đề xuất.
export const stillMovable = (proposed: RescheduleItem[], { tasks }: Pick<UserData, 'tasks'> = getData()) =>
  proposed.filter(({ taskId, from }) => tasks.some((task) => task.id === taskId && task.due === from && isOpenTask(task)))

// Dời hạn việc, dùng cho thẻ trong chat và đề xuất trong kết quả workflow.
// Việc đã xong, đã xóa hoặc đã đổi hạn từ lúc đề xuất thì bỏ qua, không ghi đè thay đổi của người dùng.
export function moveTasks(proposed: RescheduleItem[], origin: NonNullable<Activity['origin']>, mark: (data: UserData, moved: RescheduleItem[]) => void) {
  const items = stillMovable(proposed)
  if (items.length === 0) {
    updateData((data) => mark(data, []))
    useToast.getState().show({ text: 'Các việc này đã thay đổi nên mình không dời gì', kind: 'error' })
    return
  }
  let entryId = ''
  const target = dayName(items[0]?.to ?? '')
  updateData((data) => {
    for (const { taskId, to } of items) {
      const task = data.tasks.find((candidate) => candidate.id === taskId)
      if (task) task.due = to
    }
    mark(data, items)
    entryId = logActivity(data, {
      text: `Dời ${items.length} việc sang ${target}`,
      permission: 'Trong MIRA',
      undo: { kind: 'tasks', items: items.map(({ taskId, from }) => ({ taskId, from })) },
      origin,
    })
  })
  toast(`Đã dời ${items.length} việc sang ${target}`, () => undoEntry(entryId))
}

export function executeReschedule(ref: MessageRef, items: RescheduleItem[]) {
  moveTasks(items, ref, (data, moved) => {
    const card = findConversation(data, ref.conversationId)?.messages.find((item) => item.id === ref.messageId)?.card
    if (card?.kind !== 'reschedule') return
    card.state = moved.length ? 'done' : 'rejected'
    if (moved.length) card.items = moved
  })
}

export function executeNote(ref: MessageRef) {
  const noteId = uid()
  let entryId = ''
  patchCard(ref, 'note', (card, data) => {
    data.notes.unshift({ id: noteId, title: card.title, body: card.body, createdAt: addDays(0), source: 'mira' })
    card.noteId = noteId
    if (card.about) addLink(data, card.about, `note:${noteId}`)
    card.state = 'done'
    entryId = logActivity(data, { text: `Tạo ghi chú “${card.title}”`, permission: 'Trong MIRA', undo: { kind: 'note', noteId }, origin: ref })
  })
  toast('Đã tạo 1 ghi chú', () => undoEntry(entryId))
}

export function executeTask(ref: MessageRef) {
  const taskId = uid()
  let entryId = ''
  patchCard(ref, 'task', (card, data) => {
    data.tasks.unshift({ id: taskId, title: card.title, due: card.due, time: card.time, priority: card.priority, status: 'Cần làm', source: 'mira' })
    card.taskId = taskId
    // Việc có giờ hẹn thì tới giờ MIRA nhắc luôn.
    if (card.due && card.time) data.reminders.push({ id: uid(), title: card.title, at: new Date(`${card.due}T${card.time}`).toISOString(), setAt: new Date().toISOString(), state: 'waiting', taskId })
    card.state = 'done'
    entryId = logActivity(data, { text: `Tạo việc “${card.title}”`, permission: 'Trong MIRA', undo: { kind: 'newTask', taskId }, origin: ref })
  })
  toast('Đã thêm 1 việc', () => undoEntry(entryId))
}

// Gỡ thẻ khỏi tin nhắn khi người dùng đã chuyển sang cách làm khác.
export const dropCard = (ref: MessageRef) =>
  updateData((data) => {
    const message = findConversation(data, ref.conversationId)?.messages.find((item) => item.id === ref.messageId)
    if (message) message.card = undefined
  })

export const rejectCard = (ref: MessageRef, kind: 'schedule' | 'reschedule' | 'note' | 'task' | 'confirm' | 'plan') =>
  patchCard(ref, kind, (card) => {
    card.state = 'rejected'
  })

export const discardEmail = (ref: MessageRef) =>
  patchCard(ref, 'email', (card, data) => {
    card.state = 'discarded'
    const conversation = findConversation(data, ref.conversationId)
    if (conversation?.ctx.emailMessageId === ref.messageId) conversation.ctx.emailMessageId = undefined
  })

// Nội dung sheet S09. Chỉ gửi email mới cần bước này vì không hoàn tác được.
export const describeEmail = (card: Extract<Card, { kind: 'email' }>): ActionSummary => ({
  title: 'Gửi email này?',
  rows: [
    { label: 'Tới', value: card.to },
    { label: 'Tiêu đề', value: card.subject },
    { label: 'Nội dung', value: card.body },
    { label: 'Quyền dùng', value: 'Gmail: gửi email thay bạn' },
  ],
  permission: 'gmail',
  confirmLabel: 'Gửi',
})

export function executeEmail(ref: MessageRef) {
  const sim = useSim.getState()
  if (sim.sendFailure) {
    sim.set({ sendFailure: false })
    patchCard(ref, 'email', (card) => {
      card.state = 'failed'
    })
    useToast.getState().show({ text: 'Chưa gửi được email', kind: 'error' })
    return
  }
  patchCard(ref, 'email', (card, data) => {
    card.state = 'sent'
    card.sentAt = clockNow()
    logActivity(data, { text: `Gửi email tới ${card.to}`, permission: 'Gmail', irreversible: true })
  })
  toast('Đã gửi email')
}
