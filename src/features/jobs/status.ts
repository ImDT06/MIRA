import type { Card, Job, Message, UserData, WorkflowId, WorkflowRun } from '../../store/types'

export type JobState = 'running' | 'failed' | 'stopped' | 'waiting' | 'done' | 'rejected'

// Ký ức được duyệt ở màn Trí nhớ nên không gom vào đây.
export const isWaitingCard = (card?: Card) =>
  card !== undefined && card.kind !== 'memory' && card.kind !== 'job' && card.kind !== 'reminder' && (card.state === 'draft' || card.state === 'cancelled' || card.state === 'failed')

// Trạng thái sau khi làm xong lấy từ chính thẻ kết quả, nên duyệt hay hoàn tác ở đâu cũng khớp.
// Trả về null khi cuộc trò chuyện chứa việc này đã bị xóa.
export function jobState(job: Job, data: Pick<UserData, 'conversations'>): JobState | null {
  const conversation = data.conversations.find((item) => item.id === job.conversationId)
  if (!conversation) return null
  if (job.status !== 'ready') return job.status
  const card = conversation.messages.find((message) => message.id === job.resultId)?.card
  if (isWaitingCard(card)) return 'waiting'
  return card && 'state' in card && (card.state === 'done' || card.state === 'sent') ? 'done' : 'rejected'
}

export type WaitingItem =
  | { kind: 'card'; id: string; conversationId: string; from: string; message: Message }
  | { kind: 'proposal'; id: string; workflowId: WorkflowId; from: string; run: WorkflowRun }

// Mọi thứ đang chờ người dùng quyết định, gom từ Trò chuyện và Tự động hóa.
export const waitingItems = ({ conversations, workflows }: Pick<UserData, 'conversations' | 'workflows'>): WaitingItem[] => [
  ...conversations
    .filter((conversation) => !conversation.temporary)
    .flatMap((conversation) =>
      conversation.messages
        .filter((message) => isWaitingCard(message.card))
        .map((message): WaitingItem => ({ kind: 'card', id: message.id, conversationId: conversation.id, from: conversation.title, message })),
    )
    .reverse(),
  ...workflows.flatMap((workflow) =>
    workflow.runs
      .filter((run) => run.proposal?.state === 'pending')
      .map((run): WaitingItem => ({ kind: 'proposal', id: run.id, workflowId: workflow.id, from: workflow.title, run })),
  ),
]
