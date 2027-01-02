import { uid } from '../../lib/utils'
import { logActivity, notify } from '../../store/log'
import { isOpenTask } from '../../store/selectors'
import { useAgent } from '../../store/useAgent'
import { getData, updateData } from '../../store/useApp'
import { toast } from '../../store/useToast'
import type { Conversation, Reminder, UserData } from '../../store/types'
import { capitalize, cut, find, fold } from '../agent/language'
import { undoEntry } from '../chat/actions'
import { FEED_ID, isViewing, openFeed } from '../chat/engine'
import type { Reply } from '../chat/script'
import { callOut } from './callOut'
import { clockOf, dayOf, isOnlyWhen, leftLabel, parseWhen, type When, withoutWhen } from './when'

const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1)
const UNNAMED = 'Tới giờ bạn dặn'
export const nameOf = ({ title }: Pick<Reminder, 'title'>) => (title === UNNAMED ? '' : lower(title))

export const waitingReminders = (data: UserData) => data.reminders.filter((item) => item.state === 'waiting').sort((a, b) => a.at.localeCompare(b.at))
export const ringingReminders = (data: UserData) => data.reminders.filter((item) => item.state === 'ringing')

const patch = (data: UserData, id: string, next: Partial<Reminder>) => {
  const item = data.reminders.find((entry) => entry.id === id)
  if (!item) return
  // Nút trả lời nhanh của lần gọi trước hết tác dụng khi đã có quyết định.
  const call = item.callId && data.conversations.find(({ id: conversationId }) => conversationId === FEED_ID)?.messages.find((message) => message.id === item.callId)
  if (call) call.replies = undefined
  Object.assign(item, next)
}

// Mọi thay đổi với một nhắc hẹn đều hoàn tác được về đúng trạng thái trước đó.
function change(text: string, id: string, recipe: (data: UserData) => void) {
  let entryId = ''
  updateData((data) => {
    const from = data.reminders.find((item) => item.id === id)
    const before = from && { ...from }
    recipe(data)
    entryId = logActivity(data, { text, permission: 'Trong MIRA', undo: { kind: 'reminder', id, from: before } })
  })
  toast(text, () => undoEntry(entryId))
}

const addReminder = (reminder: Reminder) =>
  change(`Hẹn nhắc ${nameOf(reminder) || 'bạn'} lúc ${clockOf(reminder.at)}`, reminder.id, (data) => {
    data.reminders.push(reminder)
  })

export const moveReminder = (id: string, at: Date) => {
  const label = [clockOf(at), dayOf(at)].filter(Boolean).join(' ')
  change(`Nhắc lại lúc ${label}`, id, (data) => patch(data, id, { at: at.toISOString(), state: 'waiting', setAt: new Date().toISOString() }))
}

export const cancelReminder = (id: string) => change('Đã bỏ nhắc', id, (data) => patch(data, id, { state: 'cancelled' }))

export const finishReminder = (id: string) => {
  const reminder = getData().reminders.find((item) => item.id === id)
  if (!reminder) return
  change(nameOf(reminder) ? `Đã xong “${reminder.title}”` : 'Đã xong', id, (data) => {
    patch(data, id, { state: 'done' })
    const task = data.tasks.find((item) => item.id === reminder.taskId)
    if (task) task.status = 'Đã xong'
  })
}

export const snoozeReminder = (id: string, minutes: number) => moveReminder(id, new Date(Date.now() + minutes * 60_000))

// ---------- Hiểu câu nhắn ----------

const ASK = /\b(?:nho )?(?:nhac(?: (?:giup|cho|lai))?|(?:keu|goi|bao|danh thuc)(?= (?:minh|t|tao|toi|tui)\b))(?: (?:minh|t|tao|toi|tui|em|to)\b)?(?: (?:la|rang|phai|nho|viec)\b)?/
const PARTICLES = [/\b(?:nhe|nha|nhen|giup minh|giup t|dum|gium|cai|di)\s*$/, /^(?:thi|la|phai|de)\b/]
const EDIT_REPLIES = ['10 phút nữa thôi', '1 tiếng nữa', 'Khỏi nhắc nữa']

const moment = ({ at, later }: When) => {
  const ms = at.getTime() - Date.now()
  const clock = clockOf(at)
  return !later && ms < 3 * 3_600_000 ? `**${leftLabel(ms)} nữa**, lúc ${clock}` : `lúc **${clock}**${dayOf(at) ? ` ${dayOf(at)}` : ' hôm nay'}`
}

const setReply = (title: string, when: When, first: boolean): Reply => {
  const now = new Date().toISOString()
  const reminder: Reminder = { id: uid(), title: title || UNNAMED, at: when.at.toISOString(), setAt: now, state: 'waiting' }
  const what = title ? `nhắc bạn ${lower(title)}` : 'gọi bạn'
  const note = when.guess ? ' Giờ này mình đoán thôi, muốn sớm hay trễ hơn cứ nói nhé.' : when.rolled ? ' Hôm nay qua giờ đó rồi nên mình hẹn sang ngày mai.' : ''
  return { text: `Được, ${moment(when)} mình ${what}.${note}`, card: { kind: 'reminder', reminderId: reminder.id, first }, act: () => addReminder(reminder), replies: EDIT_REPLIES }
}

const moveReply = (reminder: Reminder, when: When, again: boolean): Reply => ({
  text: `${again ? 'Ừ' : 'Mình đổi rồi'}, ${moment(when)} mình ${again ? 'gọi lại' : 'nhắc'} nhé.`,
  card: { kind: 'reminder', reminderId: reminder.id },
  act: () => moveReminder(reminder.id, when.at),
  replies: again ? undefined : EDIT_REPLIES,
})

const listReply = (data: UserData): Reply => {
  const waiting = waitingReminders(data)
  if (!waiting.length) return { text: 'Bạn chưa dặn mình nhắc gì. Cứ nói kiểu “tí nhắc mình tắt bếp” là được.' }
  return { text: `Mình đang giữ ${waiting.length} lời nhắc:\n\n${waiting.map((item) => `- **${[clockOf(item.at), dayOf(item.at)].filter(Boolean).join(' ')}** ${nameOf(item) || 'gọi bạn'}`).join('\n')}` }
}

export function reminderReply(clean: string, folded: string, data: UserData, conversation: Conversation): Reply | null {
  const ringing = ringingReminders(data)[0]
  // Thẻ vừa bàn gần nhất; nếu đó là thẻ khác thì “ok”, “thôi” dành cho thẻ ấy.
  const card = conversation.messages.slice(-6).reverse().find((message) => message.card)?.card
  const recent = card?.kind === 'reminder' ? data.reminders.find((item) => item.id === card.reminderId && item.state === 'waiting') : undefined
  const current = ringing ?? recent
  const clock = current && clockOf(current.at)

  if (ringing) {
    if (/^(ok |u |uh |roi |da )?(xong|lam|xem|uong|an|biet|nho|nghe)( xong)?( roi| nha| nhe)*$|^(ok|oke|okay|u|uh|roi|da)$/.test(folded)) return { text: nameOf(ringing) ? `Tuyệt, xong **${nameOf(ringing)}** rồi nhé.` : 'Ok bạn nhé.', act: () => finishReminder(ringing.id), replies: ['Hôm nay còn gì?'] }
    if (/^(thoi|bo qua|khoi|khong|dung)( khoi)?( can)?( nhac)?( nua)?$/.test(folded)) return { text: 'Ừ, mình không nhắc chuyện này nữa.', act: () => cancelReminder(ringing.id) }
  }
  if (recent && !ringing) {
    if (/^(ok|oke|okay|u|uh|duoc|dong y|dung roi)( nhe| nha)?$/.test(folded)) return { text: `Ừ, tới ${clock} mình gọi. Bạn cứ làm việc khác đi.` }
    if (/^(thoi|khong|huy|bo)( di)?$/.test(folded)) return { text: 'Mình bỏ lời nhắc này rồi.', act: () => cancelReminder(recent.id) }
    const shift = /^(som|tre|muon)( hon)?( mot)?( ti| chut| xiu)?( nua)?$/.exec(folded)
    if (shift) return moveReply(recent, { at: new Date(Math.max(Date.now() + 60_000, Date.parse(recent.at) + (shift[1] === 'som' ? -10 : 10) * 60_000)) }, false)
  }
  if (/^(thoi )?(bo|huy|xoa|khoi|dung|khong can)( cai| loi)? nhac\b/.test(folded)) {
    const query = cut(clean, /^(thoi )?(bo|huy|xoa|khoi|dung|khong can)( cai| loi)? nhac( hen)?\b/, /\b(nua|nhe|nha|di)\s*$/)
    const open = [...ringingReminders(data), ...waitingReminders(data)]
    const target = (query ? find(open, query)[0]?.item : undefined) ?? (query ? undefined : (current ?? (open.length === 1 ? open[0] : undefined)))
    if (target) return { text: `Mình bỏ lời nhắc${nameOf(target) ? ` **${nameOf(target)}**` : ''} rồi.`, act: () => cancelReminder(target.id), replies: ['Hoàn tác'] }
    return open.length ? { text: 'Bạn muốn bỏ lời nhắc nào?', replies: open.slice(0, 4).map((item) => `Bỏ nhắc ${nameOf(item)}`) } : { text: 'Hiện mình không giữ lời nhắc nào.' }
  }
  if (/\bnhac( hen| nho)? (gi|nao|chua)\b|^(xem )?(cac |danh sach )?(loi nhac|nhac hen)$/.test(folded)) return listReply(data)
  if (current && isOnlyWhen(clean)) {
    const when = parseWhen(folded, { editing: true, clock })
    if (when) return moveReply(current, when, Boolean(ringing))
  }

  // “nhạc” bỏ dấu cũng thành “nhac”, nên soát lại trên chữ gốc.
  if (!ASK.test(folded) || /nhạc/i.test(clean)) return null
  const when = parseWhen(folded)
  // Ngày khác thì giữ luồng tạo việc có xác nhận; tới giờ của việc đó MIRA vẫn nhắc.
  if (!when || (when.later && /^(nho )?nhac\b/.test(folded))) return null
  return setReply(capitalize(cut(withoutWhen(cut(clean, ASK)), ...PARTICLES)), when, !data.reminders.length)
}

// Đang chờ duyệt “Nhắc mình xem phim” mà chưa có giờ: nói “30 phút nữa” là thành lời nhắc.
export const remindInstead = (clean: string, folded: string, title: string): Reply | null => {
  const when = isOnlyWhen(clean) ? parseWhen(folded) : null
  return when && !when.later ? setReply(title, when, !getData().reminders.length) : null
}

// ---------- Tới giờ ----------

const ring = (reminder: Reminder) => {
  const late = Date.now() - Date.parse(reminder.at) > 90_000
  const name = nameOf(reminder)
  const title = late ? `Lúc ${clockOf(reminder.at)} bạn dặn mình ${name ? `nhắc ${name}` : 'gọi'}` : name ? `Tới giờ ${name} rồi` : 'Tới giờ bạn dặn rồi'
  updateData((data) => {
    const item = data.reminders.find((entry) => entry.id === reminder.id)
    if (!item) return
    const feed = openFeed(data)
    const callId = uid()
    item.state = 'ringing'
    item.callId = callId
    feed.messages.push({ id: callId, role: 'mira', at: new Date().toISOString(), status: 'done', text: `${title}.${late ? ' Lúc đó MIRA đang đóng nên giờ mình mới nói được.' : ''}`, card: { kind: 'reminder', reminderId: reminder.id }, replies: ['Xong rồi', '10 phút nữa', 'Khỏi nhắc nữa'] })
    if (!isViewing(FEED_ID)) feed.unread = true
    notify(data, { kind: 'reminder', title, body: `Bạn dặn lúc ${clockOf(reminder.at)}.`, to: '/' })
  })
  // Thẻ gọi thay chỗ khung trả lời đang mở, để một chuyện không hiện hai nơi.
  useAgent.getState().set({ replyOpen: false })
  if (getData().settings.notifications) callOut(title)
}

// Mỗi giây soát một lần. Lời nhắc gắn với việc thì theo giờ của việc, việc xong rồi thì thôi.
export function checkReminders() {
  const data = getData()
  for (const item of data.reminders) {
    const task = item.state === 'waiting' && item.taskId ? data.tasks.find((entry) => entry.id === item.taskId) : undefined
    const at = task?.due && task.time && new Date(`${task.due}T${task.time}`).toISOString()
    if (at && at !== item.at && !item.callId) return updateData((draft) => patch(draft, item.id, { at, setAt: new Date().toISOString() }))
  }
  const due = data.reminders.find((item) => {
    if (item.state !== 'waiting') return false
    const task = item.taskId ? data.tasks.find((entry) => entry.id === item.taskId) : undefined
    if (item.taskId && (!task || !isOpenTask(task) || !task.due || !task.time)) return true
    return Date.parse(item.at) <= Date.now()
  })
  if (!due) return
  const task = due.taskId ? data.tasks.find((entry) => entry.id === due.taskId) : undefined
  if (due.taskId && (!task || !isOpenTask(task) || !task.due || !task.time)) {
    updateData((draft) => patch(draft, due.id, { state: 'cancelled' }))
    return
  }
  // MIRA đang nói dở thì chờ hết câu.
  if (data.conversations.find((item) => item.id === FEED_ID)?.messages.at(-1)?.status === 'streaming') return
  ring(due)
}

// Bảng demo: kéo lời nhắc gần nhất tới ngay bây giờ.
export const ringNext = () => {
  const [next] = waitingReminders(getData())
  if (next) ring(next)
  return Boolean(next)
}

export const isReminderCommand = (text: string) => ringingReminders(getData()).length > 0 && /^(ok|u|uh|xong|roi|ti|lat|chut|\d+ ?(p|phut|tieng)|thoi|khoi|bo qua|mai|toi)\b/.test(fold(text))
