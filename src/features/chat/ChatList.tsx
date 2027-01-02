import { MessageCircle, Pencil, Plus, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '../../components/ui/Button'
import { EmptyState, SearchField } from '../../components/ui/Controls'
import { ConfirmDelete, Dialog } from '../../components/ui/Dialog'
import { Field } from '../../components/ui/Field'
import { RowMenu } from '../../components/ui/RowMenu'
import { Fab, Screen } from '../../layout/Screen'
import { addDays, cn, dueLabel } from '../../lib/utils'
import { useData } from '../../store/useApp'
import type { Conversation } from '../../store/types'
import { deleteConversation, FEED_ID, isKept, renameConversation, selectConversation } from './engine'
import { plainText } from './RichText'

function RenameDialog({ conversation, onClose }: { conversation: Conversation; onClose: () => void }) {
  const [title, setTitle] = useState(conversation.title)
  const save = () => {
    if (!title.trim()) return
    renameConversation(conversation.id, title.trim())
    onClose()
  }
  return (
    <Dialog
      open
      onClose={onClose}
      title="Đổi tên cuộc trò chuyện"
      footer={
        <Button disabled={!title.trim()} onClick={save}>
          Lưu
        </Button>
      }
    >
      <Field
        label="Tên mới"
        autoFocus
        value={title}
        hint={title.trim() ? undefined : 'Nhập tên để lưu nhé.'}
        onChange={(event) => setTitle(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') save()
        }}
      />
    </Dialog>
  )
}

// S07
export function ChatList() {
  const navigate = useNavigate()
  const conversations = useData((data) => data.conversations)
  const activeId = useData((data) => data.activeConversationId)
  const [query, setQuery] = useState('')
  const [renaming, setRenaming] = useState<Conversation | null>(null)
  const [deleting, setDeleting] = useState<Conversation | null>(null)

  const saved = useMemo(
    () =>
      conversations
        .filter((c) => isKept(c) && c.messages.length > 0)
        .reverse()
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [conversations],
  )
  const groups = useMemo(() => {
    const term = query.trim().toLowerCase()
    const found = saved.filter((c) => !term || c.title.toLowerCase().includes(term))
    const matched = found.filter((c) => c.id !== FEED_ID)
    const today = addDays(0)
    const weekAgo = addDays(-7)
    return [
      { label: 'Từ MIRA', items: found.filter((c) => c.id === FEED_ID) },
      { label: 'Hôm nay', items: matched.filter((c) => c.updatedAt === today) },
      { label: '7 ngày qua', items: matched.filter((c) => c.updatedAt !== today && c.updatedAt >= weekAgo) },
      { label: 'Cũ hơn', items: matched.filter((c) => c.updatedAt < weekAgo) },
    ].filter((group) => group.items.length > 0)
  }, [saved, query])

  const open = (id: string | null) => {
    selectConversation(id)
    navigate('/chat/thread')
  }

  return (
    <Screen
      title="Trò chuyện"
      // Nút “+” nổi ở góc dưới phải, cùng vị trí với Không gian: dễ với ngón cái và nhất quán giữa các màn.
      fab={
        <Fab label="Trò chuyện mới" onClick={() => open(null)}>
          <Plus size={26} />
        </Fab>
      }
      top={saved.length > 0 && <SearchField label="Tìm cuộc trò chuyện" value={query} onChange={setQuery} />}
    >
      {saved.length === 0 ? (
        <EmptyState icon={<MessageCircle />} text="Hôm nay bạn muốn kể gì với mình?" action={<Button onClick={() => open(null)}>Bắt đầu trò chuyện</Button>} />
      ) : groups.length === 0 ? (
        <EmptyState
          icon={<MessageCircle />}
          text={`Không tìm thấy cuộc trò chuyện nào khớp với “${query}”.`}
          action={
            <Button variant="secondary" onClick={() => setQuery('')}>
              Xóa từ khóa
            </Button>
          }
        />
      ) : (
        groups.map(({ label, items }) => (
          <section key={label} aria-label={label}>
            <h2 className="t-caption mb-1 text-text-secondary">{label}</h2>
            <ul className="flex flex-col gap-1">
              {items.map((conversation) => {
                const active = conversation.id === activeId
                const last = conversation.messages[conversation.messages.length - 1]
                return (
                  <li key={conversation.id} className={cn('-mx-2 flex items-center rounded-ctl hover:bg-bg-muted/60', active && 'lg:bg-accent-soft lg:hover:bg-accent-soft')}>
                    <button type="button" aria-current={active || undefined} onClick={() => open(conversation.id)} className="min-w-0 flex-1 rounded-ctl py-2.5 pl-2 text-left">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="t-title flex min-w-0 items-center gap-2">
                          <span className="truncate">{conversation.title}</span>
                          {conversation.unread && <span role="img" aria-label="Có tin mới" className="size-2.5 shrink-0 rounded-full bg-accent-icon" />}
                        </span>
                        <span className="t-caption shrink-0 text-text-secondary">{dueLabel(conversation.updatedAt)}</span>
                      </span>
                      <span className="t-small mt-0.5 block truncate text-text-secondary">{plainText(last.text).replace(/^- /gm, '').replace(/\s+/g, ' ')}</span>
                    </button>
                    <RowMenu
                      label={`Thao tác cho: ${conversation.title}`}
                      items={[
                        { label: 'Đổi tên', icon: Pencil, onSelect: () => setRenaming(conversation) },
                        { label: 'Xóa', icon: Trash2, danger: true, onSelect: () => setDeleting(conversation) },
                      ]}
                    />
                  </li>
                )
              })}
            </ul>
          </section>
        ))
      )}
      {renaming && <RenameDialog conversation={renaming} onClose={() => setRenaming(null)} />}
      {deleting && (
        <ConfirmDelete
          title="Xóa cuộc trò chuyện?"
          confirmLabel="Xóa cuộc trò chuyện"
          onCancel={() => setDeleting(null)}
          onConfirm={() => {
            deleteConversation(deleting.id)
            setDeleting(null)
          }}
        >
          “{deleting.title}” sẽ bị xóa khỏi lịch sử. Ký ức và việc đã tạo từ cuộc này vẫn được giữ.
        </ConfirmDelete>
      )}
    </Screen>
  )
}
