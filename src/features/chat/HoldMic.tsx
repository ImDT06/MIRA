import { Mic } from 'lucide-react'
import { useRef, useState } from 'react'
import { IconButton } from '../../components/ui/Button'
import { useToast } from '../../store/useToast'
import { SUGGESTIONS } from './script'

const HOLD_MS = 350

// Giữ mic để nói, thả ra thì lời nói thành chữ trong ô nhập. Bản demo điền một câu có sẵn, không dùng micro thật.
export function HoldMic({ onListening, onText, solid }: { onListening: (listening: boolean) => void; onText: (text: string) => void; solid?: boolean }) {
  const startedAt = useRef(0)
  const [listening, setListening] = useState(false)

  const start = () => {
    if (startedAt.current) return
    startedAt.current = Date.now()
    setListening(true)
    onListening(true)
  }
  const stop = (cancelled = false) => {
    if (!startedAt.current) return
    const held = Date.now() - startedAt.current
    startedAt.current = 0
    setListening(false)
    onListening(false)
    if (cancelled) return
    if (held < HOLD_MS) useToast.getState().show({ text: 'Bạn giữ nút mic trong lúc nói nhé', kind: 'error' })
    // Trễ một nhịp để nút này còn đó khi trình duyệt phát touchend, nếu không lệnh chặn click bên dưới không chạy.
    else setTimeout(() => onText(SUGGESTIONS[0].prompt), 50)
  }
  const isKey = (key: string) => key === 'Enter' || key === ' '

  return (
    <IconButton
      label={listening ? 'Đang nghe, thả ra để dừng' : 'Giữ để nói'}
      tone={listening ? 'active' : solid ? 'solid' : 'default'}
      className="touch-none select-none"
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId)
        start()
      }}
      onPointerUp={() => stop()}
      // Chặn cú click giả sau khi nhấc tay: nút Gửi có thể vừa hiện đúng chỗ này và gửi luôn khi chưa kịp xem lại.
      onTouchEnd={(event) => event.preventDefault()}
      onPointerCancel={() => stop(true)}
      onContextMenu={(event) => event.preventDefault()}
      onBlur={() => stop(true)}
      onKeyDown={(event) => {
        if (isKey(event.key)) {
          event.preventDefault()
          start()
        }
      }}
      onKeyUp={(event) => {
        if (isKey(event.key)) {
          event.preventDefault()
          stop()
        }
      }}
    >
      <Mic size={20} />
    </IconButton>
  )
}
