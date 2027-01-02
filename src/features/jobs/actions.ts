import { uid } from '../../lib/utils'
import { notify } from '../../store/log'
import { getData, updateData } from '../../store/useApp'
import { useSim } from '../../store/useSim'
import { announce } from '../../store/useToast'
import type { Conversation, Job, Message, PlanId, Ref, UserData } from '../../store/types'
import { patchCard, type MessageRef } from '../chat/actions'
import { FEED_ID, findConversation, isViewing, openFeed } from '../chat/engine'
import { createJob, getPlan } from './plans'

const STEP_MS = 2600

const isStreaming = (conversation: Conversation) => conversation.messages.some((message) => message.status === 'streaming')

export const patchJob = (id: string, recipe: (job: Job, data: UserData) => void) =>
  updateData((data) => {
    const job = data.jobs.find((item) => item.id === id)
    if (!job) return
    recipe(job, data)
    job.updatedAt = new Date().toISOString()
  })

export const stopJob = (id: string) =>
  patchJob(id, (job) => {
    if (job.status === 'running') job.status = 'stopped'
  })

export const restartJob = (id: string) =>
  patchJob(id, (job) => {
    job.status = 'running'
    job.step = 0
  })

// Giao việc từ màn “MIRA đang làm”: tiến độ và kết quả nằm trong luồng tin nhắn của MIRA.
export const startJob = (planId: PlanId, about?: Ref) =>
  updateData((data) => {
    const feed = openFeed(data)
    const job = { ...createJob(planId, feed.id, data), about }
    data.jobs.unshift(job)
    feed.messages.push({ id: uid(), role: 'mira', at: job.createdAt, status: 'done', text: 'Mình nhận việc này rồi. Bạn cứ làm việc khác, xong mình nhắn nhé.', card: { kind: 'job', planId, jobId: job.id } })
  })

// Người dùng đồng ý với lời đề nghị trong tin nhắn chủ động.
export const acceptOffer = (ref: MessageRef) =>
  patchCard(ref, 'job', (card, data) => {
    if (card.jobId) return
    const job = createJob(card.planId, ref.conversationId, data)
    data.jobs.unshift(job)
    card.jobId = job.id
  })

export const dismissOffer = (ref: MessageRef) =>
  patchCard(ref, 'job', (card) => {
    card.dismissed = true
  })

// Thêm một tin do MIRA chủ động gửi, kèm thông báo khi người dùng không mở sẵn cuộc trò chuyện đó.
export function postMessage(conversationId: string, message: Omit<Message, 'id' | 'role' | 'status' | 'at'>, notice: { kind: 'message' | 'job'; title: string; body: string; to: string }) {
  const id = uid()
  const viewing = isViewing(conversationId) || location.pathname === notice.to
  updateData((data) => {
    const conversation = conversationId === FEED_ID ? openFeed(data) : findConversation(data, conversationId)
    if (!conversation) return
    const at = new Date().toISOString()
    conversation.messages.push({ ...message, id, role: 'mira', status: 'done', at })
    if (message.card?.kind === 'email') conversation.ctx.emailMessageId = id
    if (viewing) return
    conversation.unread = true
    notify(data, notice)
  })
  if (!viewing && getData().settings.notifications) announce(notice.title, notice.to)
  return id
}

function finishJob(job: Job) {
  const { text, card, usedMemoryIds } = getPlan(job.planId).result(getData())
  const linked = card?.kind === 'note' && job.about ? { ...card, about: job.about } : card
  const resultId = postMessage(job.conversationId, { text, card: linked, usedMemoryIds }, { kind: 'job', title: `${job.title} đã sẵn sàng`, body: 'Bạn xem rồi quyết định nhé.', to: '/me/jobs' })
  patchJob(job.id, (target) => {
    target.status = 'ready'
    target.step = target.steps.length
    target.resultId = resultId
  })
}

function failJob(job: Job) {
  useSim.getState().set({ jobFailure: false })
  patchJob(job.id, (target, data) => {
    target.status = 'failed'
    notify(data, { kind: 'error', title: `${job.title} chưa làm xong`, body: 'Mình gặp lỗi giữa chừng. Bạn bấm Làm lại nhé.', to: '/me/jobs' })
  })
}

// Mỗi nhịp đẩy các việc đang chạy lên một bước. Bản demo chưa có máy chủ nên việc tạm ngưng khi đóng app.
export function advanceJobs() {
  const data = getData()
  for (const job of data.jobs) {
    if (job.status !== 'running' || Date.now() - Date.parse(job.updatedAt) < STEP_MS) continue
    const conversation = findConversation(data, job.conversationId)
    // Chờ MIRA nói xong câu đang dở rồi mới chèn kết quả vào cùng cuộc trò chuyện.
    if (!conversation || isStreaming(conversation)) continue
    if (job.step > 0 && useSim.getState().jobFailure) failJob(job)
    else if (job.step < job.steps.length - 1)
      patchJob(job.id, (target) => {
        target.step += 1
      })
    else finishJob(job)
  }
}
