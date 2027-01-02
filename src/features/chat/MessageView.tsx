import { Bookmark, Check, CircleAlert, Copy, LoaderCircle, Pencil, RefreshCw, ThumbsDown, ThumbsUp } from 'lucide-react'
import { memo, useRef, useState, type ReactNode } from 'react'
import { LogoMark } from '../../components/Logo'
import { Button } from '../../components/ui/Button'
import { RowMenu, type RowMenuItem } from '../../components/ui/RowMenu'
import { cn, dateTimeLabel } from '../../lib/utils'
import { useAgent } from '../../store/useAgent'
import { useApp } from '../../store/useApp'
import { useStream } from '../../store/useStream'
import { toast } from '../../store/useToast'
import type { Card, JobCard, ReminderCard, Message } from '../../store/types'
import { AttachmentChips } from './AttachmentChips'
import { CardView } from './Cards'
import { findConversation, regenerate } from './engine'
import { plainText, RichText } from './RichText'

export const isSettled = (card?: Card) => card && (card.kind === 'job' || card.kind === 'reminder' || isDecided(card))

const isDecided = (card: Exclude<Card, JobCard | ReminderCard>) => card.state !== 'draft' && card.state !== 'proposed' && card.state !== 'editing' && card.state !== 'cancelled' && card.state !== 'failed'

interface MessageViewProps {
  message: Message
  conversationId: string
  busy: boolean
  // Chỉ câu trả lời mới nhất và tin nhắn ngay trước nó mới tạo lại hoặc sửa được.
  regenerable: boolean
  editable: boolean
  nextMessageId?: string
  // Hiện trong khung nhỏ trên ô nhắn: bỏ logo và khung bong bóng.
  bare?: boolean
}

const copy = (text: string) => {
  void navigator.clipboard?.writeText(text)
  toast('Đã sao chép tin nhắn')
}

// Nhấn giữ (hoặc chuột phải) tin nhắn để mở menu; bàn phím và chuột có thêm nút “…”.
function WithMenu({ items, align, children }: { items: RowMenuItem[]; align: 'start' | 'end'; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const cancel = () => clearTimeout(timer.current)
  return (
    <div className={cn('group flex max-w-full items-center gap-1', align === 'end' && 'flex-row-reverse')}>
      <div
        className="min-w-0 [@media(hover:none)]:select-none"
        onPointerDown={(event) => {
          if (event.pointerType === 'touch') timer.current = setTimeout(() => setOpen(true), 450)
        }}
        onPointerUp={cancel}
        onPointerMove={cancel}
        onPointerCancel={cancel}
        onContextMenu={(event) => {
          event.preventDefault()
          setOpen(true)
        }}
      >
        {children}
      </div>
      <RowMenu
        label="Thao tác với tin nhắn"
        open={open}
        onOpenChange={setOpen}
        align={align}
        items={items}
        triggerClassName={cn('opacity-0 focus-visible:opacity-100 group-hover:opacity-100 data-[state=open]:opacity-100 [@media(hover:none)]:pointer-events-none [@media(hover:none)]:-mx-11')}
      />
    </div>
  )
}

function UserMessage({ message, conversationId, editable, nextMessageId }: Pick<MessageViewProps, 'message' | 'conversationId' | 'editable' | 'nextMessageId'>) {
  const [draft, setDraft] = useState<string | null>(null)

  if (draft !== null) {
    return (
      <div className="ml-auto w-full max-w-[80%]">
        <label htmlFor={`edit-${message.id}`} className="sr-only">
          Sửa tin nhắn
        </label>
        <textarea
          id={`edit-${message.id}`}
          autoFocus
          rows={3}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          className="t-body block w-full resize-y rounded-card border-2 border-accent bg-bg-surface px-4 py-2.5"
        />
        <div className="mt-2 flex justify-end gap-2">
          <Button variant="secondary" small onClick={() => setDraft(null)}>
            Hủy
          </Button>
          <Button
            small
            disabled={!draft.trim()}
            onClick={() => {
              setDraft(null)
              if (nextMessageId) regenerate(conversationId, nextMessageId, draft.trim())
            }}
          >
            Gửi lại
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="message-in flex flex-col items-end gap-2">
      {message.attachments && <AttachmentChips items={message.attachments} />}
      {message.text && (
        <div className="flex w-full max-w-[80%] justify-end">
          <WithMenu
            align="end"
            items={[
              { label: 'Sao chép', icon: Copy, onSelect: () => copy(message.text) },
              ...(editable ? [{ label: 'Sửa rồi gửi lại', icon: Pencil, onSelect: () => setDraft(message.text) }] : []),
            ]}
          >
            <p className="t-body whitespace-pre-line break-words rounded-[20px] bg-primary px-4 py-2.5 text-on-primary">{message.text}</p>
          </WithMenu>
        </div>
      )}
    </div>
  )
}

// Câu trả lời nhanh dưới tin mới nhất. Thẻ đã có nút riêng nên không lặp lại ở đây.
export function QuickReplies({ message, onPick, className }: { message?: Message; onPick: (text: string) => void; className?: string }) {
  if (!message?.replies?.length || message.status === 'streaming') return null
  return (
    <ul aria-label="Trả lời nhanh" className={cn('flex flex-wrap gap-2', className)}>
      {message.replies.map((reply) => (
        <li key={reply} className="max-w-full">
          <button type="button" onClick={() => onPick(reply)} className="t-small press inline-flex min-h-11 max-w-full items-center rounded-full border border-border-default bg-bg-surface px-4 text-left font-medium hover:bg-accent-soft">
            <span className="truncate">{reply}</span>
          </button>
        </li>
      ))}
    </ul>
  )
}

// memo: khi câu trả lời hiện từng chữ, chỉ tin đang chạy được vẽ lại.
export const MessageView = memo(function MessageView({ message, conversationId, busy, regenerable, editable, nextMessageId, bare }: MessageViewProps) {
  const update = useApp((state) => state.update)
  const streaming = message.status === 'streaming'
  const text = useStream((state) => (streaming && state.messageId === message.id ? state.text : '')) || message.text

  if (message.role === 'user') return <UserMessage message={message} conversationId={conversationId} editable={editable} nextMessageId={nextMessageId} />

  const target = { conversationId, messageId: message.id }
  const memoryCount = message.usedMemoryIds?.length ?? 0

  const setFeedback = (value: 'up' | 'down') =>
    update((data) => {
      const item = findConversation(data, conversationId)?.messages.find((candidate) => candidate.id === message.id)
      if (item) item.feedback = item.feedback === value ? undefined : value
    })

  const menu: RowMenuItem[] = [
    { label: 'Sao chép', icon: Copy, onSelect: () => copy(plainText(message.text)) },
    { label: message.feedback === 'up' ? 'Bỏ đánh giá hữu ích' : 'Hữu ích', icon: ThumbsUp, onSelect: () => setFeedback('up') },
    { label: message.feedback === 'down' ? 'Bỏ đánh giá chưa ổn' : 'Chưa ổn', icon: ThumbsDown, onSelect: () => setFeedback('down') },
    ...(regenerable ? [{ label: 'Tạo lại', icon: RefreshCw, onSelect: () => regenerate(conversationId, message.id) }] : []),
  ]

  return (
    <div className="message-in flex items-start gap-2">
      {!bare && (
        <span role="img" aria-label="MIRA" className="mt-1 shrink-0">
          <LogoMark size={28} />
        </span>
      )}
      <div className="flex min-w-0 flex-1 flex-col items-start gap-2">
        {message.tool && (streaming || message.tool.finished) && (
          <Chip tone={message.tool.finished ? 'success' : 'accent'}>
            {message.tool.finished ? <Check size={14} aria-hidden="true" /> : <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />}
            {message.tool.finished ? message.tool.done : message.tool.running}
          </Chip>
        )}

        {(text || (streaming && !message.tool)) && (
          <div className={bare ? 'max-w-full' : 'max-w-[88%]'}>
            <WithMenu align="start" items={menu}>
              <div className={cn(!bare && 'rounded-[20px] border border-border-default bg-bg-surface px-4 py-2.5')}>
                {text ? (
                  <RichText text={text} live={streaming} />
                ) : (
                  <span className="inline-flex h-5 items-center gap-1" role="status" aria-label="MIRA đang trả lời">
                    {[0, 200, 400].map((delay) => (
                      <span key={delay} className="typing-dot size-2 rounded-full bg-text-secondary" style={{ animationDelay: `${delay}ms` }} />
                    ))}
                  </span>
                )}
              </div>
            </WithMenu>
          </div>
        )}

        {message.at && (
          <p className="t-caption text-text-secondary">
            {dateTimeLabel(message.at)}
            {message.reason && ` · Mình nhắn vì: ${message.reason.charAt(0).toLowerCase()}${message.reason.slice(1)}`}
          </p>
        )}
        {message.status === 'stopped' && <p className="t-caption text-text-secondary">Đã dừng</p>}
        {message.status === 'error' && (
          <div className="flex flex-wrap items-center gap-2" role="alert">
            <p className="t-small flex items-center gap-1.5 text-danger">
              <CircleAlert size={18} className="shrink-0" aria-hidden="true" />
              Mất kết nối nên mình chưa trả lời xong.
            </p>
            <Button variant="secondary" small disabled={busy} onClick={() => regenerate(conversationId, message.id)}>
              <RefreshCw size={18} />
              Thử lại
            </Button>
          </div>
        )}

        {message.card && (
          <div className="w-full max-w-[480px]">
            <CardView card={message.card} target={target} onRequest={() => useAgent.getState().set({ emailRequest: target })} />
          </div>
        )}

        {memoryCount > 0 && (
          <button
            type="button"
            onClick={() => useAgent.getState().set({ memoriesShown: message.usedMemoryIds ?? [] })}
            className="t-caption relative inline-flex min-h-8 items-center gap-1.5 rounded-full bg-accent-soft px-3 font-medium text-accent-strong before:absolute before:-inset-y-1.5 before:inset-x-0 hover:underline"
          >
            <Bookmark size={14} aria-hidden="true" />
            Dùng {memoryCount} ký ức
          </button>
        )}
      </div>
    </div>
  )
})

const Chip = ({ tone, children }: { tone: 'success' | 'accent'; children: ReactNode }) => (
  <span role="status" className={cn('t-caption inline-flex min-h-7 items-center gap-1.5 rounded-full px-3 font-medium', tone === 'success' ? 'bg-success-soft text-success' : 'bg-accent-soft text-accent-strong')}>
    {children}
  </span>
)
