import { useAgent } from '../../store/useAgent'
import { MiraOrb } from '../../components/MiraOrb'
import { cn } from '../../lib/utils'
import { askHere } from '../chat/engine'

// Nhắn cho MIRA ngay từ trang đang xem; câu trả lời hiện trên ô nhắn, trang phía sau đổi theo.
export const askFromPage = (text: string) => {
  askHere(text)
  useAgent.getState().set({ replyOpen: true })
}

export interface Ask {
  label: string
  // Câu gửi cho MIRA, hoặc việc làm ngay.
  say?: string
  run?: () => void
}

// Lời MIRA về mục đang mở, kèm những việc giao được ngay. Bấm nút cũng như nhắn câu đó.
export function MiraSays({ text, asks }: { text: string; asks: Array<Ask | false | undefined> }) {
  const shown = asks.filter((ask): ask is Ask => Boolean(ask))
  return (
    <section aria-label="MIRA nhận xét" className="rounded-card border border-border-default bg-bg-surface p-4 shadow-card">
      <div className="flex items-start gap-3">
        <MiraOrb size={32} />
        <p className="t-body min-w-0 flex-1 pt-1">{text}</p>
      </div>
      {shown.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {shown.map(({ label, say, run }, index) => (
            <button
              key={label}
              type="button"
              onClick={() => (run ? run() : say && askFromPage(say))}
              className={cn('t-small press inline-flex min-h-11 items-center rounded-full px-4 font-medium', index === 0 ? 'bg-primary text-on-primary hover:bg-primary-pressed' : 'bg-bg-muted hover:bg-accent-soft')}
            >
              {label}
            </button>
          ))}
        </div>
      )}
    </section>
  )
}
