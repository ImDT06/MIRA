import { ArrowUp, Captions, CaptionsOff, ChevronDown, Keyboard, Mic, MicOff, RefreshCw, Video, VideoOff, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { cn, sleep } from '../../lib/utils'
import { toast } from '../../store/useToast'
import { addLiveTurn, endLiveConversation, selectConversation, startLiveConversation } from '../chat/engine'

// Trạng thái của buổi Live, mỗi trạng thái một hình dạng quả cầu và một dòng chữ (Nielsen: hiển thị trạng thái hệ thống).
type LiveState = 'connecting' | 'listening' | 'thinking' | 'speaking' | 'muted' | 'denied'

const STATE_LABEL: Record<LiveState, string> = {
  connecting: 'Đang kết nối…',
  listening: 'Đang nghe',
  thinking: 'Đang nghĩ…',
  speaking: 'Đang nói',
  muted: 'Đã tắt micro',
  denied: 'Chưa có quyền micro',
}

// Các câu gợi ý khi trình duyệt không nhận được giọng nói: chạm vào là MIRA coi như bạn vừa nói.
const PROMPTS = ['Hôm nay có gì?', 'Nhắc mình nộp báo cáo lúc 5 giờ chiều', 'Mình thấy áp lực vì deadline quá', 'Ghi chú: ý tưởng slide mở đầu']

interface RecognitionResult {
  isFinal: boolean
  0: { transcript: string }
}
interface Recognition {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((event: { resultIndex: number; results: ArrayLike<RecognitionResult> }) => void) | null
  onend: (() => void) | null
  onerror: ((event: { error: string }) => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}
type RecognitionCtor = new () => Recognition

const getRecognition = (): RecognitionCtor | undefined => {
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition
}

// Bỏ ký hiệu định dạng trước khi đọc to.
const plain = (text: string) =>
  text
    .replace(/\*\*/g, '')
    .replace(/^\s*-\s+/gm, '')
    .replace(/\n+/g, ' ')
    .trim()

// Phụ đề chỉ giữ khoảng hai dòng cuối, như phụ đề trực tiếp, để mắt không phải dò lại từ đầu.
const tail = (text: string, words = 26) => {
  const parts = text.split(' ')
  return parts.length > words ? `…${parts.slice(-words).join(' ')}` : text
}

const clock = (seconds: number) => `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`

// Một quả cầu mềm như mây: vài vệt màu mờ trôi chậm bên trong một vòng tròn, không bóng, không viền.
// Nghe: phồng theo giọng. Nghĩ: các vệt xoay nhanh hơn. Nói: nhịp nhẹ. Tắt micro: nhạt và đứng yên.
function Orb({ state, level }: { state: LiveState; level: number }) {
  const active = state === 'listening' || state === 'speaking'
  const scale = state === 'connecting' ? 0.86 : active ? 1 + Math.min(level, 1) * 0.12 : state === 'thinking' ? 0.96 : 1
  return (
    <div className="relative flex size-[min(58vw,260px)] items-center justify-center" aria-hidden="true">
      <div className={cn('live-halo absolute inset-[-22%] rounded-full blur-3xl transition-opacity duration-700', state === 'muted' || state === 'denied' ? 'opacity-0' : 'opacity-100')} />
      <div
        className={cn(
          'live-cloud relative size-full overflow-hidden rounded-full transition-[transform,filter,opacity] duration-300 ease-out',
          state === 'thinking' && 'live-cloud-fast',
          (state === 'muted' || state === 'denied') && 'opacity-50 saturate-0',
        )}
        style={{ transform: `scale(${scale})` }}
      >
        <span className="live-blob live-blob-a" />
        <span className="live-blob live-blob-b" />
        <span className="live-blob live-blob-c" />
      </div>
    </div>
  )
}

function ControlButton({ label, onClick, off = false, danger, children, disabled }: { label: string; onClick: () => void; off?: boolean; danger?: boolean; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={danger ? undefined : off}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'press inline-flex size-14 items-center justify-center rounded-full transition-colors duration-200 disabled:opacity-40',
        danger ? 'bg-danger text-white hover:opacity-90' : off ? 'bg-text-primary text-bg-default' : 'bg-bg-muted text-text-primary hover:bg-[color-mix(in_oklab,var(--bg-muted),var(--text-primary)_8%)]',
      )}
    >
      {children}
    </button>
  )
}

// S28 Live: nói chuyện trực tiếp với MIRA. Nhận giọng nói và đọc to bằng Web Speech API của trình duyệt;
// câu trả lời vẫn theo kịch bản demo, và mọi hành động vẫn chờ xác nhận trong bản ghi.
export function LivePage() {
  const navigate = useNavigate()
  const from = (useLocation().state as { from?: string } | null)?.from ?? '/'
  const [state, setState] = useState<LiveState>('connecting')
  const [level, setLevel] = useState(0)
  const [seconds, setSeconds] = useState(0)
  const [heard, setHeard] = useState('')
  const [said, setSaid] = useState('')
  const [captions, setCaptions] = useState(true)
  const [camera, setCamera] = useState(false)
  const [typing, setTyping] = useState(false)
  const [draft, setDraft] = useState('')
  const [hasCards, setHasCards] = useState(false)
  // Nhận giọng nói cần dịch vụ của trình duyệt; lỗi mạng hay không hỗ trợ thì chuyển sang câu gợi ý và gõ.
  const [recFailed, setRecFailed] = useState(false)
  const supported = Boolean(getRecognition()) && !recFailed

  const conversationId = useRef('')
  const stateRef = useRef<LiveState>('connecting')
  const recognition = useRef<Recognition | null>(null)
  const micStream = useRef<MediaStream | null>(null)
  const camStream = useRef<MediaStream | null>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const audioCtx = useRef<AudioContext | null>(null)
  const frame = useRef(0)
  const ended = useRef(false)

  const go = useCallback((next: LiveState) => {
    stateRef.current = next
    setState(next)
  }, [])

  const listen = useCallback(() => {
    if (ended.current || stateRef.current === 'muted' || stateRef.current === 'denied') return
    go('listening')
    try {
      recognition.current?.start()
    } catch {
      // Đang chạy rồi thì bỏ qua.
    }
  }, [go])

  // Gửi một câu nói tới MIRA, đọc to câu trả lời, rồi nghe tiếp.
  const handle = useCallback(
    async (text: string) => {
      const clean = text.trim()
      if (!clean || ended.current) return
      recognition.current?.abort()
      setHeard(clean)
      setSaid('')
      go('thinking')
      await sleep(700)
      if (ended.current) return
      const reply = addLiveTurn(conversationId.current, clean)
      if (!reply) return
      if (reply.card) setHasCards(true)
      const card = reply.card
      const spoken =
        card?.kind === 'task' || card?.kind === 'note'
          ? `Mình chuẩn bị ${card.kind === 'task' ? 'việc' : 'ghi chú'} “${card.title}” rồi. Thẻ xác nhận nằm trong bản ghi, bạn xem khi kết thúc nhé.`
          : plain(reply.text) + (card ? ' Thẻ xác nhận nằm trong bản ghi, bạn xem khi kết thúc nhé.' : '')
      go('speaking')
      const words = spoken.split(' ')
      const synth = window.speechSynthesis
      if (synth) {
        const utterance = new SpeechSynthesisUtterance(spoken)
        utterance.lang = 'vi-VN'
        const voice = synth.getVoices().find((item) => item.lang.toLowerCase().startsWith('vi'))
        if (voice) utterance.voice = voice
        utterance.rate = 1.05
        let shown = 0
        utterance.onboundary = (event) => {
          shown = spoken.slice(0, event.charIndex).split(' ').length
          setSaid(words.slice(0, shown + 1).join(' '))
        }
        await new Promise<void>((resolve) => {
          utterance.onend = () => resolve()
          utterance.onerror = () => resolve()
          synth.cancel()
          synth.speak(utterance)
          // Trình duyệt không có giọng đọc thì vẫn hiện phụ đề theo nhịp đọc trung bình.
          setTimeout(() => {
            if (!synth.speaking) resolve()
          }, 600)
        })
      }
      // Phụ đề chạy nốt nếu giọng đọc không báo từng từ.
      for (let index = 0; index <= words.length && !ended.current; index += 2) {
        setSaid(words.slice(0, index + 2).join(' '))
        if (synth?.speaking) break
        await sleep(90)
      }
      setSaid(spoken)
      if (!ended.current && stateRef.current === 'speaking') listen()
    },
    [go, listen],
  )

  // Mở micro, đo âm lượng cho quả cầu, và bật nhận giọng nói nếu trình duyệt hỗ trợ.
  const connect = useCallback(async () => {
    go('connecting')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      micStream.current = stream
      const ctx = new AudioContext()
      audioCtx.current = ctx
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 512
      ctx.createMediaStreamSource(stream).connect(analyser)
      const data = new Uint8Array(analyser.fftSize)
      let last = 0
      let lastTime = 0
      const tick = (now = 0) => {
        frame.current = requestAnimationFrame(tick)
        // Cập nhật khoảng 20 lần mỗi giây là đủ mượt, đỡ tốn pin.
        if (now - lastTime < 50) return
        lastTime = now
        analyser.getByteTimeDomainData(data)
        let sum = 0
        for (const value of data) sum += ((value - 128) / 128) ** 2
        const rms = Math.sqrt(sum / data.length)
        const current = stateRef.current
        // Khi MIRA nói, quả cầu nhịp theo một sóng nhẹ thay vì theo micro.
        const speaking = current === 'speaking' ? 0.35 + Math.sin(performance.now() / 140) * 0.2 : 0
        const next = current === 'listening' ? Math.min(rms * 6, 1) : speaking
        if (Math.abs(next - last) > 0.02) {
          last = next
          setLevel(next)
        }
      }
      frame.current = requestAnimationFrame(tick)
    } catch {
      go('denied')
      return
    }
    const Ctor = getRecognition()
    if (Ctor) {
      const rec = new Ctor()
      rec.lang = 'vi-VN'
      rec.continuous = false
      rec.interimResults = true
      rec.onresult = (event) => {
        let interim = ''
        for (let index = event.resultIndex; index < event.results.length; index++) {
          const result = event.results[index]
          if (result.isFinal) return void handle(result[0].transcript)
          interim += result[0].transcript
        }
        setHeard(interim)
      }
      // Hết một câu mà chưa nói gì thì nghe tiếp.
      rec.onend = () => {
        if (stateRef.current === 'listening' && recognition.current) setTimeout(listen, 250)
      }
      rec.onerror = (event) => {
        if (event.error === 'not-allowed') go('denied')
        else if (event.error !== 'no-speech' && event.error !== 'aborted') {
          recognition.current = null
          setRecFailed(true)
        }
      }
      recognition.current = rec
    }
    await sleep(500)
    listen()
  }, [go, handle, listen])

  useEffect(() => {
    document.title = 'Live · MIRA'
    conversationId.current = startLiveConversation()
    void connect()
    const timer = setInterval(() => setSeconds((value) => value + 1), 1000)
    return () => {
      ended.current = true
      clearInterval(timer)
      cancelAnimationFrame(frame.current)
      recognition.current?.abort()
      window.speechSynthesis?.cancel()
      micStream.current?.getTracks().forEach((track) => track.stop())
      camStream.current?.getTracks().forEach((track) => track.stop())
      void audioCtx.current?.close()
    }
  }, [connect])

  const [leaving, setLeaving] = useState(false)
  const end = async () => {
    if (leaving) return
    ended.current = true
    window.speechSynthesis?.cancel()
    setLeaving(true)
    await sleep(220)
    const id = conversationId.current
    const kept = endLiveConversation(id)
    if (kept) {
      selectConversation(id)
      toast(hasCards ? 'Đã lưu bản ghi Live, có thẻ chờ bạn xác nhận' : 'Đã lưu bản ghi Live vào Trò chuyện')
      navigate(hasCards ? '/chat/thread' : from, { replace: true })
    } else {
      navigate(from, { replace: true })
    }
  }

  const toggleMute = () => {
    if (state === 'denied') return
    const muted = state !== 'muted'
    micStream.current?.getAudioTracks().forEach((track) => (track.enabled = !muted))
    if (muted) {
      recognition.current?.abort()
      window.speechSynthesis?.cancel()
      go('muted')
    } else {
      go('listening')
      listen()
    }
  }

  const toggleCamera = async () => {
    if (camera) {
      camStream.current?.getTracks().forEach((track) => track.stop())
      camStream.current = null
      return setCamera(false)
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } })
      camStream.current = stream
      setCamera(true)
      requestAnimationFrame(() => {
        if (videoRef.current) videoRef.current.srcObject = stream
      })
    } catch {
      toast('MIRA chưa dùng được camera. Bạn kiểm tra quyền camera của trình duyệt nhé.')
    }
  }

  // Chạm vào quả cầu khi MIRA đang nói để ngắt lời, như các trợ lý giọng nói hiện nay.
  const interrupt = () => {
    if (state !== 'speaking') return
    window.speechSynthesis?.cancel()
    listen()
  }

  const submitTyped = (event: FormEvent) => {
    event.preventDefault()
    const text = draft
    setDraft('')
    setTyping(false)
    void handle(text)
  }

  return (
    <div className={cn('live-screen relative flex h-dvh flex-col overflow-hidden bg-bg-default text-text-primary', leaving && 'live-leave')}>
      <header className="relative z-10 flex items-center justify-between px-3 pt-[calc(var(--safe-top)+8px)]">
        <button type="button" aria-label="Thu nhỏ và kết thúc Live" title="Kết thúc Live" onClick={() => void end()} className="press inline-flex size-11 items-center justify-center rounded-full text-text-secondary hover:bg-bg-muted hover:text-text-primary">
          <ChevronDown size={26} />
        </button>
        <span className="t-small tabular-nums text-text-secondary">{clock(seconds)}</span>
        <div className="flex">
          <button type="button" aria-label="Gõ thay vì nói" title="Gõ thay vì nói" aria-pressed={typing} onClick={() => setTyping((value) => !value)} className={cn('press inline-flex size-11 items-center justify-center rounded-full hover:bg-bg-muted', typing ? 'text-text-primary' : 'text-text-secondary')}>
            <Keyboard size={22} />
          </button>
        <button
          type="button"
          aria-label={captions ? 'Tắt phụ đề' : 'Bật phụ đề'}
          title={captions ? 'Tắt phụ đề' : 'Bật phụ đề'}
          aria-pressed={captions}
          onClick={() => setCaptions((value) => !value)}
          className={cn('press inline-flex size-11 items-center justify-center rounded-full hover:bg-bg-muted', captions ? 'text-text-primary' : 'text-text-secondary')}
        >
          {captions ? <Captions size={22} /> : <CaptionsOff size={22} />}
        </button>
        </div>
      </header>

      {camera && (
        <video ref={videoRef} autoPlay playsInline muted aria-label="Hình từ camera của bạn" className="live-pop absolute right-4 top-[calc(var(--safe-top)+64px)] z-10 aspect-[3/4] w-24 -scale-x-100 rounded-2xl object-cover shadow-float md:w-36" />
      )}

      <main className="relative flex min-h-0 flex-1 flex-col items-center justify-center px-6">
        <button type="button" onClick={interrupt} aria-label={state === 'speaking' ? 'Chạm để ngắt lời MIRA' : STATE_LABEL[state]} className="rounded-full outline-none focus-visible:ring-2 focus-visible:ring-accent/50">
          <Orb state={state} level={level} />
        </button>
        <p role="status" aria-live="polite" className="t-small mt-10 font-medium text-text-secondary transition-opacity duration-300">
          {STATE_LABEL[state]}
        </p>

        <div className="mt-4 flex min-h-[4.5rem] w-full max-w-md flex-col items-center text-center" aria-live="polite">
          {state === 'denied' ? (
            <div className="flex flex-col items-center gap-3">
              <p className="t-small text-text-secondary">Bật quyền micro cho trình duyệt để MIRA nghe được bạn.</p>
              <div className="flex gap-2">
                <button type="button" onClick={() => void connect()} className="t-small press inline-flex h-10 items-center gap-1.5 rounded-full bg-bg-muted px-4 font-semibold">
                  <RefreshCw size={16} aria-hidden="true" />
                  Thử lại
                </button>
                <button type="button" onClick={() => setTyping(true)} className="t-small press inline-flex h-10 items-center gap-1.5 rounded-full bg-bg-muted px-4 font-semibold">
                  <Keyboard size={16} aria-hidden="true" />
                  Gõ thay
                </button>
              </div>
            </div>
          ) : (
            captions && (
              <>
                {heard && <p className="t-small line-clamp-1 text-text-secondary">{heard}</p>}
                {said && <p className="t-body mt-1 text-text-primary">{tail(said)}</p>}
              </>
            )
          )}
        </div>
      </main>

      {!supported && state !== 'denied' && !typing && (
        <div className="relative z-10 mx-auto flex max-w-full gap-2 overflow-x-auto px-4 pb-4 [scrollbar-width:none]">
          {PROMPTS.map((prompt) => (
            <button key={prompt} type="button" onClick={() => void handle(prompt)} disabled={state === 'thinking' || state === 'speaking'} className="t-small press shrink-0 rounded-full border border-border-default px-3.5 py-1.5 text-text-secondary hover:bg-bg-muted hover:text-text-primary disabled:opacity-40">
              {prompt}
            </button>
          ))}
        </div>
      )}

      {typing && (
        <form onSubmit={submitTyped} className="live-pop relative z-10 mx-auto mb-4 flex w-[calc(100%-2rem)] max-w-md items-center gap-2 rounded-full bg-bg-muted py-1 pl-4 pr-1">
          <label htmlFor="live-text" className="sr-only">
            Gõ cho MIRA
          </label>
          <input id="live-text" autoFocus value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Gõ cho MIRA…" className="t-body h-10 min-w-0 flex-1 bg-transparent placeholder:text-text-secondary" />
          <button type="submit" aria-label="Gửi" disabled={!draft.trim()} className="press inline-flex size-10 items-center justify-center rounded-full bg-primary text-on-primary disabled:opacity-40">
            <ArrowUp size={18} />
          </button>
        </form>
      )}

      <footer className="relative z-10 flex items-center justify-center gap-6 px-6 pb-[calc(var(--safe-bottom)+28px)] pt-2">
        <ControlButton label={camera ? 'Tắt camera' : 'Bật camera'} off={camera} onClick={() => void toggleCamera()}>
          {camera ? <Video size={22} /> : <VideoOff size={22} />}
        </ControlButton>
        <ControlButton label={state === 'muted' ? 'Bật micro' : 'Tắt micro'} off={state === 'muted'} disabled={state === 'denied'} onClick={toggleMute}>
          {state === 'muted' ? <MicOff size={22} /> : <Mic size={22} />}
        </ControlButton>
        <ControlButton label="Kết thúc Live" danger onClick={() => void end()}>
          <X size={24} />
        </ControlButton>
      </footer>
    </div>
  )
}
