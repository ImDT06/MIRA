import { ArrowUp, FileText, HardDrive, Image, Plus, Square } from 'lucide-react'
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react'
import { IconButton } from '../../components/ui/Button'
import { FieldError } from '../../components/ui/Field'
import { RowMenu } from '../../components/ui/RowMenu'
import { useSim } from '../../store/useSim'
import type { Attachment } from '../../store/types'
import { AttachmentChips } from './AttachmentChips'
import { ACCEPT_FILES, ACCEPT_IMAGES, prepareFiles } from './attachments'
import { sendMessage, stopReply } from './engine'
import { LiveButton } from '../live/LiveButton'
import { HoldMic } from './HoldMic'

export interface ComposerHandle {
  addFiles: (files: File[]) => void
}

interface ComposerProps {
  busy: boolean
  onSend?: (text: string, attachments?: Attachment[]) => void
  placeholder?: string
  autoFocus?: boolean
  ref?: Ref<ComposerHandle>
}

export function Composer({ busy, onSend = sendMessage, placeholder = 'Nhắn cho MIRA…', autoFocus, ref }: ComposerProps) {
  const [text, setText] = useState('')
  const [listening, setListening] = useState(false)
  const [attachments, setAttachments] = useState<Attachment[]>([])
  const [errors, setErrors] = useState<string[]>([])
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const imagePicker = useRef<HTMLInputElement>(null)
  const filePicker = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const input = inputRef.current
    if (!input) return
    input.style.height = 'auto'
    input.style.height = `${Math.min(input.scrollHeight, 160)}px`
  }, [text])

  const addFiles = async (files: File[]) => {
    if (!files.length) return
    const { items, errors: nextErrors } = await prepareFiles(files, attachments.length)
    setAttachments((current) => [...current, ...items])
    setErrors(nextErrors)
    inputRef.current?.focus()
  }

  useImperativeHandle(ref, () => ({ addFiles: (files) => void addFiles(files) }))

  useEffect(() => () => useSim.getState().set({ typing: false }), [])

  const canSend = !busy && (text.trim().length > 0 || attachments.length > 0)

  const submit = () => {
    if (!canSend) return
    onSend(text, attachments)
    setText('')
    setAttachments([])
    setErrors([])
  }

  const pickerProps = {
    type: 'file',
    multiple: true,
    hidden: true,
    onChange: (event: { target: HTMLInputElement }) => {
      void addFiles([...(event.target.files ?? [])])
      event.target.value = ''
    },
  }

  return (
    <div>
      {attachments.length > 0 && (
        <div className="pb-2">
          <AttachmentChips items={attachments} onRemove={(id) => setAttachments((current) => current.filter((item) => item.id !== id))} />
        </div>
      )}
      <div className="flex items-end gap-2">
        <div className="flex min-w-0 flex-1 items-end rounded-[24px] border border-border-default bg-bg-surface shadow-card transition-[border-color,box-shadow] duration-150 ease-out focus-within:border-accent focus-within:shadow-[0_0_0_3px_var(--accent-soft)]">
          <RowMenu
            label="Thêm ảnh hoặc tệp"
            icon={Plus}
            side="top"
            align="start"
            items={[
              { label: 'Ảnh', icon: Image, onSelect: () => imagePicker.current?.click() },
              { label: 'Tệp (PDF, Word, Excel…)', icon: FileText, onSelect: () => filePicker.current?.click() },
              { label: 'Google Drive', icon: HardDrive, disabled: true, hint: 'Sắp có', onSelect: () => undefined },
            ]}
          />
          <input ref={imagePicker} accept={ACCEPT_IMAGES} aria-label="Chọn ảnh" {...pickerProps} />
          <input ref={filePicker} accept={ACCEPT_FILES} aria-label="Chọn tệp" {...pickerProps} />
          <label htmlFor="chat-input" className="sr-only">
            Nhắn cho MIRA
          </label>
          <textarea
            id="chat-input"
            ref={inputRef}
            rows={1}
            autoFocus={autoFocus}
            value={text}
            placeholder={listening ? 'Mình đang nghe…' : placeholder}
            className="t-body my-3 block min-h-[1.375rem] min-w-0 flex-1 resize-none bg-transparent placeholder:text-text-secondary"
            onChange={(event) => setText(event.target.value)}
            onPaste={(event) => {
              const files = [...event.clipboardData.files]
              if (files.length) {
                event.preventDefault()
                void addFiles(files)
              }
            }}
            onKeyDown={(event) => {
              // Không gửi khi bộ gõ tiếng Việt đang ghép dấu.
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault()
                submit()
              }
            }}
          />
          <HoldMic onListening={setListening} onText={setText} />
        </div>
        {/* Giữ focus ở ô nhập khi bấm gửi để bàn phím không nhảy. */}
        <div className="pb-px" onMouseDown={(event) => event.preventDefault()}>
          {busy ? (
            <IconButton label="Dừng trả lời" tone="solid" className="swap-in size-12" onClick={stopReply}>
              <Square key="stop" size={18} className="swap-in" />
            </IconButton>
          ) : canSend ? (
            <IconButton label="Gửi" tone="solid" className="swap-in size-12" onClick={submit}>
              <ArrowUp key="send" size={22} className="swap-in" />
            </IconButton>
          ) : (
            // Chưa có gì để gửi thì nút này mở Live, thay vì một nút Gửi bị mờ không bấm được.
            <LiveButton className="swap-in" />
          )}
        </div>
      </div>
      {errors.map((error) => (
        <FieldError key={error}>{error}</FieldError>
      ))}
    </div>
  )
}
