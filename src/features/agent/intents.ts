import { addDays, dueLabel, fromMinutes, isEmail, longDate, parseISODate, toMinutes, uid, weekDates } from '../../lib/utils'
import { isOpenTask, occursOn, PRIORITY_RANK, visibleEvents } from '../../store/selectors'
import { useSim } from '../../store/useSim'
import type { AgentOp, Card, ChatContext, Collection, Conversation, Message, Task, UserData, Workflow } from '../../store/types'
import { summarize } from '../automation/run'
import { dropCard, dayName, discardEmail, executeNote, executeReschedule, executeSchedule, executeTask, findConflict, patchCard, rejectCard, stillMovable, swapSlot, type MessageRef } from '../chat/actions'
import type { Reply } from '../chat/script'
import { acceptOffer, dismissOffer } from '../jobs/actions'
import { isWaitingCard, waitingItems } from '../jobs/status'
import { dismissMemory, saveMemory } from '../memory/actions'
import { capitalize, certain, cut, DAY_PHRASE, find, fold, parseDay, parseTimes, TIME_PHRASE } from './language'
import { adjustPlan, executePlan, planLabel, planReply } from './planner'
import { remindInstead, reminderReply } from '../reminders/reminders'
import { changeNotifications, changePersonality, changeSlow, changeTheme, changeWorkflow, completeTask, executeConfirm, listOf, markHabit, nextUndo, nounOf, opStillValid, saveMood, setGoalProgress } from './operations'

const UNDO = 'Hoàn tác'
const FILLER = /\b(nhe|nha|giup minh|giup toi|giup em|giup|gium|cho minh|di|mira oi|mira|ban oi|voi)\b/

// ---------- Đồng ý, từ chối và sửa thẻ đang chờ bằng lời ----------

const YES = /^(ok|oke|okay|okie|okela|u|uh|uhm|um|co|dong y|xac nhan|duoc|duoc roi|lam|luu|tao|them|xoa|duyet|chot|yes|gui|gui luon|lam luon|chuan|dung roi|dong y luon|ok luon)$/
const NO = /^(thoi|khong|ko|k|khong can|huy|huy bo|bo|bo qua|tu choi|khoan|de sau|khong dong y|khong gui|khong luu|dung lai|no)$/

export function decisionOf(original: string): 'yes' | 'no' | null {
  const text = cut(original, new RegExp(`${FILLER.source}|\\b(a|ban|nhe|minh)\\b`))
  const folded = fold(text)
  // “đúng” và “dừng” giống nhau khi bỏ dấu nên phải xem chữ gốc.
  if (folded === 'dung') return /đúng/i.test(text.normalize('NFC')) ? 'yes' : /dừng/i.test(text.normalize('NFC')) ? 'no' : null
  return YES.test(folded) ? 'yes' : NO.test(folded) ? 'no' : null
}

const isPending = (card?: Card) =>
  isWaitingCard(card) || (card?.kind === 'memory' && (card.state === 'proposed' || card.state === 'editing')) || (card?.kind === 'job' && !card.jobId && !card.dismissed)

const RECENT = 8

const pendingMessage = (conversation: Conversation): (Message & { card: Card }) | undefined => {
  // Cuộc trò chuyện chính kéo dài nhiều ngày, nên “ok” chỉ nhắm tới thẻ vừa bàn gần đây.
  for (let index = conversation.messages.length - 1; index >= Math.max(0, conversation.messages.length - RECENT); index--) {
    const message = conversation.messages[index]
    if (isPending(message.card)) return message as Message & { card: Card }
  }
  return undefined
}

const when = (due?: string, time?: string) => [due && dueLabel(due).toLowerCase(), time].filter(Boolean).join(', ')

function accept(card: Card, ref: MessageRef, data: UserData): Reply {
  switch (card.kind) {
    case 'task': {
      const at = when(card.due, card.time)
      return { text: `Xong, mình đã thêm **${card.title}**${at ? ` (${at})` : ''}.`, act: () => executeTask(ref), replies: [UNDO, 'Mở việc'] }
    }
    case 'note':
      return { text: `Xong, mình đã lưu ghi chú **${card.title}**.`, act: () => executeNote(ref), replies: [UNDO, 'Mở ghi chú'] }
    case 'reschedule': {
      const movable = stillMovable(card.items, data)
      if (!movable.length) return { text: 'Các việc này đã thay đổi từ lúc mình đề xuất nên mình không dời gì.', act: () => rejectCard(ref, 'reschedule') }
      return { text: `Xong, mình đã dời ${movable.length} việc sang ${dayName(movable[0].to)}.`, act: () => executeReschedule(ref, card.items), replies: [UNDO, 'Hôm nay còn gì?'] }
    }
    case 'schedule': {
      if (!card.slots.length) return { text: 'Thẻ này chưa có khung giờ nào. Bạn chọn ít nhất một khung rồi nhắn “ok” nhé.' }
      const conflict = findConflict(card.slots, card.alternatives, card.date)
      if (conflict) {
        const { taken, replacement } = conflict
        if (replacement) return { text: `Khung ${taken.start}–${taken.end} vừa có sự kiện khác nên mình đổi sang khung còn trống. Bạn xem lại thẻ, ổn thì nhắn “ok” nhé.`, act: () => swapSlot(ref, taken.id, replacement), replies: ['Ok', 'Thôi'] }
        return { text: `Khung ${taken.start}–${taken.end} đã có sự kiện khác. Bạn nhắn giờ mới, ví dụ “đổi sang 15h”.` }
      }
      return { text: `Xong, mình đã tạo ${card.slots.length} sự kiện **${card.title}**.`, act: () => executeSchedule(ref), replies: [UNDO, 'Mở lịch'] }
    }
    case 'memory':
      return { text: 'Mình nhớ rồi. Bạn xem lại hoặc xóa lúc nào cũng được.', act: () => saveMemory(ref, card.content), replies: [UNDO, 'Bạn nhớ gì về mình?'] }
    case 'job':
      return { text: 'Mình bắt tay vào làm đây, xong mình nhắn bạn.', act: () => acceptOffer(ref) }
    // Lời nhắc có hiệu lực ngay, không bao giờ nằm chờ duyệt.
    case 'reminder':
      return { text: 'Ừ, tới giờ mình gọi.' }
    case 'plan':
      if (!card.items.some((item) => !item.off)) return { text: 'Kế hoạch này chưa chọn mục nào. Bạn chọn ít nhất một mục rồi nhắn “ok” nhé.' }
      return { text: `Xong, mình đã thêm ${planLabel(card.items)}. Cần đổi gì bạn cứ nhắn.`, act: () => executePlan(ref), replies: [UNDO, ...(card.items.some((item) => item.kind === 'event' && !item.off) ? ['Mở lịch'] : [])] }
    case 'confirm':
      return opStillValid(card.op, data)
        ? { text: 'Xong rồi nhé.', act: () => executeConfirm(ref), replies: card.op.type === 'forget' ? undefined : [UNDO] }
        : { text: 'Mục này đã thay đổi nên mình không làm gì.', act: () => rejectCard(ref, 'confirm') }
    case 'email':
      // Gửi email không rút lại được nên luôn qua bước xem lại cuối cùng (S09).
      if (!isEmail(card.to)) return { text: 'Email người nhận chưa đúng dạng. Bạn nhắn mình địa chỉ đúng, ví dụ thay@truong.edu.vn nhé.' }
      return { text: 'Bạn xem lại lần cuối rồi bấm **Gửi** nhé, vì email gửi đi là không rút lại được.', email: ref }
  }
}

function decline(card: Card, ref: MessageRef): Reply {
  const act = () => {
    if (card.kind === 'email') discardEmail(ref)
    else if (card.kind === 'memory') dismissMemory(ref)
    else if (card.kind === 'job') dismissOffer(ref)
    else if (card.kind !== 'reminder') rejectCard(ref, card.kind)
  }
  return { text: card.kind === 'email' ? 'Được, mình bỏ bản nháp này.' : 'Được, mình không làm gì cả.', act }
}

// “đổi thành 6h”, “sang mai”, “quan trọng”: sửa thẻ việc hoặc sự kiện đang chờ.
function adjust(folded: string, message: Message & { card: Card }, ref: MessageRef): Reply | null {
  const { card } = message
  if (!/^(a |khong |y minh |sua |doi |chuyen |thanh |luc |sang |vao )/.test(`${folded} `)) return null
  const [start, end] = parseTimes(folded)
  const day = parseDay(folded)
  if (!start && !day) return null
  const rest = cut(folded, TIME_PHRASE, DAY_PHRASE, /\b(a|khong|y|minh|la|sua|doi|chuyen|thanh|lai|gio|ngay|sang|vao|luc|nhe|nha|di|qua|nham)\b/)
  // Câu còn nhắc tên việc khác thì không phải sửa thẻ này.
  if (rest) return null
  if (card.kind === 'task') {
    return {
      text: `Mình sửa lại thành ${when(day ?? (card.due || addDays(0)), start ?? card.time)}. Ổn thì nhắn “ok” nhé.`,
      act: () =>
        patchCard(ref, 'task', (current) => {
          current.due = day ?? (current.due || addDays(0))
          if (start) current.time = start
        }),
      replies: ['Ok', 'Thôi'],
    }
  }
  if (card.kind === 'schedule' && card.date) {
    const [slot] = card.slots
    const length = toMinutes(slot.end) - toMinutes(slot.start)
    const from = start ?? slot.start
    const to = end ?? fromMinutes(Math.min(toMinutes(from) + length, 23 * 60 + 59))
    const date = day ?? card.date
    return {
      text: `Mình sửa lại thành ${when(date, `${from}–${to}`)}. Ổn thì nhắn “ok” nhé.`,
      act: () =>
        patchCard(ref, 'schedule', (current) => {
          current.date = date
          current.slots = [{ ...current.slots[0], weekday: parseISODate(date).getDay(), start: from, end: to }]
        }),
      replies: ['Ok', 'Thôi'],
    }
  }
  return null
}

// ---------- Hỏi thông tin ----------

const byPriority = (a: Task, b: Task) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || (a.time ?? '99').localeCompare(b.time ?? '99')
const taskLine = (task: Task) => `- ${task.title}${task.time ? ` (hạn ${task.time})` : ''}${task.priority === 'Cao' ? ' · **quan trọng**' : ''}`

export function dayReply(data: UserData, iso: string): Reply {
  const today = iso === addDays(0)
  const label = today ? 'Hôm nay' : iso === addDays(1) ? 'Ngày mai' : longDate(parseISODate(iso))
  const tasks = data.tasks.filter((task) => task.due === iso && isOpenTask(task)).sort(byPriority)
  const events = visibleEvents(data)
    .filter((event) => occursOn(event, iso))
    .sort((a, b) => a.start.localeCompare(b.start))
  if (!tasks.length && !events.length) return { text: `${label} bạn chưa có việc hay lịch nào.` }
  const lines = [...events.map((event) => `- **${event.start}–${event.end}** ${event.title}`), ...tasks.map(taskLine)]
  return {
    text: `${label} bạn có ${events.length} lịch và ${tasks.length} việc:\n\n${lines.join('\n')}${today && tasks[0] ? `\n\nMình gợi ý bắt đầu với “${tasks[0].title}”.` : ''}`,
    replies: today && tasks[0] ? [`Xong ${tasks[0].title}`, ...(tasks.some((task) => task.priority !== 'Cao') ? ['Dời việc chưa gấp sang mai'] : [])] : undefined,
  }
}

function weekReply(data: UserData, next: boolean): Reply {
  const dates = weekDates(addDays(next ? 7 : 0)).filter((iso) => iso >= addDays(0))
  const lines = dates.flatMap((iso) => {
    const events = visibleEvents(data).filter((event) => occursOn(event, iso))
    const tasks = data.tasks.filter((task) => task.due === iso && isOpenTask(task))
    return events.length || tasks.length ? [`- **${dueLabel(iso)}:** ${[...events.map((event) => `${event.start} ${event.title}`), ...tasks.map((task) => task.title)].join(', ')}`] : []
  })
  const label = next ? 'Tuần sau' : 'Từ nay đến cuối tuần'
  return lines.length ? { text: `${label} bạn có:\n\n${lines.join('\n')}`, replies: ['Mở lịch'] } : { text: `${label} bạn chưa có gì.` }
}

function overdueReply(data: UserData): Reply {
  const tasks = data.tasks.filter((task) => isOpenTask(task) && task.due && task.due < addDays(0)).sort(byPriority)
  if (!tasks.length) return { text: 'Bạn không có việc nào quá hạn.' }
  return { text: `Có ${tasks.length} việc quá hạn:\n\n${tasks.map(taskLine).join('\n')}`, replies: tasks.slice(0, 2).flatMap((task) => [`Xong ${task.title}`, `Dời ${task.title} sang mai`]) }
}

function waitingReply(data: UserData): Reply {
  const items = waitingItems(data)
  const memories = data.memories.filter((memory) => memory.status === 'pending')
  if (!items.length && !memories.length) return { text: 'Không có gì đang chờ bạn.' }
  const lines = [
    ...items.map((item) => (item.kind === 'proposal' ? `- Dời ${item.run.proposal?.items.length ?? 0} việc, từ ${item.from}` : `- ${cardTitle(item.message.card)}, từ “${item.from}”`)),
    ...memories.map((memory) => `- Ghi nhớ “${memory.content}”`),
  ]
  return { text: `Có ${lines.length} mục chờ bạn quyết định:\n\n${lines.join('\n')}`, replies: [...(items.length ? ['Mở mục đang chờ'] : []), ...(memories.length ? ['Mở trí nhớ'] : [])] }
}

export const cardTitle = (card?: Card) => {
  if (!card) return 'Một đề xuất'
  if (card.kind === 'email') return `Email “${card.subject}”`
  if (card.kind === 'reschedule') return `Dời ${card.items.length} việc`
  if (card.kind === 'note') return `Ghi chú “${card.title}”`
  if (card.kind === 'reminder') return 'Lời nhắc'
  if (card.kind === 'plan') return card.about || card.create ? `Kế hoạch “${card.title}”` : card.title
  return 'title' in card ? `“${card.title}”` : 'Một đề xuất'
}

function briefReply(data: UserData, workflow: Workflow): Reply {
  const lines = summarize(workflow, data)
    .split('\n')
    .map((line) => {
      const at = line.indexOf(':')
      return at < 0 ? line : `- **${line.slice(0, at)}:** ${line.slice(at + 1).trim()}`
    })
  return { text: `${workflow.title}:\n\n${lines.join('\n')}` }
}

export const HELP = [
  '- **Việc:** “Nhắc mình nộp báo cáo lúc 5 giờ chiều”, “Xong báo cáo”, “Dời việc chưa gấp sang mai”',
  '- **Nhắc hẹn:** “Tí nhắc mình tắt bếp”, “30 phút nữa nhắc mình gọi mẹ”, “9h tối nay nhắc mình xem phim”',
  '- **Giao cho MIRA lo:** “Lên kế hoạch tuần này”, “Lên kế hoạch cho báo cáo”, “Chia nhỏ bài thuyết trình”, “Tìm giờ làm báo cáo”',
  '- **Lịch:** “Đặt lịch họp nhóm thứ Sáu 9h”, “Mai có gì?”, “Xếp lịch ôn IELTS”',
  '- **Ghi chú, trí nhớ:** “Ghi chú: …”, “Nhớ giúp mình là…”, “Tìm học bổng”',
  '- **Mục tiêu:** “Đọc sách 50%”, “Thêm thói quen thiền 10 phút”',
  '- **Viết giúp:** “Soạn mail cho thầy”, “Chuẩn bị dàn ý thuyết trình”',
  '- **Mở màn, đổi cài đặt:** “Mở lịch”, “Giao diện tối”, “Tắt thông báo”',
].join('\n')

// ---------- Mở màn ----------

const SCREENS: Array<[RegExp, string, string]> = [
  [/\b(lich su tro chuyen|cuoc tro chuyen|doan chat|tro chuyen cu|lich su chat)\b/, '/chat', 'Lịch sử trò chuyện'],
  [/\b(nhat ky|lich su hoat dong)\b/, '/me/activity', 'Nhật ký'],
  [/\b(dang cho|dang lam|viec nen|muc cho)\b/, '/me/jobs', 'MIRA đang làm'],
  [/\bthong bao\b/, '/notifications', 'Thông báo'],
  [/\b(tri nho|ky uc|bo nho)\b/, '/memory', 'Trí nhớ'],
  [/\b(muc tieu|thoi quen)\b/, '/space/goals', 'Mục tiêu'],
  [/\bghi chu\b/, '/space/notes', 'Ghi chú'],
  [/\b(tu dong hoa|workflow)\b/, '/me/automation', 'Tự động hóa'],
  [/\b(ket noi|quyen|google|gmail)\b/, '/me/connections', 'Kết nối & quyền'],
  [/\b(cai dat|dang xuat|tai khoan|xoa toan bo tri nho)\b/, '/me/settings', 'Cài đặt'],
  [/\b(live|noi chuyen truc tiep)\b/, '/live', 'Live'],
  [/\b(trang chu|man chinh|home)\b/, '/', 'Trang chủ'],
  [/\b(lich|calendar)\b/, '/space/calendar', 'Lịch'],
  [/\b(viec|cong viec|task|todo|khong gian)\b/, '/space/tasks', 'Việc'],
]

function openReply(folded: string, original: string, data: UserData): Reply | null {
  const verb = /^(mo|vao|chuyen den|chuyen toi|di den|di toi|dua minh den|xem|cho minh xem|cho xem)\b/.exec(folded)
  const logout = /^dang xuat$/.test(folded)
  if (!verb && !logout) return null
  const explicit = !verb || !/xem/.test(verb[0])
  // “xem lịch ngày mai” là hỏi, không phải mở màn.
  if (!explicit && parseDay(folded)) return null
  const screen = SCREENS.find(([pattern]) => pattern.test(folded))
  if (/\bghi chu\b/.test(folded)) {
    const query = cut(original, /^(mo|vao|xem|cho minh xem|cho xem)\b/, /\bghi chu( ve)?\b/, FILLER)
    const note = query ? find(data.notes, query)[0]?.item : undefined
    if (note) return { text: `Mình mở ghi chú **${note.title}**.`, open: `/space/notes/${note.id}` }
  }
  if (!screen) return null
  return { text: `Mình mở **${screen[2]}** cho bạn.`, open: screen[1] }
}

// ---------- Thao tác trên dữ liệu ----------

const emotional = /\b(ap luc|cang thang|kiet suc|qua tai|met|chan|buon)\b/

function completeReply(original: string, folded: string, data: UserData): Reply | null {
  const habitual = / roi$/.test(folded)
  if ((!/\b(xong|hoan thanh|hoan tat)\b/.test(folded) && !habitual) || emotional.test(folded) || /\b(chua|khong|khi nao|bao gio)\b|\?$/.test(folded)) return null
  const query = cut(original, /\b(danh dau|hoan thanh|hoan tat|xong|roi|da|minh|toi|em|vua|moi|lam|viec|task|tick|hom nay|thoi quen|nhe|nha|giup|la)\b/)
  const tasks = data.tasks.filter(isOpenTask)
  const habits = data.habits
  const found = find<(typeof tasks)[number] | (typeof habits)[number]>([...tasks, ...habits], query)
  const match = certain(found)
  const isHabit = (item: object): item is (typeof habits)[number] => 'doneDates' in item
  if (match && isHabit(match)) {
    if (match.doneDates.includes(addDays(0))) return { text: `**${match.title}** hôm nay mình ghi nhận rồi nhé.` }
    return { text: `Giỏi lắm, mình đã ghi nhận **${match.title}** hôm nay.`, act: () => markHabit(match), replies: [UNDO, 'Mở mục tiêu'] }
  }
  // “… rồi” mà không nói “xong” chỉ dùng cho thói quen, để không đoán nhầm câu chuyện thường ngày.
  if (!/\b(xong|hoan thanh|hoan tat)\b/.test(folded)) return null
  if (match && !isHabit(match)) {
    const rest = tasks.filter((task) => task.id !== match.id && task.due === addDays(0)).sort(byPriority)
    return {
      text: `Xong, mình đã đánh dấu **${match.title}**.${rest.length ? ` Hôm nay còn ${rest.length} việc, tiếp theo là “${rest[0].title}”.` : ' Hôm nay bạn không còn việc nào nữa.'}`,
      act: () => completeTask(match),
      replies: [UNDO, ...(rest[0] ? [`Xong ${rest[0].title}`] : [])],
    }
  }
  const options = found.length ? found.map(({ item }) => item) : tasks.filter((task) => task.due && task.due <= addDays(0)).sort(byPriority)
  if (!options.length) return { text: 'Mình không thấy việc nào như vậy trong danh sách đang mở.', replies: ['Mở việc'] }
  return { text: found.length ? 'Bạn nói tới việc nào?' : 'Mình chưa tìm ra việc đó. Có phải một trong các việc này không?', replies: options.slice(0, 4).map((item) => `Xong ${item.title}`) }
}

const COLLECTIONS: Array<[RegExp, Collection]> = [
  [/\b(viec|task)\b/, 'tasks'],
  [/\bghi chu\b/, 'notes'],
  [/\bmuc tieu\b/, 'goals'],
  [/\bthoi quen\b/, 'habits'],
  [/\b(su kien|lich|cuoc hen)\b/, 'events'],
]

const confirmOp = (title: string, description: string, op: AgentOp, text: string): Reply => ({
  text,
  card: { kind: 'confirm', title, description, op, state: 'draft' },
})

function removeReply(original: string, folded: string, data: UserData): Reply | null {
  const verb = /^(xoa|huy|bo|go)\b/.exec(folded)?.[0]
  if (!verb) return null
  const collection = COLLECTIONS.find(([pattern]) => pattern.test(folded))?.[1]
  const memory = /\b(ky uc|tri nho)\b/.test(folded)
  if (verb !== 'xoa' && !collection && !memory) return null
  if (/\b(toan bo|tat ca|het)\b/.test(folded)) return { text: 'Xóa hàng loạt thì mình không làm qua tin nhắn, để bạn khỏi mất dữ liệu vì một câu gõ nhầm. Bạn vào Cài đặt để xóa toàn bộ trí nhớ nhé.', replies: ['Mở cài đặt'] }
  const query = cut(original, /^(xoa|huy|bo|go)\b/, /\b(viec|task|ghi chu|muc tieu|thoi quen|su kien|cuoc hen|ky uc|tri nho)\b/, FILLER)
  if (memory) return forgetReply(query, data)
  const scope: Collection[] = collection ? [collection] : ['tasks', 'notes', 'goals', 'habits', 'events']
  const entries = scope.flatMap((key) => listOf(data, key).map((item) => ({ id: item.id, title: item.title, key })))
  // Sự kiện của Google không hiện khi chưa có quyền thì cũng không được xóa.
  const allowed = new Set(visibleEvents(data).map((event) => event.id))
  const found = find(
    entries.filter((entry) => entry.key !== 'events' || allowed.has(entry.id)),
    collection === 'events' ? cut(query, /^lich\b/) : query,
  )
  if (!found.length) return { text: `Mình không tìm thấy mục nào tên như vậy để xóa.` }
  const match = certain(found)
  if (!match) return { text: 'Có vài mục gần giống, bạn muốn xóa mục nào?', replies: [...new Set(found.slice(0, 4).map(({ item }) => `Xóa ${nounOf(item.key)} ${item.title}`))] }
  return confirmOp(`Xóa ${nounOf(match.key)} “${match.title}”`, 'Trong MIRA · hoàn tác được', { type: 'remove', collection: match.key, id: match.id }, 'Mình xóa mục này nhé? Nhắn “ok” là mình làm.')
}

function forgetReply(query: string, data: UserData): Reply {
  const memories = data.memories.filter((memory) => memory.status === 'active').map((memory) => ({ id: memory.id, title: memory.content }))
  const found = find(memories, query)
  const match = certain(found)
  if (match) return confirmOp(`Quên “${match.title}”`, 'Ký ức bị xóa hẳn, không hoàn tác được', { type: 'forget', id: match.id }, 'Mình xóa hẳn điều này khỏi trí nhớ nhé?')
  if (found.length) return { text: 'Bạn muốn mình quên điều nào?', replies: found.slice(0, 4).map(({ item }) => `Quên ${item.title}`) }
  return { text: 'Mình không tìm thấy ký ức nào như vậy.', replies: ['Mở trí nhớ'] }
}

function moveReply(original: string, folded: string, data: UserData): Reply | null {
  if (!/^(doi|hoan|lui|chuyen)\b/.test(folded) || /\b(giao dien|tinh cach|mat khau|ten|ngon ngu|mui gio|buoi hop)\b/.test(folded)) return null
  const today = addDays(0)
  const day = parseDay(folded.replace(/\b(viec|lich) (cua )?hom nay\b/, ''))
  const [time] = parseTimes(folded)
  const target = day ?? addDays(1)
  const open = data.tasks.filter(isOpenTask)
  const propose = (tasks: Task[], text: string, keep?: string): Reply => ({
    text,
    card: { kind: 'reschedule', items: tasks.map((task) => ({ taskId: task.id, title: task.title, from: task.due, to: target })), keep, state: 'draft' },
  })
  if (/\b(het|tat ca|moi viec|cac viec|chua gap|con lai|viec (cua )?hom nay|viec qua han)\b/.test(folded)) {
    const everything = /\b(het|tat ca|moi viec|qua han)\b/.test(folded)
    const source = open.filter((task) => (/qua han/.test(folded) ? task.due && task.due < today : task.due === today))
    const tasks = source.filter((task) => everything || task.priority !== 'Cao')
    const kept = source.filter((task) => !tasks.includes(task))
    if (!tasks.length) return { text: 'Không có việc nào cần dời cả.' }
    return propose(tasks, `Mình dời ${tasks.length} việc sang ${dayName(target)} nhé?`, kept.map((task) => task.title).join(', ') || undefined)
  }
  const query = cut(original, /^(doi|hoan|lui|chuyen)( han)?\b/, TIME_PHRASE, DAY_PHRASE, /\b(viec|task)\b/, FILLER, /\b(sang|qua|den|toi|vao|luc)\s*$/)
  const found = find(open, query)
  if (!found.length) return null
  const match = certain(found)
  const label = time ? `lúc ${time}${day ? ` ${dayName(target)}` : ''}` : `sang ${dayName(target)}`
  if (!match) return { text: 'Bạn muốn dời việc nào?', replies: found.slice(0, 4).map(({ item }) => `Dời ${item.title} ${time ? `${label.replace('lúc', 'sang')}` : label}`) }
  if (time) {
    const due = day ?? (match.due || today)
    return confirmOp(`Đổi hạn “${match.title}”`, `Sang ${when(due, time)} · hoàn tác được`, { type: 'retime', id: match.id, due, time }, `Mình đổi hạn thành ${when(due, time)} nhé?`)
  }
  if (match.due === target) return { text: `**${match.title}** đang có hạn ${dayName(target)} sẵn rồi.` }
  return propose([match], `Mình dời **${match.title}** sang ${dayName(target)} nhé?`)
}

const eventCard = (title: string, date: string, start: string, end?: string): Reply => {
  const finish = end && end > start ? end : fromMinutes(Math.min(toMinutes(start) + 60, 23 * 60 + 59))
  return {
    text: `Mình chuẩn bị **${title}**, ${when(date, `${start}–${finish}`)}. Nhắn “ok” là mình tạo.`,
    ctx: { awaiting: undefined, eventDraft: undefined },
    card: { kind: 'schedule', title, slots: [{ id: uid(), weekday: parseISODate(date).getDay(), start, end: finish }], alternatives: [], date, state: 'draft' },
  }
}

// Chưa nói ngày mà giờ đó hôm nay đã qua thì hiểu là ngày mai.
export const dateFor = (day: string | undefined, time: string | undefined) => {
  if (day) return day
  const now = new Date()
  return time && toMinutes(time) <= now.getHours() * 60 + now.getMinutes() ? addDays(1) : addDays(0)
}

// “Họp nhóm thứ Sáu 9h”: nói thẳng cuộc hẹn kèm giờ thì hiểu là muốn đặt lịch, trừ khi đang hỏi hoặc đang kể.
const bareEvent = (folded: string) =>
  /^(cuoc hop|hop|gap|kham|phong van)\b/.test(folded) && parseTimes(folded).length > 0 && !/\?|\b(may gio|khong|chua|roi|xong|hom qua|huy|met|chan|ap luc|lo qua|cang thang)\b/.test(folded)

function eventReply(original: string, folded: string): Reply | null {
  if (!bareEvent(folded) && (!/^(dat|them|tao|len|xep|hen)( giup minh| cho minh)?( mot)? ?(lich|cuoc hen|su kien|cuoc hop|hen)?\b/.test(folded) || !/^(hen\b|\w+( giup minh| cho minh)?( mot)? (lich|cuoc hen|su kien|cuoc hop|hen)\b)/.test(folded) || /\b(ielts|lich on)\b/.test(folded))) return null
  const keepNoun = /\bcuoc hop\b/.test(folded)
  const title =
    capitalize(
      cut(original, /^(dat|them|tao|len|xep|hen)\b/, /^(giup minh|cho minh)\b/, /^mot\b/, keepNoun ? /^cuoc\b/ : /^(lich|cuoc hen|su kien|hen)\b/, TIME_PHRASE, new RegExp(`\\b(den|toi|-)\\s*${TIME_PHRASE.source}`), DAY_PHRASE, FILLER, /\b(vao|luc|tu|den)\s*$/),
    ) || 'Lịch hẹn'
  const [start, end] = parseTimes(folded)
  const day = parseDay(folded)
  if (!start) return { text: `**${title}**${day ? ` ${dueLabel(day).toLowerCase()}` : ''}, mấy giờ bạn nhỉ?`, ctx: { awaiting: 'event-time', eventDraft: { title, date: day } } }
  return eventCard(title, dateFor(day, start), start, end)
}

function goalReply(original: string, folded: string, data: UserData): Reply | null {
  const add = /^(them|tao|dat|them mot|tao mot) (mot )?(muc tieu|thoi quen)\b/.exec(folded)
  if (add) {
    const title = capitalize(cut(original, /^(them|tao|dat)( mot)? (muc tieu|thoi quen)( moi)?( la)?\b/, FILLER))
    const habit = /thoi quen/.test(add[0])
    if (!title) return { text: `Bạn muốn thêm ${habit ? 'thói quen' : 'mục tiêu'} gì? Ví dụ “thêm ${habit ? 'thói quen đọc sách 20 phút' : 'mục tiêu IELTS 6.5'}”.` }
    return confirmOp(`Thêm ${habit ? 'thói quen' : 'mục tiêu'} “${title}”`, 'Trong MIRA · hoàn tác được', { type: habit ? 'add-habit' : 'add-goal', title }, 'Mình thêm vào nhé?')
  }
  const percent = /(?<!\d)(\d{1,3})\s*(%|phan tram)/.exec(folded)
  if (!percent) return null
  const progress = Number(percent[1])
  const found = find(data.goals, cut(original, /\d{1,3}\s*(%|phan tram)/, /\b(cap nhat|tien do|len|duoc|dat|dang|muc tieu|moi|da|minh)\b/, FILLER))
  if (!found.length) return null
  if (progress > 100) return { text: 'Tiến độ chỉ từ 0 đến 100% thôi nhé.' }
  const goal = certain(found)
  if (!goal) return { text: 'Bạn cập nhật mục tiêu nào?', replies: found.slice(0, 4).map(({ item }) => `${item.title} ${progress}%`) }
  return { text: progress >= 100 ? `Chúc mừng bạn! **${goal.title}** đã hoàn thành.` : `Mình cập nhật **${goal.title}** từ ${goal.progress}% lên ${progress}% rồi.`.replace('lên', progress < goal.progress ? 'xuống' : 'lên'), act: () => setGoalProgress(goal, progress), replies: [UNDO, 'Mở mục tiêu'] }
}

function memoryReply(original: string, folded: string, data: UserData, conversation: Conversation): Reply | null {
  if (/\b(nho (nhung )?gi|biet gi) ve (minh|toi|em)\b/.test(folded) || /^(ban )?nho gi\b/.test(folded)) {
    const active = data.memories.filter((memory) => memory.status === 'active')
    if (!data.memoryEnabled) return { text: 'Trí nhớ đang tắt nên mình không dùng ký ức nào cả.', replies: ['Mở trí nhớ'] }
    if (!active.length) return { text: 'Mình chưa ghi nhớ điều gì về bạn.' }
    return { text: `Mình đang nhớ ${active.length} điều:\n\n${active.map((memory) => `- ${memory.content}`).join('\n')}\n\nMuốn mình quên điều nào, bạn nhắn “quên…” nhé.`, replies: ['Mở trí nhớ'] }
  }
  if (/^(quen|dung nho)\b/.test(folded)) {
    const query = cut(original, /^(quen|dung nho)( giup minh)?( chuyen| viec| dieu)?( la| rang)?\b/, FILLER)
    return query ? forgetReply(query, data) : null
  }
  const remember = /^(mira )?(hay )?(ghi nho|nho)( giup minh| giup| cho minh)?( la| rang)?\b/
  if (!remember.test(folded) || /^nho (nhac|nha|ban|nguoi|me|bo)\b/.test(folded)) return null
  const content = capitalize(cut(original, remember, /\b(nhe|nha)$/))
  if (content.length < 4) return null
  if (!data.memoryEnabled || conversation.temporary) return { text: conversation.temporary ? 'Trò chuyện tạm thời không lưu ký ức. Bạn nhắn ở cuộc trò chuyện thường nhé.' : 'Trí nhớ đang tắt. Bạn bật lại trong Trí nhớ rồi nhắn mình nhé.', replies: conversation.temporary ? undefined : ['Mở trí nhớ'] }
  const memoryId = uid()
  const today = addDays(0)
  return {
    text: 'Mình ghi nhớ điều này nhé? Nhắn “ok” là mình lưu.',
    card: { kind: 'memory', memoryId, content, purpose: 'Bạn nhờ mình nhớ', state: 'proposed' },
    effect: (draft) => {
      draft.memories.unshift({ id: memoryId, content, purpose: 'Bạn nhờ mình nhớ', source: 'Từ cuộc trò chuyện', createdAt: today, updatedAt: today, status: 'pending' })
    },
  }
}

const WORKFLOWS: Array<[RegExp, Workflow['id']]> = [
  [/\b(ban tin|buoi sang|sang nay)\b/, 'morning'],
  [/\b(nhin lai|cuoi ngay|buoi toi)\b/, 'evening'],
  [/\b(tong ket|cuoi tuan)\b/, 'weekly'],
]

function settingsReply(folded: string, data: UserData): Reply | null {
  const on = /^(bat|mo)\b/.test(folded)
  const off = /^(tat|dung)\b/.test(folded)
  if (/\b(giao dien|che do|nen|theme|mode)\b/.test(folded) && /\b(toi|sang|dark|light|theo may)\b/.test(folded) && !/cham lai/.test(folded)) {
    const dark = /\b(toi|dark)\b/.test(folded.replace(/^(toi) /, ''))
    const theme = /theo may/.test(folded) ? 'system' : dark !== off ? 'dark' : 'light'
    return { text: `Mình đổi sang giao diện ${theme === 'dark' ? 'tối' : theme === 'light' ? 'sáng' : 'theo máy'} rồi.`, act: () => changeTheme(theme), replies: [UNDO] }
  }
  const personality = /\bvui ve\b/.test(folded) ? 'Vui vẻ' : /\bnhe nhang\b/.test(folded) ? 'Nhẹ nhàng' : /\bthang than\b/.test(folded) ? 'Thẳng thắn' : undefined
  if (personality && /\b(tinh cach|noi chuyen|giong|noi|tro nen|hay)\b/.test(folded)) return { text: `Được, từ giờ mình sẽ ${personality.toLowerCase()} hơn.`, act: () => changePersonality(personality), replies: [UNDO] }
  if (/\bcham lai\b/.test(folded) && !/\b(khong|sao|vi sao)\b/.test(folded)) {
    if (off || /\b(het|thoi)\b/.test(folded)) return { text: 'Mình tắt chế độ chậm lại rồi, mọi việc hôm nay hiện lại như thường.', act: () => changeSlow(false), replies: [UNDO, 'Hôm nay có gì?'] }
    return { text: 'Được, hôm nay mình đi chậm lại. Mình chỉ giữ việc quan trọng và lịch hẹn trên Trang chủ.', act: () => changeSlow(true), replies: [UNDO, 'Dời việc chưa gấp sang mai'] }
  }
  if (!on && !off) return null
  if (/\bthong bao\b/.test(folded) && off) return { text: 'Mình tắt thông báo rồi. Tự động hóa vẫn chạy bình thường.', act: () => changeNotifications(false), replies: [UNDO] }
  if (/\bthong bao\b/.test(folded) && /^bat\b/.test(folded)) return { text: 'Mình bật thông báo rồi.', act: () => changeNotifications(true), replies: [UNDO] }
  const id = WORKFLOWS.find(([pattern]) => pattern.test(folded))?.[1]
  const workflow = data.workflows.find((item) => item.id === id)
  if (workflow && (off || /^bat\b/.test(folded))) {
    if (workflow.enabled === !off) return { text: `**${workflow.title}** đang ${off ? 'tắt' : 'bật'} sẵn rồi.` }
    return { text: `Mình ${off ? 'tắt' : 'bật'} **${workflow.title}** rồi${off ? '' : `, chạy lúc ${workflow.time}`}.`, act: () => changeWorkflow(workflow.id, !off), replies: [UNDO, 'Mở tự động hóa'] }
  }
  return null
}

function searchReply(original: string, folded: string, data: UserData): Reply | null {
  if (!/^(tim|kiem|tim kiem)\b/.test(folded)) return null
  const query = cut(original, /^(tim kiem|tim|kiem)\b/, FILLER)
  if (!query) return null
  const needle = fold(query)
  const has = (text: string) => fold(text).includes(needle)
  const notes = data.notes.filter((note) => has(note.title) || has(note.body))
  const lines = [
    ...data.tasks.filter((task) => has(task.title)).map((task) => `- **Việc:** ${task.title} (${task.status.toLowerCase()})`),
    ...notes.map((note) => `- **Ghi chú:** ${note.title}`),
    ...visibleEvents(data)
      .filter((event) => has(event.title))
      .map((event) => `- **Lịch:** ${event.title}, ${event.start}`),
    ...data.goals.filter((goal) => has(goal.title)).map((goal) => `- **Mục tiêu:** ${goal.title} (${goal.progress}%)`),
    ...data.memories.filter((memory) => memory.status === 'active' && has(memory.content)).map((memory) => `- **Ký ức:** ${memory.content}`),
  ]
  if (!lines.length) return { text: `Mình không tìm thấy gì về “${query}”.` }
  return { text: `Mình tìm thấy ${lines.length} mục về “${query}”:\n\n${lines.slice(0, 10).join('\n')}`, replies: notes.slice(0, 2).map((note) => `Mở ghi chú ${note.title}`) }
}

function askDay(folded: string, data: UserData): Reply | null {
  if (/\bqua han\b/.test(folded) && folded.split(' ').length <= 6) return overdueReply(data)
  const asks = /\b(co gi|co viec gi|co viec nao|co lich gi|co lich khong|co lich|lam gi|con gi|con viec gi|con viec|the nao|ranh khong|ban khong|co ban)\b/.test(folded) || /^(xem |cho minh xem )?(lich|viec|ke hoach|cong viec)\b/.test(folded)
  if (!asks) return null
  const week = /\btuan (nay|sau|toi)\b/.exec(folded)
  const day = parseDay(folded)
  if (week && !/\b(thu|t[2-7]|chu nhat|cn)\b/.test(folded)) return weekReply(data, week[1] !== 'nay')
  return day ? dayReply(data, day) : null
}

// Câu mở đầu bằng yêu cầu viết hay nhắc thì để kịch bản riêng lo, kể cả khi bên trong có chữ “xong” hay “dời”.
const WRITING = /^(ghi chu|ghi lai|nhac|nho nhac|them viec|tao viec|them task|soan|viet|gui (mail|email|thu)|chuan bi|xep giup)\b/

// Các lệnh MIRA hiểu thêm ngoài kịch bản F3–F6. Trả về null để buildReply xử lý tiếp.
export function agentReply(original: string, data: UserData, conversation: Conversation): Reply | null {
  const text = original.normalize('NFC').trim()
  const folded = fold(text).replace(/[.!]+$/, '').replace(/^(mira oi|mira|ban oi)[, ]+/, '').replace(/\s+/g, ' ').trim()
  const clean = text.replace(/[.!]+$/, '').replace(/^(mira ơi|mira|bạn ơi)[, ]+/i, '').trim()

  const reminder = reminderReply(clean, folded, data, conversation)
  if (reminder) return reminder

  const pending = pendingMessage(conversation)
  if (pending) {
    const ref = { conversationId: conversation.id, messageId: pending.id }
    const instead = pending.card.kind === 'task' && !pending.card.time ? remindInstead(clean, folded, pending.card.title) : null
    if (instead) return { ...instead, act: () => { dropCard(ref); instead.act?.() } }
    const decision = decisionOf(clean)
    if (decision) return decision === 'yes' ? accept(pending.card, ref, data) : decline(pending.card, ref)
    const adjusted = pending.card.kind === 'plan' ? adjustPlan(clean, folded, pending.card, ref, data) : adjust(folded, pending, ref)
    if (adjusted) return adjusted
  } else if (decisionOf(clean)) {
    return { text: 'Hiện không có gì đang chờ bạn duyệt ở đây. Bạn cần mình làm gì tiếp?' }
  }

  if (/^(hoan tac|undo|lam lai nhu cu|tra lai nhu cu)\b/.test(folded)) {
    const undo = nextUndo(data)
    return undo ? { text: `Mình đã hoàn tác: **${undo.text.replace(/^Đã /, '').toLowerCase().slice(0, 1)}${undo.text.replace(/^Đã /, '').slice(1)}**.`, act: undo.run } : { text: 'Không có việc nào để hoàn tác.' }
  }
  const plan = planReply(clean, folded, data)
  if (plan) return plan
  if (WRITING.test(folded)) return null
  if (/\b(lam|giup) duoc (nhung )?gi\b|\b(huong dan|tro giup)\b|^help$/.test(folded)) return { text: `Bạn cứ nhắn như nói chuyện, ví dụ:\n\n${HELP}` }
  if (/\b(dang cho (minh|duyet|toi)|cho minh (duyet|quyet dinh)|can minh (duyet|quyet dinh|phan hoi))\b/.test(folded) && !/^mo\b/.test(folded)) return waitingReply(data)
  if (/^(doc|xem|cho minh (nghe|xem)|chay)\b/.test(folded)) {
    const id = WORKFLOWS.find(([pattern]) => pattern.test(folded))?.[1]
    const workflow = /\b(ban tin|tong ket|nhin lai)\b/.test(folded) && data.workflows.find((item) => item.id === id)
    if (workflow) return briefReply(data, workflow)
  }
  const mood = /^(hom nay )?(minh |toi )?(thay |cam thay |dang )?(vui|binh thuong)( qua| lam| ve)?$/.exec(folded)
  if (mood) {
    const happy = mood[4] === 'vui'
    return { text: happy ? 'Nghe vui quá, chúc bạn một ngày trôi chảy nhé.' : 'Cảm ơn bạn đã cho mình biết nhé.', act: () => saveMood(happy ? 'Vui' : 'Bình thường'), replies: ['Hôm nay có gì?'] }
  }
  if (/^(cam on|thank|thanks)\b/.test(folded)) return { text: 'Không có gì đâu. Cần gì bạn cứ nhắn mình.' }
  if (/^(mo|bat) bang (dieu khien )?demo$/.test(folded)) return { text: 'Mình mở bảng điều khiển demo.', act: () => useSim.getState().set({ demoOpen: true }) }

  return (
    settingsReply(folded, data) ??
    openReply(folded, clean, data) ??
    askDay(folded, data) ??
    searchReply(clean, folded, data) ??
    memoryReply(clean, folded, data, conversation) ??
    removeReply(clean, folded, data) ??
    moveReply(clean, folded, data) ??
    goalReply(clean, folded, data) ??
    eventReply(clean, folded) ??
    completeReply(clean, folded, data)
  )
}

export function eventTimeReply(original: string, draft: ChatContext['eventDraft']): Reply | null {
  const folded = fold(original)
  const [start, end] = parseTimes(folded)
  // Trả lời gọn bằng một con số như “9” hoặc “15”.
  const bare = /^\s*(?:luc )?(\d{1,2})\s*$/.exec(folded)?.[1]
  const from = start ?? (bare && Number(bare) < 24 ? `${bare.padStart(2, '0')}:00` : undefined)
  return draft && from ? eventCard(draft.title, dateFor(parseDay(folded) ?? draft.date, from), from, end) : null
}
