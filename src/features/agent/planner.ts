import { addDays, dueLabel, fromMinutes, parseISODate, toMinutes, uid, WEEKDAYS } from '../../lib/utils'
import { isOpenTask, isSlow, occursOn, PRIORITY_RANK, visibleEvents } from '../../store/selectors'
import { getData } from '../../store/useApp'
import { useToast } from '../../store/useToast'
import type { CalendarEvent, Goal, Memory, Note, PlanCard, PlanItem, Ref, Task, UserData } from '../../store/types'
import { patchCard, type MessageRef } from '../chat/actions'
import type { Reply } from '../chat/script'
import { addLink } from '../links/links'
import { capitalize, certain, cut, find, fold } from './language'
import { perform } from './operations'

// Lập kế hoạch: MIRA đọc lịch, ghi chú đã nối và trí nhớ, rồi đề xuất một gói gồm các bước và giờ làm.
// Bản demo suy luận bằng luật; thay bằng gọi mô hình thật ở đây, phần thẻ và thực thi giữ nguyên.

type Window = [from: number, to: number]
const DAY: Window = [8 * 60, 21 * 60 + 30]
const PARTS: Array<[RegExp, string, Window]> = [
  [/\bsang\b/, 'buổi sáng', [7 * 60, 11 * 60 + 30]],
  [/\bchieu\b/, 'buổi chiều', [13 * 60, 18 * 60]],
  [/\btoi\b/, 'buổi tối', [18 * 60 + 30, 22 * 60]],
]

const TEMPLATES: Array<[RegExp, string[]]> = [
  [/\b(thuyet trinh|slide)\b/, ['Chốt ba ý chính', 'Làm slide nháp', 'Tập nói to một lượt', 'Chuẩn bị ba câu hỏi khó']],
  [/\b(bao cao|luan van|tieu luan)\b/, ['Lập dàn ý', 'Viết bản nháp', 'Nhờ một người đọc góp ý', 'Sửa lại và nộp']],
  [/\b(hoc bong|ho so)\b/, ['Kiểm tra giấy tờ còn thiếu', 'Xin thư giới thiệu', 'Viết bài luận', 'Nộp hồ sơ']],
  [/\b(thu|mail|email|don)\b/, ['Ghi ra ba ý muốn nói', 'Viết bản nháp', 'Đọc lại và gửi']],
  [/\b(doc|sach|tai lieu)\b/, ['Chọn phần cần đọc', 'Đọc và gạch ý chính', 'Ghi lại ba ý đáng nhớ']],
  [/\b(chay|tap|km)\b/, ['Chọn hai buổi cố định mỗi tuần', 'Bắt đầu với quãng ngắn', 'Ghi lại kết quả sau mỗi buổi']],
  [/\b(on|hoc|ielts|tu vung|thi)\b/, ['Xem lại phần lần trước', 'Học phần mới', 'Tự kiểm tra không nhìn vở']],
  [/\b(mua|qua|dat ve|ve)\b/, ['Chốt ngân sách', 'So sánh hai ba lựa chọn', 'Đặt mua']],
  [/^di\b/, ['Chốt ngày đi và số người', 'Đặt xe và chỗ ở', 'Lên danh sách đồ cần mang']],
  [/\b(don|sap xep)\b/, ['Gom mọi thứ về một chỗ', 'Bỏ bớt phần không cần', 'Xếp lại theo nhóm']],
  [/\b(di choi|da ngoai|du lich|sinh nhat|tiec|su kien)\b/, ['Chốt ngày và số người', 'Lên danh sách cần chuẩn bị', 'Phân công và nhắn mọi người']],
]
const FALLBACK = ['Làm rõ thế nào là xong', 'Làm phần dễ nhất trước', 'Kiểm tra lại lần cuối']

const linkedRefs = (data: UserData, me: Ref) => data.links.flatMap(([a, b]) => (a === me ? [b] : b === me ? [a] : []))

// Các mục đã nối và còn tồn tại, MIRA đọc trước khi lên kế hoạch.
export const contextOf = (data: UserData, me: Ref) => {
  const ids = new Set<string>(linkedRefs(data, me))
  return {
    notes: data.notes.filter((note) => ids.has(`note:${note.id}`)),
    events: visibleEvents(data).filter((event) => ids.has(`event:${event.id}`)),
    tasks: data.tasks.filter((task) => ids.has(`task:${task.id}`)),
  }
}

const STOP = new Set('viec bai lam chuan bi hoan thanh cho cua minh ban thich thuong hay vao buoi tu va o truoc dang muon hoc nam lam'.split(' '))
const words = (text: string) => fold(text).split(/[^a-z0-9]+/).filter((word) => word.length > 1 && !STOP.has(word))

// Ký ức nói về cùng chủ đề. Trí nhớ đang tắt thì không dùng.
const memoriesAbout = (data: UserData, title: string): Memory[] => {
  if (!data.memoryEnabled) return []
  const own = new Set(words(title))
  return data.memories.filter((memory) => memory.status === 'active' && words(memory.content).filter((word) => own.has(word)).length >= (/thuyet trinh/.test(fold(memory.content)) ? 2 : 1))
}

const habitOfTime = (memories: Memory[]) => {
  for (const memory of memories) {
    const part = /buoi|vao|toi (thu|chu)/.test(fold(memory.content)) && PARTS.find(([, name]) => memory.content.toLowerCase().includes(name))
    if (part) return { memory, name: part[1], window: part[2] }
  }
  return undefined
}

interface SlotOptions {
  count: number
  // Hạn cuối dạng “2027-01-05 17:00”.
  until?: string
  window?: Window
  skipToday?: boolean
  avoid?: Array<Pick<PlanItem, 'date' | 'start' | 'end'>>
  minutes?: number
  days?: number
}

interface Slot {
  date: string
  start: string
  end: string
}

const LUNCH = { start: '11:45', end: '13:00' }
// Mỗi ngày MIRA xếp tối đa chừng này buổi, cách nhau ít nhất nửa tiếng.
const PER_DAY = 2
const GAP = 30
const SHORT = /\b(mail|email|nhan|goi|gui|tra loi|mua|dat ve|dang ky|don)\b/
// Việc vặt nửa tiếng là đủ, việc cần suy nghĩ thì một tiếng rưỡi.
const lengthOf = (title: string) => (SHORT.test(fold(title)) ? 30 : /\b(bao cao|thuyet trinh|luan|do an|hoc bong)\b/.test(fold(title)) ? 90 : 60)

const nowKey = () => `${addDays(0)} ${fromMinutes(new Date().getHours() * 60 + new Date().getMinutes())}`

// Tìm khung trống trong bảy ngày tới, ưu tiên rải ra các ngày khác nhau.
export function freeSlots(data: UserData, { count, until, window = DAY, skipToday, avoid = [], minutes = 60, days = 7 }: SlotOptions): Slot[] {
  const now = new Date()
  const current = now.getHours() * 60 + now.getMinutes()
  const first: Slot[] = []
  const second: Slot[] = []
  for (let day = skipToday ? 1 : 0; day < days; day++) {
    const date = addDays(day)
    const planned = avoid.filter((item) => item.date === date && item.start && item.end)
    if (planned.length >= PER_DAY) continue
    const busy = [...visibleEvents(data).filter((event) => occursOn(event, date)), LUNCH]
    let taken = 0
    for (let start = Math.max(window[0], day ? 0 : Math.ceil((current + 15) / 30) * 30); start + minutes <= window[1] && taken < 2; start += 30) {
      const slot = { date, start: fromMinutes(start), end: fromMinutes(start + minutes) }
      if (until && `${date} ${slot.end}` > until) break
      if (busy.some((event) => toMinutes(event.start) < start + minutes && start < toMinutes(event.end))) continue
      if (planned.some((item) => toMinutes(item.start!) < start + minutes + GAP && start < toMinutes(item.end!) + GAP)) continue
      ;(taken ? second : first).push(slot)
      taken++
      start += 150
    }
  }
  return [...first, ...second].slice(0, count).sort((a, b) => `${a.date}${a.start}`.localeCompare(`${b.date}${b.start}`))
}

const dueLimit = (task?: Pick<Task, 'due' | 'time'>) => {
  const limit = task?.due ? `${task.due} ${task.time ?? '23:59'}` : ''
  return limit > nowKey() ? limit : undefined
}
const sessions = (title: string, slots: Slot[]): PlanItem[] => slots.map((slot) => ({ id: uid(), kind: 'event', title, ...slot }))
const steps = (titles: string[]): PlanItem[] => titles.map((title) => ({ id: uid(), kind: 'step', title }))

// Ghi chú dàn ý đã nối với việc thì bám theo nó, không thì chia theo loại việc.
function stepTitles(title: string, notes: Note[], have: string[]) {
  const outline = notes.find((note) => /dan y|ke hoach|cac buoc|can chuan bi/.test(fold(note.title)) && tasksIn(note).length > 1)
  const list = outline && /can chuan bi|cac buoc/.test(fold(outline.title))
  const parts = list ? undefined : outline?.body.split('\n').map((line) => line.replace(/^[-*•\d.\s]+/, '').split(':')[0].trim()).filter(Boolean)
  const all = list ? tasksIn(outline).flatMap((item, index, every) => (index === every.length - 1 ? item.split(' và ').map(capitalize) : item)) : parts ? parts.slice(0, 6).map((part) => `Làm phần ${part.charAt(0).toLowerCase()}${part.slice(1)}`) : (TEMPLATES.find(([pattern]) => pattern.test(fold(title)))?.[1] ?? FALLBACK)
  const done = have.map(fold)
  return { outline, titles: all.filter((item) => !done.some((step) => step.includes(fold(item.replace(/^Làm phần /, ''))))) }
}

const noteSource = (note: Note) => ({ text: `Ghi chú “${note.title}”`, to: `/space/notes/${note.id}` })
const CALENDAR = { text: 'Lịch 7 ngày tới', to: '/space/calendar' }

const memorySource = (memory: Memory) => ({ text: `Nhớ rằng bạn ${memory.content.charAt(0).toLowerCase()}${memory.content.slice(1)}`, to: `/memory?m=${memory.id}` })

const draft = (title: string, items: PlanItem[], rest: Partial<PlanCard>): PlanCard => ({ kind: 'plan', title, items, sources: [], state: 'draft', ...rest })
// Nút duyệt đã nằm trên thẻ, nên câu gợi ý chỉ để sửa.
const REPLIES = ['Giờ khác', 'Buổi tối thôi', 'Bắt đầu từ mai']

const reading = (sources: PlanCard['sources']) => ({
  running: 'Đang đọc lịch, ghi chú và trí nhớ…',
  done: `Đã xem ${sources.length} nguồn`,
})

// Buổi lặp hằng tuần cùng chủ đề cũng tính là đã dành giờ cho mục tiêu.
const regular = (data: UserData, title: string, linked: CalendarEvent[]) => {
  const own = new Set(words(title))
  return [...new Set([...linked.filter((event) => !event.date || event.recurring || event.date >= addDays(0)), ...visibleEvents(data).filter((event) => event.recurring && words(event.title).some((word) => own.has(word)))])]
}

type Subject = { task: Task } | { goal: Goal } | { title: string }

// Gói đầy đủ cho một việc, một mục tiêu hoặc một việc hoàn toàn mới: các bước còn thiếu và giờ làm.
function fullPlan(data: UserData, subject: Subject): Reply {
  const task = 'task' in subject ? subject.task : undefined
  const goal = 'goal' in subject ? subject.goal : undefined
  const title = task?.title ?? goal?.title ?? ('title' in subject ? subject.title : '')
  const about: Ref | undefined = task ? `task:${task.id}` : goal ? `goal:${goal.id}` : undefined
  const { notes, events, tasks } = about ? contextOf(data, about) : { notes: [], events: [], tasks: [] }
  const memories = memoriesAbout(data, title)
  const time = habitOfTime(memories)
  const minutes = lengthOf(title)
  const worry = memories.find((memory) => /\blo\b/.test(fold(memory.content)))
  const slow = isSlow(data)

  const have = goal ? tasks.map((item) => item.title) : (task?.steps?.map((step) => step.title) ?? [])
  const { outline, titles } = stepTitles(title, notes, have)
  if (worry && !titles.some((item) => /ba lần/.test(item))) titles.push('Nói to phần mở đầu ba lần cho đỡ run')
  const booked = goal ? regular(data, title, events) : events.filter((event) => event.source !== 'google' && event.date && event.date >= addDays(0))
  const left = (task?.steps?.filter((step) => !step.done).length ?? 0) + titles.length
  const wanted = booked.length ? 0 : goal ? 2 : Math.min(3, Math.max(1, Math.ceil(left / 2)))
  const until = dueLimit(task)
  const options = { count: wanted, until, skipToday: slow, minutes }
  let slots = wanted ? freeSlots(data, { ...options, window: time?.window }) : []
  const fitsHabit = Boolean(time && slots.length)
  if (wanted && !slots.length) slots = freeSlots(data, options)
  const overdue = Boolean(task?.due) && !until
  const late = overdue || wanted > 0 && !slots.length
  if (wanted && !slots.length) slots = freeSlots(data, { count: 1, skipToday: slow, minutes })

  const items = [...(goal ? titles.map((item): PlanItem => ({ id: uid(), kind: 'task', title: item })) : steps(titles)), ...sessions(/^đi\b/i.test(title) ? `Chuẩn bị ${title.charAt(0).toLowerCase()}${title.slice(1)}` : title, slots)]
  const used = [fitsHabit ? time?.memory : undefined, worry].filter((memory): memory is Memory => Boolean(memory))
  const sources = [CALENDAR, ...notes.map(noteSource), ...used.map(memorySource)]
  if (!items.length) return { text: `**${title}** đã đủ bước và có giờ làm rồi: ${booked.map((event) => `${dueLabel(nextOn(event)).toLowerCase()}, ${event.start}`).join('; ')}. Bạn cứ theo đó là ổn.` }

  const why = [
    outline && `Các bước bám theo ghi chú “${outline.title}”.`,
    fitsHabit && `Mình xếp ${time?.name} vì nhớ bạn quen giờ đó.`,
    slow && 'Hôm nay bạn đang chậm lại nên mình bắt đầu từ ngày mai.',
    late && wanted > 0 && task?.due && (overdue ? 'Việc này đã quá hạn nên mình chọn giờ trống sớm nhất.' : 'Trước hạn không còn giờ trống, nên buổi làm rơi sau hạn. Bạn cân nhắc dời hạn nhé.'),
    booked.length > 0 && `Trong lịch đã có “${booked[0].title}” nên mình không xếp thêm giờ.`,
  ].filter(Boolean)
  return {
    tool: reading(sources),
    text: `Đây là kế hoạch cho **${title}**. ${why.join(' ')}`.trim(),
    card: draft(title, items, { about, sources, create: about ? undefined : title }),
    usedMemoryIds: used.length ? used.map((memory) => memory.id) : undefined,
    replies: REPLIES,
  }
}

// Cả tuần hoặc một ngày: mỗi việc sắp tới hạn có một buổi làm, không đụng lịch đã có, không dồn một chỗ.
function rangePlan(data: UserData, day?: number): Reply {
  const today = addDays(0)
  const only = day === undefined ? undefined : addDays(day)
  const open = data.tasks
    .filter((task) => isOpenTask(task) && task.due && task.due <= addDays(6))
    .filter((task) => !contextOf(data, `task:${task.id}`).events.some((event) => event.source === 'mira' && event.date && event.date >= today))
    .sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || a.due.localeCompare(b.due))
  if (!open.length) return { text: 'Việc nào có hạn trong tuần cũng đã có giờ làm, mình không cần xếp thêm gì.' }
  const items: PlanItem[] = []
  const used: Memory[] = []
  let late = 0
  for (const task of open) {
    if (items.length >= (only ? PER_DAY : 8)) break
    const time = habitOfTime(memoriesAbout(data, task.title))
    const until = dueLimit(task)
    const base = { count: 1, skipToday: isSlow(data) && day !== 0, avoid: items, minutes: lengthOf(task.title), days: only ? day! + 1 : 7 }
    const inDay = (slots: Slot[]) => slots.filter((slot) => !only || slot.date === only)
    const all = { ...base, count: 14 }
    const liked = time ? inDay(freeSlots(data, { ...all, until, window: time.window })) : []
    const fits = liked.length ? liked : inDay(freeSlots(data, { ...all, until }))
    const [slot] = fits.length ? fits : inDay(freeSlots(data, all))
    if (!slot) continue
    if (!fits.length && until) late++
    if (liked.length && time && !used.includes(time.memory)) used.push(time.memory)
    items.push({ id: uid(), kind: 'event', title: task.title, ...slot, for: `task:${task.id}` })
  }
  const name = only ? (day ? 'ngày mai' : 'hôm nay') : '7 ngày tới'
  if (!items.length) return { text: `${capitalize(name)} không còn giờ nào trống để xếp thêm việc.`, replies: ['Lên kế hoạch tuần này'] }
  items.sort((a, b) => `${a.date}${a.start}`.localeCompare(`${b.date}${b.start}`))
  const sources = [only ? { text: `Lịch ${name}`, to: `/space/calendar?date=${only}` } : CALENDAR, { text: `${open.length} việc có hạn trong tuần`, to: '/space/tasks' }, ...used.map(memorySource)]
  const notes = [late > 0 && `${late} việc không còn giờ trống trước hạn nên rơi sau hạn.`, items.length < open.length && `Còn ${open.length - items.length} việc mình để lại cho đỡ dồn.`].filter(Boolean)
  return {
    tool: reading(sources),
    text: `Mình chọn ${items.length} việc nên làm ${only ? name : 'trong tuần'}, việc quan trọng giành giờ trước, mỗi ngày không quá ${PER_DAY} buổi. ${notes.join(' ')}`.trim(),
    card: draft(`Kế hoạch ${name}`, items, { sources }),
    usedMemoryIds: used.length ? used.map((memory) => memory.id) : undefined,
    replies: REPLIES,
  }
}

// “Nên làm gì trước?”: chọn một việc và nói vì sao.
function firstReply(data: UserData): Reply {
  const today = addDays(0)
  const score = (task: Task) => (task.due && task.due < today ? 3 : task.due === today ? 4 : task.due === addDays(1) ? 2 : 0) + (2 - PRIORITY_RANK[task.priority]) * 2
  const [first, second] = data.tasks.filter(isOpenTask).sort((a, b) => score(b) - score(a))
  if (!first) return { text: 'Bạn không còn việc nào đang mở. Nghỉ một chút cũng được.' }
  const step = first.steps?.find((item) => !item.done)
  const why = [first.priority === 'Cao' && 'quan trọng', first.due && !dueLimit(first) ? 'đã quá hạn' : first.due === today ? `hạn hôm nay${first.time ? ` lúc ${first.time}` : ''}` : first.due && `hạn ${dueLabel(first.due).toLowerCase()}`].filter(Boolean)
  return {
    text: `Bạn làm **${first.title}** trước nhé${why.length ? `, vì việc này ${why.join(' và ')}` : ''}.${step ? ` Bắt đầu từ bước “${step.title}”.` : ''}${second ? `\n\nSau đó tới **${second.title}**.` : ''}`,
    replies: [`Lên kế hoạch cho ${first.title}`, 'Lên kế hoạch tuần này'],
  }
}

function freeReply(data: UserData): Reply {
  const slots = freeSlots(data, { count: 5, minutes: 90 })
  if (!slots.length) return { text: 'Bảy ngày tới lịch của bạn kín rồi.' }
  return { text: `Những lúc bạn trống ít nhất một tiếng rưỡi:\n\n${slots.map((slot) => `- ${whenLabel({ id: '', kind: 'event', title: '', date: slot.date, start: slot.start })}`).join('\n')}`, replies: ['Lên kế hoạch tuần này'] }
}

const splitPlan = (data: UserData, task: Task): Reply => {
  const { notes } = contextOf(data, `task:${task.id}`)
  const { outline, titles } = stepTitles(task.title, notes, task.steps?.map((step) => step.title) ?? [])
  if (!titles.length) return { text: `**${task.title}** đã đủ bước rồi, mình không cần chia thêm.` }
  const sources = outline ? [noteSource(outline)] : []
  return { text: outline ? `Mình chia theo ghi chú “${outline.title}”, bỏ qua bước bạn đã có.` : `Mình chia **${task.title}** thành các bước nhỏ cho dễ bắt đầu.`, card: draft(task.title, steps(titles), { about: `task:${task.id}`, sources }) }
}

const timePlan = (data: UserData, title: string, about: Ref, task?: Task): Reply => {
  const time = habitOfTime(memoriesAbout(data, title))
  const base = { count: 1, until: dueLimit(task), skipToday: isSlow(data), minutes: lengthOf(title) }
  const liked = time ? freeSlots(data, { ...base, window: time.window }) : []
  const before = liked.length ? liked : !task?.due || base.until ? freeSlots(data, base) : []
  const slots = before.length ? before : freeSlots(data, { ...base, until: undefined })
  if (!slots.length) return { text: 'Bảy ngày tới lịch của bạn kín rồi, mình chưa thấy giờ nào trống.' }
  return {
    text: liked.length ? `Giờ này đang trống, lại đúng ${time?.name} bạn quen.` : before.length ? 'Giờ này trong lịch đang trống.' : 'Trước hạn không còn giờ trống, giờ gần nhất là:',
    card: draft(title, sessions(title, slots), { about, sources: [CALENDAR] }),
    usedMemoryIds: liked.length && time ? [time.memory.id] : undefined,
    replies: REPLIES,
  }
}

const nextOn = (event: CalendarEvent) => {
  if (event.date && !event.recurring) return event.date
  for (let day = 0; day < 8; day++) if (occursOn(event, addDays(day)) && `${addDays(day)} ${event.start}` > nowKey()) return addDays(day)
  return addDays(0)
}

function preparePlan(data: UserData, event: CalendarEvent): Reply {
  const date = nextOn(event)
  if (`${date} ${event.start}` <= nowKey()) return { text: `**${event.title}** đã qua rồi. Bạn muốn ghi lại điều gì thì cứ nhắn “Ghi chú: …”.` }
  const { notes, tasks } = contextOf(data, `event:${event.id}`)
  const name = fold(event.title)
  const fresh = [
    ...notes.slice(0, 2).map((note) => `Xem lại “${note.title}”`),
    ...(/\b(thay|huong dan|phong van)\b/.test(name) ? ['Viết ba điều muốn hỏi'] : /\b(hop|nhom)\b/.test(name) ? ['Chuẩn bị phần cập nhật của mình'] : /\bgoi\b/.test(name) ? ['Ghi lại vài chuyện muốn kể'] : /\b(chay|tap)\b/.test(name) ? ['Chuẩn bị giày và quần áo'] : ['Xem trước nội dung buổi này']),
  ].filter((title) => !tasks.some((task) => task.title === title))
  const open = tasks.filter(isOpenTask)
  const sources = [{ text: `${event.title}, ${dueLabel(date).toLowerCase()} ${event.start}`, to: `/space/calendar/${event.id}` }, ...notes.map(noteSource)]
  const pending = open.length ? ` Bạn còn ${open.length} việc liên quan chưa xong: ${open.map((task) => `“${task.title}”`).join(', ')}.` : ''
  if (!fresh.length) return { text: `Phần chuẩn bị cho **${event.title}** đã có đủ.${pending}` }
  return {
    tool: reading(sources),
    text: `Trước **${event.title}**, mình gợi ý bạn làm vài việc này.${pending}`,
    card: draft(`Chuẩn bị cho ${event.title}`, fresh.map((title): PlanItem => ({ id: uid(), kind: 'task', title, date, start: event.start })), { about: `event:${event.id}`, sources }),
  }
}

// Mỗi dòng, mỗi câu hoặc mỗi vế trong ghi chú là một việc.
export const tasksIn = (note: Note) =>
  [...new Set(note.body.split(/[\n;]|\.(?:\s|$)|, (?=\S+ \S+)/).map((part) => capitalize(part.replace(/^[-*•\d.)\s]+/, '').trim())))].filter((part) => part.length > 5).slice(0, 8)

const extractPlan = (note: Note): Reply => {
  const titles = tasksIn(note)
  if (!titles.length) return { text: `Ghi chú **${note.title}** chưa có ý nào để tách thành việc.` }
  return { text: `Trong **${note.title}** có ${titles.length} ý có thể thành việc. Bỏ chọn ý nào bạn không cần.`, card: draft(`Việc từ “${note.title}”`, titles.map((title): PlanItem => ({ id: uid(), kind: 'task', title })), { about: `note:${note.id}`, sources: [noteSource(note)] }) }
}

function statusOf(data: UserData, subject: { task: Task } | { goal: Goal }): Reply {
  const title = 'task' in subject ? subject.task.title : subject.goal.title
  const lines = 'task' in subject ? taskFacts(data, subject.task) : goalFacts(data, subject.goal)
  return { text: `**${title}:** ${lines.join(' ')}`, replies: [`Lên kế hoạch cho ${title}`] }
}

// ---------- MIRA nhận xét về mục đang mở ----------

// Đã có bước và có giờ làm thì không mời lập kế hoạch nữa.
export const isPlanned = (data: UserData, task: Task) => Boolean(task.steps?.length) && contextOf(data, `task:${task.id}`).events.some((event) => event.source === 'mira' && event.date && event.date >= addDays(0))

export function taskFacts(data: UserData, task: Task): string[] {
  const today = addDays(0)
  const left = task.steps?.filter((step) => !step.done) ?? []
  const booked = contextOf(data, `task:${task.id}`).events.find((event) => event.source === 'mira' && event.date && event.date >= today)
  if (!isOpenTask(task)) return [task.status === 'Đã xong' ? 'Việc này xong rồi.' : 'Việc này đã hủy.']
  return [
    task.due && task.due < today ? `Đã quá hạn từ ${dueLabel(task.due).toLowerCase()}.` : task.due === today && task.time && !dueLimit(task) ? `Đã qua hạn ${task.time} hôm nay.` : task.due === today ? `Hạn hôm nay${task.time ? `, ${task.time}` : ''}.` : '',
    !task.steps?.length && !booked ? 'Việc này chưa chia bước và chưa có giờ làm.' : task.steps?.length ? (left.length ? `Còn ${left.length} bước, tiếp theo là “${left[0].title}”.` : 'Các bước đã xong hết, bạn đánh dấu xong được rồi.') : 'Chưa chia bước nào.',
    booked ? `Có buổi làm ${dueLabel(booked.date!).toLowerCase()}, ${booked.start}.` : task.steps?.length ? 'Chưa có giờ làm trong lịch.' : '',
  ].filter(Boolean)
}

export function goalFacts(data: UserData, goal: Goal): string[] {
  const { tasks, events } = contextOf(data, `goal:${goal.id}`)
  const open = tasks.filter(isOpenTask)
  if (goal.progress >= 100) return ['Mục tiêu này hoàn thành rồi, chúc mừng bạn.']
  return [`Đang ở ${goal.progress}%.`, open.length ? `Việc đưa bạn tới gần hơn lúc này là “${open[0].title}”.` : 'Chưa có việc nào kéo mục tiêu này đi tới.', regular(data, goal.title, events).length ? '' : 'Tuần này chưa dành giờ cho nó.'].filter(Boolean)
}

// ---------- Hiểu câu nhắn ----------

const TAIL = /\b(nhe|nha|giup minh|giup|cho minh|di|voi|mira)\s*$/

export function planReply(original: string, folded: string, data: UserData): Reply | null {
  const open = data.tasks.filter(isOpenTask)
  const query = (pattern: RegExp) => cut(original, pattern, TAIL, TAIL)
  const pick = <T extends { title: string }>(items: T[], text: string) => {
    const found = find(items, text)
    return certain(found) ?? (found.length === 1 || (found[0] && found[0].score > (found[1]?.score ?? 0)) ? found[0].item : undefined)
  }

  const status = /^tinh hinh\b|\b(toi|den) dau roi\b/
  if (status.test(folded)) {
    const text = cut(original, /^tinh hinh( cua| ve)?\b/, /\b(toi|den) dau roi\b/, /^(viec|muc tieu)\b/)
    const task = pick(data.tasks, text)
    const goal = task ? undefined : pick(data.goals, text)
    return task ? statusOf(data, { task }) : goal ? statusOf(data, { goal }) : null
  }
  if (/\b(nen )?(lam|bat dau) (gi|viec nao|viec gi|tu dau)( truoc)?\b|^uu tien (gi|viec nao)\b/.test(folded) && /\b(nen|truoc|uu tien)\b/.test(folded)) return firstReply(data)
  if (/^(tim|xem) (gio|khung|lich) (trong|ranh)( tuan nay)?$|\b(ranh|trong) (luc|khi|hom|ngay) nao\b|\bkhi nao (minh )?ranh\b/.test(folded)) return freeReply(data)
  const rearrange = /^(sap xep|xep|sap)( lai)?( giup minh)?( viec)?( cho)?( ngay)? (hom nay|mai|tuan nay|tuan)$/.exec(folded)
  if (rearrange) return rangePlan(data, rearrange[7] === 'hom nay' ? 0 : rearrange[7] === 'mai' ? 1 : undefined)
  const split = /^chia nho( giup minh)?( viec)?\b/
  if (split.test(folded)) {
    const task = pick(open, query(split))
    return task ? splitPlan(data, task) : { text: 'Bạn muốn mình chia nhỏ việc nào?', replies: open.slice(0, 4).map((item) => `Chia nhỏ ${item.title}`) }
  }
  const when = /^(tim|xep) (gio|thoi gian)( trong)?( giup minh)?( de)?( lam| cho)?( viec| muc tieu)?\b/
  if (when.test(folded)) {
    const text = query(when)
    const task = pick(open, text)
    const goal = task ? undefined : pick(data.goals, text)
    return task ? timePlan(data, task.title, `task:${task.id}`, task) : goal ? timePlan(data, goal.title, `goal:${goal.id}`) : { text: 'Bạn muốn mình tìm giờ cho việc nào?', replies: open.slice(0, 4).map((item) => `Tìm giờ làm ${item.title}`) }
  }
  const prepare = /^(chuan bi|giup minh chuan bi) cho( buoi| lich)?\b/
  if (prepare.test(folded)) {
    const event = pick(visibleEvents(data), query(prepare))
    if (event) return preparePlan(data, event)
  }
  const extract = /^tach( ghi chu)?\b/
  if (extract.test(folded)) {
    const note = pick(data.notes, cut(original, extract, /\bthanh( cac| tung)? viec\b.*$/))
    if (note) return extractPlan(note)
  }
  const plan = /^(giup minh |minh muon )?(len|lap|xep) ke hoach( cho| lam)?( viec| muc tieu)?\b|^(lo|lo giup minh|giup minh lo)( viec| muc tieu)?\b/
  if (plan.test(folded)) {
    const text = query(plan)
    const scope = fold(text)
    if (/^(ca )?(ngay )?hom nay\b/.test(scope)) return rangePlan(data, 0)
    if (/^(ca )?(ngay )?mai\b/.test(scope)) return rangePlan(data, 1)
    if (!text || /^(ca )?(tuan|7 ngay)\b/.test(scope)) return /ke hoach/.test(folded) ? rangePlan(data) : null
    const goal = certain(find(data.goals, text))
    const task = goal ? undefined : pick(open, text)
    if (goal) return fullPlan(data, { goal })
    if (task) return fullPlan(data, { task })
    return /ke hoach/.test(folded) ? fullPlan(data, { title: capitalize(text) }) : null
  }
  return null
}

// “Giờ khác”, “buổi tối thôi”, “bỏ bước 2”, “thêm bước gọi cho thầy”: sửa kế hoạch đang chờ bằng lời.
export function adjustPlan(original: string, folded: string, card: PlanCard, ref: MessageRef, data: UserData): Reply | null {
  const events = card.items.filter((item) => item.kind === 'event')
  const shown = card.items.filter((item) => item.kind !== 'event')
  // Bản sửa đi kèm câu trả lời mới để xem được ngay, bản cũ thu gọn lại.
  const edit = (text: string, recipe: (current: PlanCard) => void): Reply => {
    const next = structuredClone(card)
    recipe(next)
    if (!next.items.length) return { text: 'Bỏ nốt mục này thì kế hoạch trống. Nếu không cần nữa bạn nhắn “thôi” nhé.' }
    return { text, card: next, act: () => patchCard(ref, 'plan', (current) => void (current.state = 'replaced')), replies: events.length ? REPLIES : undefined }
  }

  const remove = /^bo (buoc|viec|muc|buoi)( thu| so)? (\d)$/.exec(folded)
  if (remove) {
    const target = (remove[1] === 'buoi' ? events : shown)[Number(remove[3]) - 1]
    return target ? edit(`Mình bỏ “${target.title}” rồi.`, (current) => void (current.items = current.items.filter((item) => item.id !== target.id))) : { text: 'Mình không thấy mục đó trong kế hoạch.' }
  }
  const add = /^them (buoc|viec)\b/
  if (add.test(folded)) {
    const title = capitalize(cut(original, add, TAIL))
    const kind = card.items.find((item) => item.kind !== 'event')?.kind ?? (card.about?.startsWith('task') || card.create ? 'step' : 'task')
    return title ? edit(`Mình thêm “${title}” vào kế hoạch rồi.`, (current) => void current.items.splice(shown.length, 0, { id: uid(), kind, title })) : null
  }
  if (!events.length) return null
  const part = /\b(buoi|vao|chi|luc)\b/.test(folded) && !/\d/.test(folded) ? PARTS.find(([pattern]) => pattern.test(folded)) : undefined
  const other = /^(doi )?(gio|ngay|luc) khac\b|^doi gio$/.test(folded)
  const tomorrow = /^(khong|dung) (lam|xep )?(vao )?hom nay\b|^(de|tu|bat dau) (tu )?(ngay )?mai\b/.test(folded)
  if (!part && !other && !tomorrow) return null
  const moved: PlanItem[] = []
  let late = false
  for (const item of events) {
    const id = (item.for ?? card.about)?.replace(/^task:/, '')
    const until = dueLimit(data.tasks.find((task) => task.id === id))
    const base = { count: 1, window: part?.[2], skipToday: tomorrow || isSlow(data), avoid: [...moved, ...(other ? [item] : [])], minutes: toMinutes(item.end!) - toMinutes(item.start!) }
    const [slot] = [...freeSlots(data, { ...base, until }), ...freeSlots(data, base)]
    if (slot && until && `${slot.date} ${slot.end}` > until) late = true
    moved.push(slot ? { ...item, ...slot } : item)
  }
  const said = part ? `Mình chuyển sang ${part[1]} rồi.` : tomorrow ? 'Mình xếp lại từ ngày mai.' : 'Mình đổi sang giờ trống khác rồi.'
  return edit(late ? `${said} Có buổi rơi sau hạn vì trước đó không còn giờ trống.` : said, (current) => {
    current.items = current.items.map((item) => moved.find((next) => next.id === item.id) ?? item)
  })
}

// ---------- Làm theo kế hoạch ----------

export const planLabel = (items: PlanItem[]) => {
  const count = (kind: PlanItem['kind']) => items.filter((item) => item.kind === kind && !item.off).length
  return [count('step') && `${count('step')} bước`, count('task') && `${count('task')} việc`, count('event') && `${count('event')} buổi làm`].filter(Boolean).join(', ')
}

export function executePlan(ref: MessageRef) {
  const data = getData()
  const source = data.conversations.find((item) => item.id === ref.conversationId)?.messages.find((item) => item.id === ref.messageId)?.card
  if (source?.kind !== 'plan' || source.state !== 'draft') return
  const items = source.items.filter((item) => !item.off)
  if (!items.length) return
  // Lịch có thể đã đổi từ lúc đề xuất. Giờ nào vừa bị chiếm thì đổi sang giờ trống khác và hỏi lại.
  const clash = items.find((item) => item.kind === 'event' && visibleEvents(data).some((event) => occursOn(event, item.date!) && toMinutes(event.start) < toMinutes(item.end!) && toMinutes(item.start!) < toMinutes(event.end)))
  if (clash) {
    const [slot] = freeSlots(data, { count: 1, avoid: items })
    patchCard(ref, 'plan', (card) => {
      const item = card.items.find((entry) => entry.id === clash.id)
      if (item) Object.assign(item, slot ?? { off: true })
    })
    useToast.getState().show({ text: 'Giờ đó vừa có lịch khác, mình đã đổi. Bạn xem lại nhé', kind: 'error' })
    return
  }
  patchCard(ref, 'plan', (card) => void (card.state = 'done'))
  const created = source.create ? uid() : undefined
  const about: Ref | undefined = created ? `task:${created}` : source.about
  perform(
    source.about || created ? `Lập kế hoạch “${source.title}”: ${planLabel(items)}` : `Xếp ${planLabel(items)} vào lịch`,
    (draftData) => {
      const tasks: string[] = []
      const events: string[] = []
      const fresh = items.filter((item) => item.kind === 'step').map((item) => ({ id: uid(), title: item.title, done: false }))
      let before: { taskId: string; from: Task['steps'] } | undefined
      if (created) {
        draftData.tasks.push({ id: created, title: source.create!, due: '', priority: 'Vừa', status: 'Cần làm', source: 'mira', steps: fresh })
        tasks.push(created)
      } else if (fresh.length) {
        const task = draftData.tasks.find((item) => about === `task:${item.id}`)
        if (task) {
          before = { taskId: task.id, from: task.steps && [...task.steps] }
          task.steps = [...(task.steps ?? []), ...fresh]
        }
      }
      for (const item of items) {
        const id = uid()
        const parent = item.for ?? about
        if (item.kind === 'task') {
          draftData.tasks.push({ id, title: item.title, due: item.date ?? '', time: item.start, priority: 'Vừa', status: 'Cần làm', source: 'mira' })
          tasks.push(id)
          if (parent) addLink(draftData, parent, `task:${id}`)
        } else if (item.kind === 'event') {
          draftData.events.push({ id, title: item.title, date: item.date, weekday: parseISODate(item.date!).getDay(), start: item.start!, end: item.end!, recurring: false, source: 'mira' })
          events.push(id)
          if (parent) addLink(draftData, parent, `event:${id}`)
        }
      }
      return { kind: 'plan', tasks, events, steps: before }
    },
    ref,
  )
}

export const whenLabel = (item: PlanItem) => (item.date ? `${item.date === addDays(0) ? 'Hôm nay' : item.date === addDays(1) ? 'Ngày mai' : `${WEEKDAYS[parseISODate(item.date).getDay()]}, ${dueLabel(item.date)}`} · ${item.start}${item.end ? `–${item.end}` : ''}` : '')
