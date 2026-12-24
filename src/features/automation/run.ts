import { useEffect } from 'react'
import { addDays, clockNow, fromMinutes, shiftISODate, toISODate, toMinutes, uid, WEEKDAYS } from '../../lib/utils'
import { notify } from '../../store/log'
import { isOpenTask, occursOn, PRIORITY_RANK, visibleEvents } from '../../store/selectors'
import { getData, updateData, useAccount } from '../../store/useApp'
import { useSim } from '../../store/useSim'
import type { RescheduleItem, Task, UserData, Workflow, WorkflowId, WorkflowRun } from '../../store/types'
import { moveTasks } from '../chat/actions'

// Thứ tự hiển thị các ngày trong tuần, bắt đầu từ Thứ Hai.
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0]

export const scheduleLabel = ({ time, days }: Workflow) => {
  if (days.length === 7) return `${time}, hằng ngày`
  return `${time}, ${WEEK_ORDER.filter((day) => days.includes(day)).map((day) => WEEKDAYS[day]).join(', ')}`
}

const byPriority = (tasks: Task[]) => [...tasks].sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority])

// Workflow chỉ đọc và tóm tắt, không thay đổi dữ liệu của người dùng.
export function summarize(workflow: Workflow, data: UserData) {
  const today = addDays(0)
  const tomorrow = addDays(1)
  const events = visibleEvents(data)
  const lines: string[] = []
  const includes = (content: Workflow['contents'][number]) => workflow.contents.includes(content)

  if (workflow.id === 'morning') {
    const todayEvents = events.filter((event) => occursOn(event, today)).sort((a, b) => a.start.localeCompare(b.start))
    const tasks = byPriority(data.tasks.filter((task) => isOpenTask(task) && task.due === today))
    if (includes('Lịch')) lines.push(`Lịch: ${todayEvents.length ? todayEvents.map((event) => `${event.title} ${event.start}`).join(', ') : 'hôm nay chưa có lịch'}.`)
    if (includes('Việc')) lines.push(tasks.length ? `Việc: ${tasks.length} việc hôm nay, ưu tiên “${tasks[0].title}”.` : 'Việc: hôm nay chưa có việc nào.')
    if (includes('Nhắc nhở')) lines.push(`Nhắc nhở: ${data.tasks.filter((task) => isOpenTask(task) && task.due === tomorrow).length} việc có hạn ngày mai.`)
  }

  if (workflow.id === 'evening') {
    const todayTasks = data.tasks.filter((task) => task.due === today)
    const left = byPriority(todayTasks.filter(isOpenTask))
    if (includes('Việc')) lines.push(`Việc: đã xong ${todayTasks.filter((task) => task.status === 'Đã xong').length}, còn lại ${left.length}.`)
    if (includes('Lịch')) lines.push(`Lịch ngày mai: ${events.filter((event) => occursOn(event, tomorrow)).length} sự kiện.`)
    if (includes('Nhắc nhở')) lines.push(left.length ? `Gợi ý: ngày mai bắt đầu bằng “${left[0].title}”.` : 'Gợi ý: hôm nay bạn đã làm tốt, nghỉ ngơi nhé.')
  }

  if (workflow.id === 'weekly') {
    lines.push(data.goals.length ? `Mục tiêu: ${data.goals.map((goal) => `${goal.title} đạt ${goal.progress}%`).join(', ')}.` : 'Mục tiêu: bạn chưa có mục tiêu nào.')
    if (includes('Việc')) lines.push(`Việc: đã xong ${data.tasks.filter((task) => task.status === 'Đã xong').length}, còn lại ${data.tasks.filter(isOpenTask).length}.`)
    if (includes('Lịch')) {
      const count = Array.from({ length: 7 }, (_, index) => shiftISODate(today, index + 1)).reduce(
        (total, date) => total + events.filter((event) => occursOn(event, date)).length,
        0,
      )
      lines.push(`Lịch: ${count} sự kiện trong 7 ngày tới.`)
    }
    if (includes('Nhắc nhở')) lines.push(`Nhắc nhở: ${data.tasks.filter((task) => isOpenTask(task) && task.due && task.due < today).length} việc đã qua hạn.`)
    const lagging = [...data.goals].sort((a, b) => a.progress - b.progress)[0]
    lines.push(lagging ? `Gợi ý tuần sau: dành thêm thời gian cho “${lagging.title}”.` : 'Gợi ý tuần sau: thử đặt một mục tiêu nhỏ.')
  }

  return lines.join('\n')
}

// Cuối ngày còn việc chưa gấp thì đề xuất dời sang mai, chờ người dùng xác nhận (FR-05).
const proposeMoves = (data: UserData): RescheduleItem[] =>
  data.tasks
    .filter((task) => isOpenTask(task) && task.due === addDays(0) && task.priority !== 'Cao')
    .map((task) => ({ taskId: task.id, title: task.title, from: task.due, to: addDays(1) }))

export function runWorkflow(id: WorkflowId, trigger: WorkflowRun['trigger'] = 'Chạy ngay') {
  const sim = useSim.getState()
  const failed = sim.workflowFailure
  if (failed) sim.set({ workflowFailure: false })
  const runId = uid()

  updateData((data) => {
    const workflow = data.workflows.find((item) => item.id === id)
    if (!workflow) return
    const at = new Date().toISOString()
    if (failed) {
      workflow.runs.unshift({ id: runId, at, trigger, status: 'Lỗi', summary: 'Mình chưa lấy được dữ liệu cho lần chạy này. Bạn thử chạy lại nhé.' })
      notify(data, { kind: 'error', title: `${workflow.title} chưa chạy được`, body: 'Bạn mở lịch sử chạy để chạy lại nhé.', to: `/me/automation/${id}` })
      return
    }
    const summary = summarize(workflow, data)
    const items = id === 'evening' ? proposeMoves(data) : []
    workflow.runs.unshift({ id: runId, at, trigger, status: 'Thành công', summary, proposal: items.length ? { items, state: 'pending' } : undefined })
    const to = id === 'morning' ? '/' : id === 'weekly' ? `/space/goals?summary=${runId}` : `/me/automation/${id}?run=${runId}`
    notify(data, { kind: 'workflow', title: `${workflow.title} đã sẵn sàng`, body: summary.split('\n')[0], to })
  })
  return !failed
}

const patchProposal = (data: UserData, workflowId: WorkflowId, runId: string, recipe: (proposal: NonNullable<WorkflowRun['proposal']>) => void) => {
  const proposal = data.workflows.find((item) => item.id === workflowId)?.runs.find((item) => item.id === runId)?.proposal
  if (proposal) recipe(proposal)
}

export const confirmProposal = (workflowId: WorkflowId, runId: string, items: RescheduleItem[]) =>
  moveTasks(items, { workflowId, runId }, (data, moved) =>
    patchProposal(data, workflowId, runId, (proposal) => {
      proposal.state = moved.length ? 'done' : 'rejected'
      if (moved.length) proposal.items = moved
    }),
  )

export const rejectProposal = (workflowId: WorkflowId, runId: string) =>
  updateData((data) =>
    patchProposal(data, workflowId, runId, (proposal) => {
      proposal.state = 'rejected'
    }),
  )

const CATCH_UP_MINUTES = 120

// Chưa có máy chủ nên lịch chạy chỉ hoạt động khi app đang mở; mở app trong vòng 2 giờ sau giờ hẹn thì chạy bù.
export function useWorkflowSchedule() {
  const ready = useAccount()?.welcomed ?? false
  useEffect(() => {
    if (!ready) return
    let since = fromMinutes(Math.max(0, toMinutes(clockNow()) - CATCH_UP_MINUTES))
    const tick = () => {
      const now = clockNow()
      // Qua nửa đêm thì tính lại từ đầu ngày.
      if (now < since) since = '00:00'
      const today = addDays(0)
      for (const { id, enabled, days, time, runs } of getData().workflows) {
        const due = enabled && days.includes(new Date().getDay()) && time >= since && time <= now
        const ran = runs.some((run) => run.trigger === 'Theo lịch' && toISODate(new Date(run.at)) === today)
        if (due && !ran) runWorkflow(id, 'Theo lịch')
      }
      since = now
    }
    tick()
    const timer = setInterval(tick, 20_000)
    return () => clearInterval(timer)
  }, [ready])
}
