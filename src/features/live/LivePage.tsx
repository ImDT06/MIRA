import { Captions, CaptionsOff, Keyboard, Mic, MicOff, PhoneOff, RefreshCw, SendHorizontal, Video, VideoOff, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react'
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
  speaking: 'MIRA đang nói',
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

const clock = (seconds: number) => `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`

function Orb({ state, level }: { state: LiveState; level: number }) {
  const scale = state === 'listening' || state === 'speaking' ? 1 + Math.min(level, 1) * 0.28 : 1
  return (
    <div className="relative flex size-[min(64vw,300px)] items-center justify-center" aria-hidden="true">
      <div
        className={cn('live-glow absolute inset-[-18%] rounded-full blur-3xl transition-opacity duration-500', state === 'muted' || state === 'denied' ? 'opacity-20' : 'opacity-70')}
        style={{ transform: `scale(${scale})` } as CSSProperties}
      />
      <div
        className={cn(
          'live-orb relative size-full rounded-full transition-[transform,filter] duration-150 ease-out',
          state === 'thinking' && 'live-orb-thinking',
          state === 'connecting' && 'live-orb-connecting',
          (state === 'muted' || state === 'denied') && 'grayscale',
        )}
        style={{ transform: `scale(${scale})` }}
      />
    </div>
  )
}

function ControlButton({ label, onClick, active = true, danger, children, disabled }: { label: string; onClick: () => void; active?: boolean; danger?: boolean; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={danger ? undefined : !active}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'press inline-flex size-16 items-center justify-center rounded-full transition-colors duration-200 disabled:opacity-40',
        danger ? 'bg-[#e5484d] text-white hover:bg-[#d13c41]' : active ? 'bg-white/10 text-white hover:bg-white/15' : 'bg-white text-[#111116]',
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
      const spoken = plain(reply.text) + (reply.card ? ' Mình đã để thẻ xác nhận trong bản ghi, bạn xem lại sau nhé.' : '')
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

  const end = () => {
    ended.current = true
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
    <div className="live-bg relative flex h-dvh flex-col overflow-hidden text-white">
      <header className="relative z-10 flex items-center justify-between px-3 pt-[calc(var(--safe-top)+8px)]">
        <button type="button" aria-label="Kết thúc Live" title="Kết thúc Live" onClick={end} className="press inline-flex size-11 items-center justify-center rounded-full hover:bg-white/10">
          <X size={24} />
        </button>
        <div className="flex flex-col items-center">
          <span className="t-title">MIRA Live</span>
          <span className="t-caption tabular-nums text-white/60">{clock(seconds)}</span>
        </div>
        <button
          type="button"
          aria-label={captions ? 'Tắt phụ đề' : 'Bật phụ đề'}
          title={captions ? 'Tắt phụ đề' : 'Bật phụ đề'}
          onClick={() => setCaptions((value) => !value)}
          className="press inline-flex size-11 items-center justify-center rounded-full hover:bg-white/10"
        >
          {captions ? <Captions size={22} /> : <CaptionsOff size={22} />}
        </button>
      </header>

      {camera && (
        <video ref={videoRef} autoPlay playsInline muted aria-label="Hình từ camera của bạn" className="absolute right-4 top-[calc(var(--safe-top)+72px)] z-10 aspect-[3/4] w-28 -scale-x-100 rounded-2xl object-cover shadow-float ring-1 ring-white/20" />
      )}

      <main className="relative flex min-h-0 flex-1 flex-col items-center justify-center gap-8 px-6">
        <button type="button" onClick={interrupt} aria-label={state === 'speaking' ? 'Chạm để ngắt lời MIRA' : STATE_LABEL[state]} className="rounded-full outline-none focus-visible:ring-2 focus-visible:ring-white/60">
          <Orb state={state} level={level} />
        </button>
        <p role="status" aria-live="polite" className="t-small inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-1.5 font-medium text-white/85">
          <span className={cn('size-2 rounded-full', state === 'listening' ? 'animate-pulse bg-[#5fd38c]' : state === 'speaking' ? 'bg-[#b4a7ff]' : state === 'thinking' ? 'animate-pulse bg-[#7fb2ff]' : 'bg-white/40')} aria-hidden="true" />
          {STATE_LABEL[state]}
        </p>

        {state === 'denied' ? (
          <div className="flex max-w-sm flex-col items-center gap-3 text-center">
            <p className="t-body text-white/80">MIRA cần quyền micro để nghe bạn. Bạn bật quyền trong trình duyệt rồi thử lại, hoặc gõ thay.</p>
            <div className="flex gap-2">
              <button type="button" onClick={() => void connect()} className="t-button press inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 text-[#111116]">
                <RefreshCw size={18} aria-hidden="true" />
                Thử lại
              </button>
              <button type="button" onClick={() => setTyping(true)} className="t-button press inline-flex h-11 items-center gap-2 rounded-full bg-white/10 px-5">
                <Keyboard size={18} aria-hidden="true" />
                Gõ thay
              </button>
            </div>
          </div>
        ) : (
          captions && (
            <div className="flex min-h-[7.5rem] w-full max-w-md flex-col items-center gap-2 text-center" aria-live="polite">
              {heard && <p className="t-small text-white/55">“{heard}”</p>}
              {said ? <p className="t-h2 leading-8 text-white">{said}</p> : state === 'listening' && !heard && <p className="t-body text-white/50">{supported ? 'Bạn cứ nói, mình đang nghe' : 'Trình duyệt này chưa nhận giọng nói. Chạm một câu bên dưới hoặc gõ.'}</p>}
            </div>
          )
        )}
      </main>

      {!supported && state !== 'denied' && (
        <div className="relative z-10 flex gap-2 overflow-x-auto px-4 pb-3 [scrollbar-width:none]">
          {PROMPTS.map((prompt) => (
            <button key={prompt} type="button" onClick={() => void handle(prompt)} disabled={state === 'thinking' || state === 'speaking'} className="t-small press shrink-0 rounded-full bg-white/10 px-4 py-2 text-white/90 hover:bg-white/15 disabled:opacity-40">
              {prompt}
            </button>
          ))}
        </div>
      )}

      {typing && (
        <form onSubmit={submitTyped} className="relative z-10 mx-4 mb-3 flex items-center gap-2 rounded-full bg-white/10 py-1 pl-4 pr-1">
          <label htmlFor="live-text" className="sr-only">
            Gõ cho MIRA
          </label>
          <input id="live-text" autoFocus value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Gõ cho MIRA…" className="t-body h-11 min-w-0 flex-1 bg-transparent text-white placeholder:text-white/50" />
          <button type="submit" aria-label="Gửi" disabled={!draft.trim()} className="press inline-flex size-10 items-center justify-center rounded-full bg-white text-[#111116] disabled:opacity-40">
            <SendHorizontal size={18} />
          </button>
        </form>
      )}

      <footer className="relative z-10 flex items-center justify-center gap-5 px-6 pb-[calc(var(--safe-bottom)+24px)] pt-2">
        <ControlButton label={camera ? 'Tắt camera' : 'Bật camera'} active={!camera} onClick={() => void toggleCamera()}>
          {camera ? <Video size={26} /> : <VideoOff size={26} />}
        </ControlButton>
        <ControlButton label={state === 'muted' ? 'Bật micro' : 'Tắt micro'} active={state !== 'muted'} disabled={state === 'denied'} onClick={toggleMute}>
          {state === 'muted' ? <MicOff size={26} /> : <Mic size={26} />}
        </ControlButton>
        <ControlButton label={typing ? 'Ẩn bàn phím' : 'Gõ thay vì nói'} active={!typing} onClick={() => setTyping((value) => !value)}>
          <Keyboard size={26} />
        </ControlButton>
        <ControlButton label="Kết thúc Live" danger onClick={end}>
          <PhoneOff size={26} />
        </ControlButton>
      </footer>
    </div>
  )
}
