import { Bookmark, CircleAlert, Pencil, Plus, Trash2, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Button, IconButton } from '../../components/ui/Button'
import { GroupHeading, MetaLine } from '../../components/SourceTag'
import { Card, EmptyState, SearchField } from '../../components/ui/Controls'
import { ConfirmDelete, Dialog } from '../../components/ui/Dialog'
import { TextareaField } from '../../components/ui/Field'
import { RowMenu } from '../../components/ui/RowMenu'
import { Fab, Screen } from '../../layout/Screen'
import { useWide } from '../../lib/hooks'
import { addDays, cn, dueLabel } from '../../lib/utils'
import { useData } from '../../store/useApp'
import { toast } from '../../store/useToast'
import type { Memory } from '../../store/types'
import { MemoryProposal } from '../chat/Cards'
import { addMemory, approvePendingMemory, deleteMemory, editMemory, rejectPendingMemory } from './actions'

function AddMemory({ onClose }: { onClose: () => void }) {
  const [content, setContent] = useState('')
  return (
    <Dialog
      open
      onClose={onClose}
      title="Thêm ký ức"
      footer={
        <Button
          disabled={!content.trim()}
          onClick={() => {
            addMemory(content.trim())
            toast('Đã lưu vào Trí nhớ')
            onClose()
          }}
        >
          Lưu
        </Button>
      }
    >
      <TextareaField label="Điều bạn muốn MIRA nhớ" autoFocus rows={3} placeholder="Ví dụ: thích học vào buổi sáng" value={content} onChange={(event) => setContent(event.target.value)} />
      {!content.trim() && <p className="t-caption mt-2 text-text-secondary">Nhập nội dung để lưu nhé.</p>}
    </Dialog>
  )
}

interface DetailProps {
  memory: Memory
  onClose: () => void
  onDelete: () => void
}

// S11: sheet trên điện thoại, cột bên phải trên màn rộng.
function MemoryDetail({ memory, onClose, onDelete, inline }: DetailProps & { inline: boolean }) {
  const [content, setContent] = useState(memory.content)
  const unchanged = content.trim() === memory.content
  const body = (
    <>
      <TextareaField label="Nội dung" rows={3} value={content} onChange={(event) => setContent(event.target.value)} />
      <dl className="t-small mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        <dt className="text-text-secondary">Nguồn</dt>
        <dd>{memory.source}</dd>
        {memory.purpose && (
          <>
            <dt className="text-text-secondary">Mục đích</dt>
            <dd>{memory.purpose}</dd>
          </>
        )}
        <dt className="text-text-secondary">Ngày tạo</dt>
        <dd>{dueLabel(memory.createdAt)}</dd>
        <dt className="text-text-secondary">Cập nhật</dt>
        <dd>{dueLabel(memory.updatedAt)}</dd>
      </dl>
      {(unchanged || !content.trim()) && <p className="t-caption mt-4 text-text-secondary">{content.trim() ? 'Sửa nội dung rồi bấm Lưu.' : 'Nội dung không được để trống. Muốn bỏ hẳn thì bạn bấm Xóa.'}</p>}
    </>
  )
  const actions = (
    <>
      <Button variant="danger" onClick={onDelete}>
        Xóa
      </Button>
      <Button
        disabled={!content.trim() || unchanged}
        onClick={() => {
          editMemory(memory.id, content.trim())
          onClose()
        }}
      >
        Lưu
      </Button>
    </>
  )
  if (!inline) {
    return (
      <Dialog open onClose={onClose} title="Chi tiết ký ức" footer={actions}>
        {body}
      </Dialog>
    )
  }
  return (
    <section aria-labelledby="memory-detail" className="mx-auto max-w-[520px] px-6 py-8">
      <div className="mb-4 flex items-center justify-between">
        <h2 id="memory-detail" className="t-h2">
          Chi tiết ký ức
        </h2>
        <IconButton label="Đóng" onClick={onClose}>
          <X size={20} />
        </IconButton>
      </div>
      {body}
      <div className="mt-6 flex gap-3 *:flex-1">{actions}</div>
    </section>
  )
}

// Nhiều đề xuất cùng lúc thì chỉ cái đầu mở đủ, còn lại thu gọn để màn không ngợp màu lavender (D2.2).
function Proposals({ items }: { items: Memory[] }) {
  const [openId, setOpenId] = useState<string | null>(null)
  const first = items.find((item) => item.id === openId) ?? items[0]
  return (
    <section aria-label="Đề xuất ghi nhớ" className="mb-1 flex flex-col gap-3">
      <MemoryProposal key={first.id} content={first.content} purpose={first.purpose} onApprove={(content) => approvePendingMemory(first.id, content)} onReject={() => rejectPendingMemory(first.id)} />
      {items
        .filter((item) => item !== first)
        .map((item) => (
          <button key={item.id} type="button" onClick={() => setOpenId(item.id)} className="flex min-h-14 items-center gap-3 rounded-card border border-dashed border-border-default bg-bg-surface px-4 py-2 text-left hover:bg-accent-soft">
            <span className="min-w-0 flex-1">
              <span className="t-caption block text-text-secondary">Đề xuất khác</span>
              <span className="t-title block truncate">{item.content}</span>
            </span>
            <span className="t-small font-semibold text-accent">Xem</span>
          </button>
        ))}
    </section>
  )
}

// Một ký ức là một hàng trong danh sách chung (Gestalt: chung vùng). Tiêu đề nhóm “Đã ghi nhớ” đã nói trạng thái,
// nên từng hàng không lặp lại nhãn xanh nữa; chỉ ký ức mới trong hôm nay có chữ “Mới” màu tím.
function MemoryRow({ memory, selected, onOpen, onDelete }: { memory: Memory; selected: boolean; onOpen: () => void; onDelete: () => void }) {
  return (
    <li>
      <div className={cn('relative px-4 py-3 pr-12 transition-colors duration-150 hover:bg-bg-muted', selected && 'bg-accent-soft hover:bg-accent-soft')}>
        {/* Cả hàng bấm được để mở chi tiết; menu nằm lớp trên. */}
        <button type="button" onClick={onOpen} className="t-title text-left before:absolute before:inset-0">
          {memory.content}
        </button>
        <MetaLine className="mt-0.5" parts={[memory.createdAt === addDays(0) && { text: 'Mới', tone: 'accent' }, { text: `${memory.source} · ${dueLabel(memory.createdAt)}` }]} />
        <div className="absolute right-1 top-1/2 -translate-y-1/2">
          <RowMenu
            label={`Thao tác cho: ${memory.content}`}
            items={[
              { label: 'Sửa', icon: Pencil, onSelect: onOpen },
              { label: 'Xóa', icon: Trash2, danger: true, onSelect: onDelete },
            ]}
          />
        </div>
      </div>
    </li>
  )
}

// S10
export function MemoryPage() {
  const memories = useData((data) => data.memories)
  const memoryEnabled = useData((data) => data.memoryEnabled)
  const wide = useWide()
  const [query, setQuery] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)

  const pending = useMemo(() => memories.filter((memory) => memory.status === 'pending'), [memories])
  const active = useMemo(() => memories.filter((memory) => memory.status === 'active').sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [memories])
  const term = query.trim().toLowerCase()
  const results = term ? active.filter((memory) => memory.content.toLowerCase().includes(term)) : active

  const opened = active.find((memory) => memory.id === openId)
  const deleting = active.find((memory) => memory.id === deletingId)
  const detail = opened && <MemoryDetail key={opened.id + opened.updatedAt + opened.content} memory={opened} inline={wide} onClose={() => setOpenId(null)} onDelete={() => setDeletingId(opened.id)} />

  return (
    <div className="flex h-full">
      <div className="h-full w-full lg:w-[440px] lg:shrink-0 lg:border-r lg:border-border-default">
        <Screen
          title="Trí nhớ"
          // Nút “+” nổi ở góc dưới phải, cùng vị trí với Không gian: dễ với ngón cái và nhất quán giữa các màn.
          fab={
            <Fab label="Thêm ký ức" onClick={() => setAdding(true)}>
              <Plus size={26} />
            </Fab>
          }
          top={active.length > 0 && <SearchField label="Tìm trong trí nhớ" value={query} onChange={setQuery} />}
        >
          {!memoryEnabled && (
            <div className="t-small rounded-ctl bg-warning-soft px-4 py-2 text-warning" role="status">
              <p className="flex items-start gap-2 pt-1">
                <CircleAlert size={18} className="mt-px shrink-0" aria-hidden="true" />
                Bạn đang tắt trí nhớ nên MIRA không dùng những điều dưới đây.
              </p>
              <Link to="/me/settings" className="inline-flex min-h-11 items-center font-semibold underline underline-offset-2">
                Mở Cài đặt
              </Link>
            </div>
          )}
          {pending.length > 0 && !term && (
            <>
              <GroupHeading title="Chờ bạn duyệt" count={pending.length} />
              <Proposals items={pending} />
            </>
          )}
          {active.length === 0 ? (
            <EmptyState icon={<Bookmark />} text="MIRA chưa nhớ điều gì. Mình chỉ ghi nhớ khi bạn đồng ý." action={<Button onClick={() => setAdding(true)}>Thêm ký ức</Button>} />
          ) : results.length === 0 ? (
            <EmptyState
              icon={<Bookmark />}
              text={`Không tìm thấy ký ức nào khớp với “${query}”.`}
              action={
                <Button variant="secondary" onClick={() => setQuery('')}>
                  Xóa từ khóa
                </Button>
              }
            />
          ) : (
            <section aria-labelledby="memory-active" className="flex flex-col gap-2">
              <GroupHeading id="memory-active" title={term ? 'Kết quả' : 'Đã ghi nhớ'} count={results.length} />
              <Card className="overflow-hidden">
                <ul className="divide-y divide-border-default">
                  {results.map((memory) => (
                    <MemoryRow key={memory.id} memory={memory} selected={wide && memory.id === openId} onOpen={() => setOpenId(memory.id)} onDelete={() => setDeletingId(memory.id)} />
                  ))}
                </ul>
              </Card>
            </section>
          )}
        </Screen>
      </div>
      {wide && (
        <div className="h-full min-w-0 flex-1 overflow-y-auto">
          {detail ?? <p className="t-body flex h-full items-center justify-center px-6 text-center text-text-secondary">Chọn một ký ức để xem nguồn, sửa hoặc xóa.</p>}
        </div>
      )}
      {!wide && !deleting && detail}
      {adding && <AddMemory onClose={() => setAdding(false)} />}
      {deleting && (
        <ConfirmDelete
          title="Xóa ký ức này?"
          confirmLabel="Xóa"
          onCancel={() => setDeletingId(null)}
          onConfirm={() => {
            deleteMemory(deleting.id)
            setDeletingId(null)
            setOpenId(null)
          }}
        >
          <p>“{deleting.content}”</p>
          <p className="t-small mt-2 text-text-secondary">Từ giờ MIRA sẽ không dùng điều này nữa. Không thể hoàn tác.</p>
        </ConfirmDelete>
      )}
    </div>
  )
}
