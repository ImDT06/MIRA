import { ChevronRight, Link2, Plus, Unlink } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { IconTile } from '../../components/IconTile'
import { GroupHeading } from '../../components/SourceTag'
import { Button, IconButton } from '../../components/ui/Button'
import { Card, SearchField } from '../../components/ui/Controls'
import { Dialog } from '../../components/ui/Dialog'
import { RowMenu } from '../../components/ui/RowMenu'
import { addDays, cn, uid } from '../../lib/utils'
import { getData, updateData, useData } from '../../store/useApp'
import { toast } from '../../store/useToast'
import type { Ref } from '../../store/types'
import { fold } from '../agent/language'
import { addLink, connect, disconnect, KINDS, type Linked, relatedTo } from './links'

function useRelated(me: Ref) {
  // Chỉ tính lại khi một trong các danh sách này đổi, không phải mỗi chữ MIRA đang trả lời.
  const tasks = useData((data) => data.tasks)
  const events = useData((data) => data.events)
  const notes = useData((data) => data.notes)
  const goals = useData((data) => data.goals)
  const habits = useData((data) => data.habits)
  const memories = useData((data) => data.memories)
  const links = useData((data) => data.links)
  const chats = useData((data) => data.conversations.length)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => relatedTo(me, getData()), [me, tasks, events, notes, goals, habits, memories, links, chats])
}

function createLinked(me: Ref, kind: 'task' | 'note', title: string) {
  const id = uid()
  updateData((data) => {
    if (kind === 'task') data.tasks.push({ id, title, due: '', priority: 'Vừa', status: 'Cần làm', source: 'user' })
    else data.notes.unshift({ id, title, body: '', createdAt: addDays(0), source: 'user' })
    addLink(data, me, `${kind}:${id}`)
  })
  toast(kind === 'task' ? 'Đã thêm và nối 1 việc' : 'Đã thêm và nối 1 ghi chú', () =>
    updateData((data) => {
      if (kind === 'task') data.tasks = data.tasks.filter((item) => item.id !== id)
      else data.notes = data.notes.filter((item) => item.id !== id)
    }),
  )
}

function Picker({ me, options, onClose }: { me: Ref; options: Linked[]; onClose: () => void }) {
  const [query, setQuery] = useState('')
  const term = fold(query.trim())
  const results = options.filter((item) => fold(item.title).includes(term)).slice(0, 30)
  const create = (kind: 'task' | 'note') => {
    createLinked(me, kind, query.trim())
    onClose()
  }
  return (
    <Dialog open onClose={onClose} title="Nối với mục khác">
      <SearchField label="Tìm, hoặc gõ tên để tạo mới" value={query} onChange={setQuery} />
      {term && (
        <div className="mt-3 flex gap-2 *:flex-1">
          <Button variant="secondary" small onClick={() => create('task')}>
            <Plus size={18} /> Việc mới
          </Button>
          <Button variant="secondary" small onClick={() => create('note')}>
            <Plus size={18} /> Ghi chú mới
          </Button>
        </div>
      )}
      <ul className="-mx-2 mt-2">
        {results.map((item) => {
          const { icon, label, tone } = KINDS[item.kind]
          return (
            <li key={item.ref}>
              <button
                type="button"
                onClick={() => {
                  connect(me, item)
                  onClose()
                }}
                className="flex min-h-14 w-full items-center gap-3 rounded-ctl px-2 text-left hover:bg-bg-muted"
              >
                <IconTile icon={icon} tone={tone} />
                <span className="min-w-0 flex-1">
                  <span className="t-title block truncate">{item.title}</span>
                  <span className="t-small block truncate text-text-secondary">
                    {label} · {item.meta}
                  </span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      {!results.length && <p className="t-small py-4 text-center text-text-secondary">Chưa có mục nào tên như vậy.</p>}
    </Dialog>
  )
}

const ROW = 'flex min-h-14 min-w-0 flex-1 items-center gap-3 py-2 pl-4 text-left'

function RowText({ item }: { item: Linked }) {
  const { icon, label, tone } = KINDS[item.kind]
  return (
    <>
      <IconTile icon={icon} tone={tone} />
      <span className="min-w-0 flex-1">
        <span className={cn('t-title line-clamp-2', item.done && 'text-text-secondary line-through')}>{item.title}</span>
        <span className="t-small block truncate text-text-secondary">
          {label} · {item.meta}
        </span>
      </span>
    </>
  )
}

// Mục “Liên quan” ở cuối mọi trang chi tiết: từ một việc đi tiếp được sang lịch, ghi chú, mục tiêu, ký ức hay cuộc trò chuyện.
export function Related({ me, hide }: { me: Ref; hide?: Linked['kind'] }) {
  const navigate = useNavigate()
  const { all, linked: every, guesses } = useRelated(me)
  // Trang đã liệt kê riêng một loại thì không lặp lại ở đây.
  const linked = every.filter((item) => item.kind !== hide)
  const [picking, setPicking] = useState(false)
  const taken = new Set<string>([me, ...every.map((item) => item.ref)])
  return (
    <section aria-labelledby="related-heading">
      <GroupHeading
        id="related-heading"
        title="Liên quan"
        count={linked.length || undefined}
        action={
          <IconButton label="Nối với mục khác" className="-mr-3" onClick={() => setPicking(true)}>
            <Plus size={22} />
          </IconButton>
        }
      />
      {linked.length > 0 && (
        <Card className="mt-1 overflow-hidden">
          <ul className="divide-y divide-border-default">
            {linked.map((item) => (
              <li key={item.ref} className="flex items-center pr-1">
                <Link to={item.to} className={ROW}>
                  <RowText item={item} />
                </Link>
                <RowMenu
                  label={`Thao tác cho: ${item.title}`}
                  items={[
                    { label: 'Mở', icon: ChevronRight, onSelect: () => navigate(item.to) },
                    { label: 'Bỏ nối', icon: Unlink, onSelect: () => disconnect(me, item) },
                  ]}
                />
              </li>
            ))}
          </ul>
        </Card>
      )}
      {guesses.length > 0 && (
        <div className="mt-3">
          <p className="t-small text-text-secondary">MIRA thấy có thể liên quan</p>
          <ul>
            {guesses.map((item) => (
              <li key={item.ref} className="-ml-4 flex items-center gap-2">
                <Link to={item.to} className={ROW}>
                  <RowText item={item} />
                </Link>
                <Button variant="secondary" small aria-label={`Nối với ${item.title}`} className="!px-3.5" onClick={() => connect(me, item)}>
                  <Link2 size={18} /> Nối
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {!linked.length && !guesses.length && <p className="t-body mt-1 text-text-secondary">Chưa nối với mục nào. Bấm + để nối việc, lịch hay ghi chú.</p>}
      {picking && <Picker me={me} options={all.filter((item) => !taken.has(item.ref))} onClose={() => setPicking(false)} />}
    </section>
  )
}
