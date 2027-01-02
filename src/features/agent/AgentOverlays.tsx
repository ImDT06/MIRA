import { Link } from 'react-router'
import { Dialog } from '../../components/ui/Dialog'
import { dueLabel } from '../../lib/utils'
import { useAgent } from '../../store/useAgent'
import { useData } from '../../store/useApp'
import { EmailConfirm } from '../chat/EmailConfirm'

function UsedMemories({ ids, onClose }: { ids: string[]; onClose: () => void }) {
  const memories = useData((data) => data.memories)
  const used = ids.map((id) => memories.find((memory) => memory.id === id && memory.status === 'active'))
  const removed = used.filter((memory) => !memory).length
  return (
    <Dialog open onClose={onClose} title="Ký ức đã dùng cho câu trả lời này">
      <ul className="flex flex-col gap-2">
        {used.map(
          (memory) =>
            memory && (
              <li key={memory.id} className="rounded-ctl bg-bg-default px-3 py-2">
                <p className="t-title">{memory.content}</p>
                <p className="t-caption mt-0.5 text-text-secondary">
                  {memory.source} · {dueLabel(memory.createdAt)}
                </p>
              </li>
            ),
        )}
      </ul>
      {removed > 0 && <p className="t-small mt-2 text-text-secondary">{removed} ký ức đã bị xóa sau câu trả lời này.</p>}
      <Link to="/memory" onClick={onClose} className="t-small mt-2 inline-flex min-h-11 items-center font-medium text-accent hover:underline">
        Mở Trí nhớ
      </Link>
    </Dialog>
  )
}

// Các sheet mở được từ bất kỳ đâu có câu trả lời của MIRA: khung trò chuyện hay ngay trên ô nhắn.
export function AgentOverlays() {
  const memoriesShown = useAgent((state) => state.memoriesShown)
  const request = useAgent((state) => state.emailRequest)
  const set = useAgent((state) => state.set)
  const card = useData((data) => request && data.conversations.find((item) => item.id === request.conversationId)?.messages.find((item) => item.id === request.messageId)?.card)
  return (
    <>
      {memoriesShown && <UsedMemories ids={memoriesShown} onClose={() => set({ memoriesShown: null })} />}
      {request && card?.kind === 'email' && <EmailConfirm card={card} target={request} onClose={() => set({ emailRequest: null })} />}
    </>
  )
}
