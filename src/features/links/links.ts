import { Bookmark, Calendar, ListChecks, type LucideIcon, MessageCircle, Repeat, StickyNote, Target } from 'lucide-react'
import type { TileTone } from '../../components/IconTile'
import { addDays, dueLabel, parseISODate, shiftISODate, WEEKDAYS } from '../../lib/utils'
import { occursOn, visibleEvents } from '../../store/selectors'
import { updateData } from '../../store/useApp'
import { toast } from '../../store/useToast'
import type { CalendarEvent, Ref, RefKind, UserData } from '../../store/types'
import { fold } from '../agent/language'
import { FEED_ID, isKept } from '../chat/engine'

export interface Linked {
  ref: Ref
  kind: RefKind
  title: string
  meta: string
  to: string
  done?: boolean
}

export const KINDS: Record<RefKind, { label: string; icon: LucideIcon; tone: TileTone }> = {
  task: { label: 'Việc', icon: ListChecks, tone: 'blue' },
  event: { label: 'Lịch', icon: Calendar, tone: 'coral' },
  note: { label: 'Ghi chú', icon: StickyNote, tone: 'amber' },
  goal: { label: 'Mục tiêu', icon: Target, tone: 'teal' },
  habit: { label: 'Thói quen', icon: Repeat, tone: 'teal' },
  memory: { label: 'Ký ức', icon: Bookmark, tone: 'accent' },
  chat: { label: 'Trò chuyện', icon: MessageCircle, tone: 'neutral' },
}

// Lần diễn ra gần nhất từ hôm nay trở đi; lịch một lần đã qua thì trả về đúng ngày của nó.
export const nextDate = (event: CalendarEvent) => {
  const today = addDays(0)
  if (!event.recurring && event.date) return event.date
  for (let day = 0; day < 7; day++) {
    const date = shiftISODate(today, day)
    if (occursOn(event, date)) return date
  }
  return today
}

const eventMeta = (event: CalendarEvent) => `${event.recurring ? WEEKDAYS[event.weekday] : dueLabel(nextDate(event))}, ${event.start}`

// Mọi mục có thể nối, kèm tên, dòng phụ và nơi mở.
export function everything(data: UserData): Linked[] {
  const item = (kind: RefKind, id: string, title: string, meta: string, to: string, done?: boolean): Linked => ({ ref: `${kind}:${id}`, kind, title, meta, to, done })
  return [
    ...data.tasks.map((task) => item('task', task.id, task.title, task.status === 'Cần làm' ? [dueLabel(task.due), task.due && task.time].filter(Boolean).join(', ') : task.status, `/space/tasks/${task.id}`, task.status === 'Đã xong')),
    ...visibleEvents(data).map((event) => item('event', event.id, event.title, eventMeta(event), `/space/calendar/${event.id}`)),
    ...data.notes.map((note) => item('note', note.id, note.title, dueLabel(note.createdAt), `/space/notes/${note.id}`)),
    ...data.goals.map((goal) => item('goal', goal.id, goal.title, `${goal.progress}%`, `/space/goals/${goal.id}`)),
    ...data.habits.map((habit) => item('habit', habit.id, habit.title, habit.doneDates.includes(addDays(0)) ? 'Hôm nay đã làm' : 'Hôm nay chưa làm', '/space/goals')),
    ...data.memories.filter((memory) => memory.status === 'active').map((memory) => item('memory', memory.id, memory.content, memory.source, `/memory?m=${memory.id}`)),
    ...data.conversations.filter((chat) => chat.id !== FEED_ID && isKept(chat)).map((chat) => item('chat', chat.id, chat.title, dueLabel(chat.updatedAt), `/chat/thread?c=${chat.id}`)),
  ]
}

const other = ([a, b]: [Ref, Ref], me: Ref) => (a === me ? b : b === me ? a : undefined)

// Từ quá chung thì không tính là liên quan.
const COMMON = new Set('chuan bi hoan thanh bai viec cho cua minh ban va la o voi cho den tu vao trong ngay tuan buoi cuoc cac nhung mot hai ba lai di lam xem viet gui cach can tom tat de chu thich muon hay thuong dang truoc sau moi phut nhat'.split(' '))
const tokens = (text: string) => new Set(fold(text).split(/[^a-z0-9]+/).filter((word) => word.length > 1 && !COMMON.has(word)))

// Mục đã nối, và vài mục MIRA đoán là liên quan vì có từ hai từ trùng nhau trong tên.
export function relatedTo(me: Ref, data: UserData) {
  const all = everything(data)
  const self = all.find((item) => item.ref === me)
  const ids = new Set(data.links.map((link) => other(link, me)).filter(Boolean))
  const order = Object.keys(KINDS)
  const linked = all.filter((item) => ids.has(item.ref)).sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind))
  const mine = tokens(self?.title ?? '')
  const seen = new Set([...linked.map((item) => `${item.kind}${item.title}`), `${self?.kind}${self?.title}`])
  const guesses = all
    .filter((item) => item.ref !== me && !ids.has(item.ref))
    .map((item) => ({ item, score: [...tokens(item.title)].filter((word) => mine.has(word)).length }))
    .filter(({ score }) => score >= 2)
    .sort((a, b) => b.score - a.score)
    .map(({ item }) => item)
    // Lịch lặp nhiều buổi trong tuần chỉ gợi ý một lần.
    .filter((item) => !seen.has(`${item.kind}${item.title}`) && seen.add(`${item.kind}${item.title}`))
    .slice(0, 3)
  return { all, self, linked, guesses }
}

export const addLink = (data: UserData, a: Ref, b: Ref) => {
  if (!data.links.some((link) => other(link, a) === b)) data.links.push([a, b])
}
const dropLink = (data: UserData, a: Ref, b: Ref) => {
  data.links = data.links.filter((link) => other(link, a) !== b)
}

export function connect(a: Ref, b: Linked) {
  updateData((data) => addLink(data, a, b.ref))
  toast(`Đã nối với “${b.title}”`, () => updateData((data) => dropLink(data, a, b.ref)))
}

export function disconnect(a: Ref, b: Linked) {
  updateData((data) => dropLink(data, a, b.ref))
  toast(`Đã bỏ nối “${b.title}”`, () => updateData((data) => addLink(data, a, b.ref)))
}

export const dayLabel = (iso: string) => (iso === addDays(0) ? 'Hôm nay' : iso === addDays(1) ? 'Ngày mai' : iso === addDays(-1) ? 'Hôm qua' : `${WEEKDAYS[parseISODate(iso).getDay()]}, ${dueLabel(iso)}`)
