import { Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { MetaLine } from '../../components/SourceTag'
import { IconButton } from '../../components/ui/Button'
import { ConfirmDelete } from '../../components/ui/Dialog'
import { RowMenu } from '../../components/ui/RowMenu'
import { Screen } from '../../layout/Screen'
import { useData } from '../../store/useApp'
import { MiraSays } from '../agent/MiraSays'
import { tasksIn } from '../agent/planner'
import { dayLabel } from '../links/links'
import { Related } from '../links/Related'
import { Gone } from './Gone'
import { NoteSheet, removeNote } from './NotesPage'

// Đọc một ghi chú. MIRA đọc cùng và tách ý thành việc khi bạn cần.
export function NotePage() {
  const { id = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const note = useData((data) => data.notes.find((item) => item.id === id))
  const [deleting, setDeleting] = useState(false)
  if (!note) return <Gone title="Ghi chú" back="/space/notes" />

  const editing = params.has('edit')
  const edit = (on: boolean) => setParams(on ? { edit: '1' } : {}, { replace: true })
  const ideas = tasksIn(note).length

  return (
    <Screen
      title="Ghi chú"
      back="/space/notes"
      actions={
        <>
        <IconButton label="Sửa ghi chú" onClick={() => edit(true)}>
          <Pencil size={20} />
        </IconButton>
        <RowMenu
          label="Thao tác khác"
          items={[
            { label: 'Xóa', icon: Trash2, danger: true, onSelect: () => setDeleting(true) },
          ]}
        />
        </>
      }
    >
      <div>
        <h2 className="t-h1 [overflow-wrap:anywhere]">{note.title}</h2>
        <MetaLine className="mt-1" parts={[note.source === 'mira' && { text: 'MIRA tạo', tone: 'accent' }, { text: dayLabel(note.createdAt) }]} />
      </div>
      {note.body ? (
        <p className="t-body whitespace-pre-line [overflow-wrap:anywhere]">{note.body}</p>
      ) : (
        <button type="button" onClick={() => edit(true)} className="t-body min-h-11 text-left text-text-secondary">
          Chưa có nội dung. Bấm để viết.
        </button>
      )}
      {ideas > 0 && (
        <MiraSays
          text={`Trong này có ${ideas} ý có thể thành việc.`}
          asks={[
            { label: 'Tách thành việc', say: `Tách ghi chú ${note.title} thành việc` },
            { label: 'Mai nhắc mình xem lại', say: `Nhắc mình xem lại ${note.title} ngày mai` },
          ]}
        />
      )}
      <Related me={`note:${id}`} />
      {editing && !deleting && <NoteSheet note={note} onClose={() => edit(false)} onDelete={() => setDeleting(true)} />}
      {deleting && (
        <ConfirmDelete
          title="Xóa ghi chú này?"
          confirmLabel="Xóa"
          onCancel={() => setDeleting(false)}
          onConfirm={() => {
            removeNote(note)
            navigate('/space/notes', { replace: true })
          }}
        >
          “{note.title}” sẽ bị xóa khỏi Ghi chú.
        </ConfirmDelete>
      )}
    </Screen>
  )
}
