import { addDays, clockNow, dueLabel, toMinutes } from '../../lib/utils'
import { isOpenTask, isSlow, occursOn, visibleEvents } from '../../store/selectors'
import { getData, updateData } from '../../store/useApp'
import { useSim } from '../../store/useSim'
import type { Card, Settings, Task, UserData } from '../../store/types'
import { FEED_ID, findConversation } from '../chat/engine'
import { postMessage } from './actions'
import { PLANS } from './plans'
import { jobState, waitingItems } from './status'

interface Nudge {
  // Mỗi chuyện chỉ nhắn một lần trong ngày.
  key: string
  urgent: boolean
  title: string
  text: string
  reason: string
  card?: Card
}

const GAP_MS = 60 * 60 * 1000

const reschedule = (tasks: Task[], keep?: string): Card => ({
  kind: 'reschedule',
  items: tasks.map((task) => ({ taskId: task.id, title: task.title, from: task.due, to: addDays(1) })),
  keep,
  state: 'draft',
})

// Hạn của việc quan trọng rơi vào ngay trong hoặc sát sau một lịch hẹn.
function deadlineClash(data: UserData, anyTime: boolean): Nudge | undefined {
  const today = addDays(0)
  const open = data.tasks.filter((task) => isOpenTask(task) && task.due === today)
  for (const task of open) {
    if (task.priority !== 'Cao' || !task.time) continue
    const deadline = toMinutes(task.time)
    const event = visibleEvents(data).find(
      (item) => occursOn(item, today) && toMinutes(item.start) < deadline && toMinutes(item.end) > deadline - 60 && (anyTime || clockNow() < item.start),
    )
    if (!event) continue
    const movable = open.filter((item) => item.priority !== 'Cao')
    return {
      key: `clash:${task.id}`,
      urgent: true,
      title: `“${task.title}” sát giờ ${event.title}`,
      text: `Hôm nay bạn có **${event.title}** lúc ${event.start}–${event.end}, mà hạn **${task.title}** là ${task.time}. Mình gợi ý xong việc này trước ${event.start}.${movable.length ? `\n\nĐể bạn có thêm thời gian, mình có thể dời **${movable.length} việc** chưa gấp sang mai.` : ''}`,
      reason: 'Hạn của việc quan trọng sát với lịch hẹn',
      card: movable.length ? reschedule(movable, `${task.title} (${task.time})`) : undefined,
    }
  }
}

// Việc quan trọng của ngày mai mà MIRA có thể chuẩn bị trước.
function prepareTomorrow(data: UserData): Nudge | undefined {
  for (const task of data.tasks) {
    if (!isOpenTask(task) || task.priority !== 'Cao' || task.due !== addDays(1)) continue
    const plan = PLANS.find((item) => item.match.test(task.title.toLowerCase()))
    if (!plan || data.jobs.some((job) => job.planId === plan.id && jobState(job, data))) continue
    return {
      key: `prepare:${task.id}`,
      urgent: false,
      title: `Mai có “${task.title}”`,
      text: `Ngày mai có **${task.title}**. Mình làm trước phần khung cho bạn đỡ phải bắt đầu từ trang trắng nhé?`,
      reason: 'Việc quan trọng có hạn ngày mai',
      card: { kind: 'job', planId: plan.id },
    }
  }
}

function overdueTask(data: UserData): Nudge | undefined {
  // Việc đã nằm trong một đề xuất khác đang chờ thì không hỏi lại.
  const asked = new Set(
    waitingItems(data).flatMap((item) => {
      if (item.kind === 'proposal') return item.run.proposal?.items.map(({ taskId }) => taskId) ?? []
      return item.message.card?.kind === 'reschedule' ? item.message.card.items.map(({ taskId }) => taskId) : []
    }),
  )
  const task = data.tasks.find((item) => isOpenTask(item) && item.priority !== 'Cao' && item.due && item.due < addDays(0) && !asked.has(item.id))
  if (!task) return
  return {
    key: `overdue:${task.id}`,
    urgent: false,
    title: `“${task.title}” đã quá hạn`,
    text: `**${task.title}** có hạn ${task.due === addDays(-1) ? 'hôm qua' : dueLabel(task.due)} mà chưa xong. Không sao cả, mình dời sang mai cho bạn nhé?`,
    reason: 'Có việc đã quá hạn',
    card: reschedule([task]),
  }
}

export const inQuietHours = ({ quietFrom, quietTo }: Pick<Settings, 'quietFrom' | 'quietTo'>, now = clockNow()) =>
  quietFrom <= quietTo ? now >= quietFrom && now < quietTo : now >= quietFrom || now < quietTo

const sentKey = (key: string) => `${addDays(0)}:${key}`

// force dùng cho bảng demo: bỏ qua giờ trong ngày, giờ yên lặng và mức nhắn trong Cài đặt.
export function sendNudge(force = false) {
  const data = getData()
  const { settings, nudges } = data
  if (!force) {
    if (settings.proactive === 'Tắt' || inQuietHours(settings) || useSim.getState().typing) return false
    if (nudges.lastAt && Date.now() - Date.parse(nudges.lastAt) < GAP_MS) return false
  }
  if (findConversation(data, FEED_ID)?.messages.some((message) => message.status === 'streaming')) return false

  // Đang “chậm lại” thì chỉ nhắn chuyện gấp.
  const urgentOnly = !force && (settings.proactive === 'Chỉ việc gấp' || isSlow(data))
  const nudge = [deadlineClash(data, force), prepareTomorrow(data), overdueTask(data)].find(
    (item) => item && (item.urgent || !urgentOnly) && !nudges.sent.includes(sentKey(item.key)),
  )
  if (!nudge) return false

  updateData((draft) => {
    const today = addDays(0)
    draft.nudges = { lastAt: new Date().toISOString(), sent: [...draft.nudges.sent.filter((key) => key.startsWith(today)), sentKey(nudge.key)] }
  })
  postMessage(FEED_ID, { text: nudge.text, reason: nudge.reason, card: nudge.card }, { kind: 'message', title: `MIRA nhắn: ${nudge.title}`, body: nudge.reason, to: `/chat/thread?c=${FEED_ID}` })
  return true
}

// Các luồng demo khác không bị tin chủ động chen ngang.
export const holdNudges = () =>
  updateData((data) => {
    data.nudges.lastAt = new Date().toISOString()
  })
