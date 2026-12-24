import { Pencil, StickyNote, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { MiraTag } from '../../components/SourceTag'
import { Button } from '../../components/ui/Button'
import { Card, EmptyState, SearchField } from '../../components/ui/Controls'
import { ConfirmDelete, Dialog } from '../../components/ui/Dialog'
import { Field, TextareaField } from '../../components/ui/Field'
import { RowMenu } from '../../components/ui/RowMenu'
import { addDays, dueLabel, uid } from '../../lib/utils'
import { updateData, useData } from '../../store/useApp'
import { toast } from '../../store/useToast'
import type { Note } from '../../store/types'
import { SpaceScreen } from './SpaceScreen'

function NoteSheet({ note, onClose, onDelete }: { note: Note | null; onClose: () => void; onDelete: () => void }) {
  const [title, setTitle] = useState(note?.title ?? '')
  const [body, setBody] = useState(note?.body ?? '')
  const [error, setError] = useState('')

  const save = () => {
    if (!title.trim() && !body.trim()) return setError('Bạn viết gì đó trước khi lưu nhé.')
    const finalTitle = title.trim() || body.trim().slice(0, 40)
    updateData((data) => {
      const existing = data.notes.find((item) => item.id === note?.id)
      if (existing) Object.assign(existing, { title: finalTitle, body })
      else data.notes.unshift({ id: uid(), title: finalTitle, body, createdAt: addDays(0), source: 'user' })
    })
    toast(note ? 'Đã cập nhật ghi chú' : 'Đã tạo 1 ghi chú')
    onClose()
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={note ? 'Sửa ghi chú' : 'Thêm ghi chú'}
      footer={
        <>
          {note && (
            <Button variant="danger" onClick={onDelete}>
              Xóa
            </Button>
          )}
          <Button onClick={save}>Lưu</Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Field label="Tiêu đề" value={title} error={error} onChange={(event) => setTitle(event.target.value)} />
        <TextareaField label="Nội dung" rows={8} value={body} onChange={(event) => setBody(event.target.value)} />
      </div>
    </Dialog>
  )
}

export function NotesPage() {
  const notes = useData((data) => data.notes)
  const [params, setParams] = useSearchParams()
  const [query, setQuery] = useState('')
  const [creating, setCreating] = useState(false)
  const [deleting, setDeleting] = useState<Note | null>(null)

  const opened = notes.find((note) => note.id === params.get('note'))
  const open = (id?: string) => setParams(id ? { note: id } : {}, { replace: true })
  const results = useMemo(() => {
    const term = query.trim().toLowerCase()
    return notes.filter((note) => `${note.title} ${note.body}`.toLowerCase().includes(term)).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  }, [notes, query])

  const remove = (note: Note) => {
    updateData((data) => {
      data.notes = data.notes.filter((item) => item.id !== note.id)
    })
    toast('Đã xóa ghi chú', () =>
      updateData((data) => {
        data.notes.unshift(note)
      }),
    )
  }

  return (
    <SpaceScreen tab="notes" addLabel="Thêm ghi chú" onAdd={() => setCreating(true)}>
      {notes.length === 0 ? (
        <EmptyState icon={<StickyNote />} text="Chưa có ghi chú nào. Bạn ghi lại ý tưởng đầu tiên nhé." action={<Button onClick={() => setCreating(true)}>Thêm ghi chú</Button>} />
      ) : (
        <>
          <SearchField label="Tìm ghi chú" value={query} onChange={setQuery} />
          {results.length === 0 ? (
            <EmptyState
              icon={<StickyNote />}
              text={`Không tìm thấy ghi chú nào khớp với “${query}”.`}
              action={
                <Button variant="secondary" onClick={() => setQuery('')}>
                  Xóa từ khóa
                </Button>
              }
            />
          ) : (
            <ul className="flex flex-col gap-3">
              {results.map((note) => (
                <li key={note.id}>
                  <Card className="relative p-4 pr-12">
                    <button type="button" onClick={() => open(note.id)} className="t-title line-clamp-2 text-left before:absolute before:inset-0 before:rounded-card">
                      {note.title}
                    </button>
                    <p className="t-small mt-1 line-clamp-2 whitespace-pre-line text-text-secondary">{note.body}</p>
                    <div className="mt-2 flex min-h-6 items-center gap-2">
                      <span className="t-caption text-text-secondary">{dueLabel(note.createdAt)}</span>
                      {note.source === 'mira' && <MiraTag />}
                    </div>
                    <div className="absolute right-1 top-1">
                      <RowMenu
                        label={`Thao tác cho: ${note.title}`}
                        items={[
                          { label: 'Sửa', icon: Pencil, onSelect: () => open(note.id) },
                          { label: 'Xóa', icon: Trash2, danger: true, onSelect: () => setDeleting(note) },
                        ]}
                      />
                    </div>
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {creating && <NoteSheet note={null} onClose={() => setCreating(false)} onDelete={() => undefined} />}
      {opened && !deleting && <NoteSheet key={opened.id} note={opened} onClose={() => open()} onDelete={() => setDeleting(opened)} />}
      {deleting && (
        <ConfirmDelete
          title="Xóa ghi chú này?"
          confirmLabel="Xóa"
          onCancel={() => setDeleting(null)}
          onConfirm={() => {
            remove(deleting)
            setDeleting(null)
            open()
          }}
        >
          “{deleting.title}” sẽ bị xóa khỏi Ghi chú.
        </ConfirmDelete>
      )}
    </SpaceScreen>
  )
}
