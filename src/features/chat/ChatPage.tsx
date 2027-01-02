import { ArrowDown, BatteryLow, CalendarPlus, ChevronLeft, HeartHandshake, ListTodo, type LucideIcon, Mail, MessageCircleDashed, Upload } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { LogoMark } from '../../components/Logo'
import { IconButton } from '../../components/ui/Button'
import { Dialog } from '../../components/ui/Dialog'
import { cn, dueLabel } from '../../lib/utils'
import { getData, updateData, useAccount, useData } from '../../store/useApp'
import { useToast } from '../../store/useToast'
import { useWide } from '../../lib/hooks'
import { ChatList } from './ChatList'
import { Composer, type ComposerHandle } from './Composer'
import { EmailConfirm } from './EmailConfirm'
import { findConversation, selectConversation, sendMessage, setTemporaryChat } from './engine'
import { isSettled, MessageView } from './MessageView'
import { SUGGESTIONS } from './script'

const SUGGESTION_ICONS: Record<string, LucideIcon> = {
  'Chia sẻ áp lực': HeartHandshake,
  'Xếp lịch ôn IELTS': CalendarPlus,
  'Soạn email': Mail,
  'Hôm nay mình kiệt sức': BatteryLow,
  'Giao MIRA làm dàn ý': ListTodo,
}

function NewChat({ temporary }: { temporary: boolean }) {
  const account = useAccount()
  return (
    <div className="flex min-h-full flex-col items-center justify-center px-4 py-6 text-center">
      <LogoMark size={56} />
      <h2 className="t-display mt-4">Chào {account?.name}</h2>
      <p className="t-body mt-1 text-text-secondary">{temporary ? 'Mình sẽ không ghi nhớ gì trong cuộc trò chuyện này.' : 'Bạn muốn kể chuyện hay nhờ mình việc gì?'}</p>
      <ul className="mt-6 flex max-w-[440px] flex-wrap justify-center gap-2">
        {SUGGESTIONS.map(({ label, prompt }) => {
          const Icon = SUGGESTION_ICONS[label]
          return (
            <li key={label}>
              <button type="button" title={prompt} onClick={() => sendMessage(prompt)} className="t-small press inline-flex min-h-11 items-center gap-2 rounded-full border border-border-default bg-bg-surface px-4 font-medium hover:bg-accent-soft">
                <Icon size={18} className="shrink-0 text-accent" aria-hidden="true" />
                {label}
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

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
      <Link to="/memory" className="t-small mt-2 inline-flex min-h-11 items-center font-semibold text-accent hover:underline">
        Mở Trí nhớ
      </Link>
    </Dialog>
  )
}

// S08
function Thread({ visible }: { visible: boolean }) {
  const conversations = useData((data) => data.conversations)
  const activeId = useData((data) => data.activeConversationId)
  const [requesting, setRequesting] = useState<string | null>(null)
  const [shownMemories, setShownMemories] = useState<string[] | null>(null)
  const [dragging, setDragging] = useState(false)
  const toastVisible = useToast((state) => state.toasts.length > 0)
  const [awayFromBottom, setAwayFromBottom] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)
  const followRef = useRef(true)
  const composerRef = useRef<ComposerHandle>(null)

  const conversation = useMemo(() => conversations.find((c) => c.id === activeId), [conversations, activeId])
  const messages = conversation?.messages ?? []
  const lastMessage = messages[messages.length - 1]
  const busy = lastMessage?.status === 'streaming'
  const temporary = conversation?.temporary ?? false

  const unread = conversation?.unread ?? false
  useEffect(() => {
    if (!visible || !unread || !activeId) return
    updateData((data) => {
      const current = findConversation(data, activeId)
      if (current) current.unread = false
      for (const item of data.notifications) if (item.kind === 'message' && item.to.endsWith(`?c=${activeId}`)) item.read = true
    })
  }, [visible, unread, activeId])

  const jumpToLatest = () => {
    const element = scrollRef.current
    if (!element) return
    element.scrollTop = element.scrollHeight
    followRef.current = true
    setAwayFromBottom(false)
  }

  // Người dùng đang kéo lên đọc tin cũ thì không tự cuộn xuống; đổi hội thoại hoặc gửi tin mới thì về cuối.
  useEffect(jumpToLatest, [activeId, messages.length])
  // Theo dõi cả chiều cao vùng tin: bàn phím mở hay thẻ đổi trạng thái thì tin mới nhất vẫn không bị che.
  useEffect(() => {
    const element = scrollRef.current
    if (!element) return
    const observer = new ResizeObserver(() => {
      if (followRef.current) element.scrollTop = element.scrollHeight
    })
    observer.observe(element)
    if (element.firstElementChild) observer.observe(element.firstElementChild)
    return () => observer.disconnect()
  }, [activeId, messages.length === 0])

  const onScroll = () => {
    const element = scrollRef.current
    if (!element) return
    const nearBottom = element.scrollHeight - element.scrollTop - element.clientHeight < 80
    followRef.current = nearBottom
    setAwayFromBottom(!nearBottom)
  }

  const onDragEnter = (event: DragEvent) => {
    if (event.dataTransfer.types.includes('Files')) setDragging(true)
  }

  const requested = messages.find((message) => message.id === requesting)
  const previous = messages[messages.length - 2]
  const regenerable = !busy && lastMessage?.role === 'mira' && previous?.role === 'user' && !isSettled(lastMessage.card)

  return (
    <div className="relative flex h-full flex-col" onDragEnter={onDragEnter}>
      <header className="shrink-0 border-b border-border-default pt-[var(--safe-top)]">
        <div className="flex h-14 items-center gap-2 pl-1 pr-4 lg:pl-4">
          <Link to="/chat" aria-label="Danh sách trò chuyện" className="inline-flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-bg-muted lg:hidden">
            <ChevronLeft size={24} aria-hidden="true" />
          </Link>
          <LogoMark size={36} />
          <div className="min-w-0 flex-1">
            <h1 className="t-title">MIRA</h1>
            <p className="t-caption truncate text-text-secondary">{temporary ? 'Không lưu, không dùng ký ức' : 'Người bạn đồng hành'}</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={temporary}
            aria-label="Trò chuyện tạm thời"
            title="Trò chuyện tạm thời: không dùng ký ức, không đề xuất lưu, không lưu lịch sử"
            onClick={() => setTemporaryChat(!temporary)}
            className={cn('press inline-flex size-11 shrink-0 items-center justify-center rounded-full transition-colors', temporary ? 'bg-primary text-on-primary' : 'text-text-primary hover:bg-bg-muted')}
          >
            <MessageCircleDashed size={22} aria-hidden="true" />
          </button>
        </div>
      </header>

      <div className="relative min-h-0 flex-1">
        <div ref={scrollRef} onScroll={onScroll} className="h-full overflow-y-auto">
          {messages.length === 0 ? (
            <NewChat temporary={temporary} />
          ) : (
            <div className={cn('mx-auto flex max-w-[720px] flex-col gap-4 px-4 pt-4', toastVisible ? 'pb-20' : 'pb-4')}>
              {messages.map((message, index) => (
                <MessageView
                  key={message.id}
                  message={message}
                  conversationId={conversation!.id}
                  busy={busy}
                  regenerable={regenerable && message === lastMessage}
                  editable={regenerable && message === previous}
                  nextMessageId={messages[index + 1]?.id}
                  onRequest={setRequesting}
                  onShowMemories={setShownMemories}
                />
              ))}
            </div>
          )}
        </div>
        {awayFromBottom && (
          <IconButton label="Xuống tin mới nhất" tone="outline" className="absolute bottom-2 left-1/2 -translate-x-1/2 shadow-float" onClick={jumpToLatest}>
            <ArrowDown size={20} />
          </IconButton>
        )}
      </div>

      <div className="shrink-0 px-4 pb-3 pt-2 max-md:pb-[max(12px,var(--safe-bottom))]">
        <div className="mx-auto max-w-[720px]">
          <p className="t-caption mb-2 text-center text-text-secondary">MIRA có thể nhầm. Hãy kiểm tra trước khi xác nhận.</p>
          <Composer key={activeId ?? 'new'} ref={composerRef} busy={busy} autoFocus={matchMedia('(min-width: 1024px) and (hover: hover)').matches} />
        </div>
      </div>

      {dragging && (
        <div
          className="absolute inset-2 z-20 flex flex-col items-center justify-center gap-2 rounded-card border-2 border-dashed border-accent bg-accent-soft"
          onDragOver={(event) => event.preventDefault()}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault()
            setDragging(false)
            composerRef.current?.addFiles([...event.dataTransfer.files])
          }}
        >
          <Upload size={24} aria-hidden="true" />
          <p className="t-title">Thả ảnh hoặc tệp vào đây</p>
          <p className="t-small">Tối đa 5 tệp, mỗi tệp không quá 10 MB</p>
        </div>
      )}

      {shownMemories && <UsedMemories ids={shownMemories} onClose={() => setShownMemories(null)} />}
      {requested?.card?.kind === 'email' && conversation && (
        <EmailConfirm card={requested.card} target={{ conversationId: conversation.id, messageId: requested.id }} onClose={() => setRequesting(null)} />
      )}
    </div>
  )
}

// Điện thoại hiện từng màn; màn rộng hiện hai cột danh sách và hội thoại (D2.1.1 mục 4).
export function ChatPage() {
  const isThread = useLocation().pathname === '/chat/thread'
  const wide = useWide()
  const [params, setParams] = useSearchParams()
  // Liên kết từ thông báo mở thẳng một cuộc trò chuyện.
  const linked = params.get('c')
  useEffect(() => {
    if (!linked) return
    const { conversations, activeConversationId } = getData()
    if (linked !== activeConversationId && conversations.some((c) => c.id === linked)) selectConversation(linked)
    setParams({}, { replace: true })
  }, [linked, setParams])
  return (
    <div className="flex h-full">
      <div className={cn('h-full w-full lg:w-[340px] lg:shrink-0 lg:border-r lg:border-border-default', isThread && 'max-lg:hidden')}>
        <ChatList />
      </div>
      <div className={cn('h-full min-w-0 flex-1', !isThread && 'max-lg:hidden')}>
        <Thread visible={isThread || wide} />
      </div>
    </div>
  )
}
