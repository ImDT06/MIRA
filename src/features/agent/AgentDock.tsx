import { Maximize2, X } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { IconButton } from '../../components/ui/Button'
import { useWide } from '../../lib/hooks'
import { GLIDE, reducedMotion, usePresence } from '../../lib/motion'
import { cn } from '../../lib/utils'
import { useAgent } from '../../store/useAgent'
import { useData } from '../../store/useApp'
import type { Attachment } from '../../store/types'
import { Composer } from '../chat/Composer'
import { askHere, FEED_ID, findConversation, startChat, todayMessages } from '../chat/engine'
import { MessageView, QuickReplies } from '../chat/MessageView'
import { hasNavBar } from '../../layout/nav'
import { NavBar } from '../../layout/NavRail'
import { isReminderCommand } from '../reminders/reminders'
import { withContext } from './here'
import { useIdeas } from './ideas'

// Mỗi màn gợi một câu đúng với nội dung đang xem, để người dùng biết có thể nói gì ở đây.
const PLACEHOLDERS: Array<[RegExp, string]> = [
  [/^\/space\/tasks\/./, 'Thử “lên kế hoạch”'],
  [/^\/space\/goals\/./, 'Thử “lên kế hoạch”'],
  [/^\/space\/calendar\/./, 'Thử “chuẩn bị giúp mình”'],
  [/^\/space\/notes\/./, 'Thử “tách thành việc”'],
  [/^\/space\/tasks/, 'Thử “xong báo cáo”'],
  [/^\/space\/calendar/, 'Thử “họp thứ Sáu 9h”'],
  [/^\/space\/notes/, 'Thử “ghi chú: …”'],
  [/^\/space\/goals/, 'Thử “đọc sách 50%”'],
  [/^\/memory/, 'Thử “nhớ giúp mình là…”'],
  [/^\/me\/automation/, 'Thử “bật tổng kết”'],
  [/^\/me\/activity/, 'Thử “hoàn tác”'],
  [/^\/me\/settings/, 'Thử “giao diện tối”'],
  [/^\/me\/jobs/, 'Giao thêm việc cho MIRA…'],
]

// Trò chuyện có ô nhắn riêng; màn sửa tự động hóa đã có nút Lưu ở đáy.
export const useHasDock = () => {
  const { pathname } = useLocation()
  const wide = useWide()
  return !(pathname === '/chat/thread' || (pathname === '/chat' && wide) || /^\/me\/automation\/./.test(pathname))
}

// Câu trả lời hiện ngay trên ô nhắn, màn phía sau vẫn ở đó và cập nhật theo.
function Reply({ leaving, onClose }: { leaving: boolean; onClose: () => void }) {
  const navigate = useNavigate()
  const conversation = useData((data) => findConversation(data, FEED_ID))
  const messages = conversation?.messages ?? []
  const message = messages[messages.length - 1]
  const asked = messages[messages.length - 2]
  const scrollRef = useRef<HTMLDivElement>(null)
  // Kế hoạch dài thì đọc từ đầu; thẻ ngắn thì đưa nút vào tầm nhìn.
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: message?.card && message.card.kind !== 'plan' ? scrollRef.current.scrollHeight : 0 })
  }, [message?.card])
  if (!conversation || message?.role !== 'mira') return null
  const busy = message.status === 'streaming'
  return (
    <section aria-label="Câu trả lời của MIRA" inert={leaving} className={cn('mb-2 overflow-hidden rounded-card border border-border-default bg-bg-surface shadow-float', leaving ? 'bubble-out' : 'bubble-in')}>
      <div className="flex items-center gap-1 pl-4 pr-1">
        <p className="t-small min-w-0 flex-1 truncate text-text-secondary">{asked?.role === 'user' ? asked.text || 'Tệp đính kèm' : 'MIRA'}</p>
        <IconButton label="Mở cả cuộc trò chuyện" onClick={() => navigate('/')}>
          <Maximize2 size={18} />
        </IconButton>
        <IconButton label="Đóng câu trả lời" onClick={onClose}>
          <X size={20} />
        </IconButton>
      </div>
      <div ref={scrollRef} className="max-h-[56dvh] overflow-y-auto px-4 pb-4">
        <MessageView
          bare
          message={message}
          conversationId={conversation.id}
          busy={busy}
          regenerable={false}
          editable={false}
        />
        {!busy && <QuickReplies message={message} onPick={askHere} className="mt-3" />}
      </div>
    </section>
  )
}

export function AgentDock() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const ref = useRef<HTMLDivElement>(null)
  const replyOpen = useAgent((state) => state.replyOpen)
  const hidden = useAgent((state) => state.keyboard === 'other')
  const typing = useAgent((state) => state.keyboard !== 'none')
  const rowRef = useRef<HTMLDivElement>(null)
  const reply = usePresence(replyOpen, 180)
  const busy = useData((data) => findConversation(data, FEED_ID)?.messages.at(-1)?.status === 'streaming')
  const ideas = useIdeas()
  const home = pathname === '/'
  const list = pathname === '/chat'
  const fresh = useData((data) => todayMessages(findConversation(data, FEED_ID)).length === 0)
  const close = () => useAgent.getState().set({ replyOpen: false })

  // Báo chiều cao thật cho khung màn và snackbar, vì ô nhắn cao lên khi gõ nhiều dòng hay đính kèm tệp.
  useLayoutEffect(() => {
    const element = ref.current
    const root = document.documentElement.style
    if (!element || hidden) return
    const observer = new ResizeObserver(() => root.setProperty('--dock', `${element.offsetHeight}px`))
    observer.observe(element)
    return () => {
      observer.disconnect()
      root.removeProperty('--dock')
    }
  }, [hidden])

  // Thanh đáy hiện hay ẩn làm ô nhắn đổi chỗ. Cho cả khối trượt từ chỗ cũ sang chỗ mới thay vì nhảy cóc.
  const below = useRef<number | null>(null)
  const withNav = hasNavBar(pathname) && !typing
  useLayoutEffect(() => {
    const dock = ref.current
    const row = rowRef.current
    if (!dock || !row) return
    const next = dock.offsetHeight - row.offsetTop - row.offsetHeight
    const shift = below.current === null ? 0 : next - below.current
    below.current = next
    if (!shift || reducedMotion()) return
    const from = new DOMMatrixReadOnly(getComputedStyle(dock).transform).m42 + shift
    dock.animate([{ transform: `translateY(${from}px)` }, { transform: 'none' }], { duration: 320, easing: GLIDE })
  }, [withNav])

  useEffect(close, [pathname])

  const send = (text: string, attachments?: Attachment[]) => {
    if (list) {
      startChat(text, attachments)
      navigate('/chat/thread')
      return
    }
    // Đang xem câu trả lời trước thì “xong”, “dời sang mai” là nói tiếp với nó, không phải với mục trên màn.
    askHere(replyOpen || isReminderCommand(text) ? text : withContext(text, pathname), attachments)
    if (!home) useAgent.getState().set({ replyOpen: true })
  }

  return (
    <div
      ref={ref}
      data-dock
      inert={hidden}
      onKeyDown={(event) => event.key === 'Escape' && close()}
      className={cn(
        'pointer-events-none absolute inset-x-0 bottom-0 z-30 bg-linear-to-t from-bg-default from-75% to-transparent pb-[max(12px,var(--safe-bottom))] pt-6 transition-[translate,opacity] duration-300 ease-glide after:absolute after:inset-x-0 after:top-full after:h-24 after:bg-bg-default',
        // Màn rộng: chừa khung việc bên phải của Trang chủ.
        home && 'lg:right-[340px]',
        hidden && 'translate-y-full opacity-0',
      )}
    >
      <div className="pointer-events-auto mx-auto max-w-[720px] px-4">
        {reply.mounted && !home && !list && <Reply leaving={reply.leaving} onClose={close} />}
        {home && fresh && ideas.length > 0 && (
          <ul aria-label="Gợi ý câu nhắn" className="no-scrollbar -mx-4 mb-2 flex gap-2 overflow-x-auto px-4 py-0.5">
            {ideas.map((idea) => (
              <li key={idea} className="shrink-0">
                <button type="button" onClick={() => send(idea)} className="t-small press inline-flex min-h-11 items-center whitespace-nowrap rounded-full border border-border-default bg-bg-surface px-4 font-medium hover:bg-accent-soft">
                  {idea}
                </button>
              </li>
            ))}
          </ul>
        )}
        <div ref={rowRef}>
          <Composer busy={busy && !list} onSend={send} placeholder={PLACEHOLDERS.find(([pattern]) => pattern.test(pathname))?.[1]} />
        </div>
        <NavBar />
      </div>
    </div>
  )
}
