import { ArrowUp, Captions, CaptionsOff, ChevronDown, Keyboard, Mic, MicOff, RefreshCw, Video, VideoOff, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { cn, sleep } from '../../lib/utils'
import { getData, useDark } from '../../store/useApp'
import { isWaitingCard } from '../jobs/status'
import { Aurora } from './Aurora'
import { toast } from '../../store/useToast'
import { addLiveTurn, endLiveConversation, findConversation, liveUnderstands, recordLiveTurn, selectConversation, startLiveConversation } from '../chat/engine'
import { askGemini } from '../chat/gemini'
import type { Reply } from '../chat/script'
import { openGeminiLive, type GeminiLive } from './geminiLive'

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
const PROMPTS = ['Hôm nay có gì?', 'Nhắc mình nộp báo cáo lúc 5 giờ chiều', 'Ok', 'Đặt lịch họp nhóm thứ Sáu 9h', 'Mình thấy áp lực vì deadline quá']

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

// Câu MIRA nói ra cho một câu trả lời theo kịch bản; có thẻ đang chờ thì nhắc người dùng nói “ok”.
const spokenOf = ({ text, card }: Reply) =>
  card?.kind === 'task' || card?.kind === 'note'
    ? `Mình chuẩn bị ${card.kind === 'task' ? 'việc' : 'ghi chú'} “${card.title}” rồi. Bạn nói “ok” là mình làm ngay.`
    : plain(text) + (card && card.kind !== 'job' && isWaitingCard(card) && !/“ok”|đồng ý/.test(text) ? ' Bạn nói “ok” là mình làm ngay.' : '')

// Phụ đề chỉ giữ khoảng hai dòng cuối, như phụ đề trực tiếp, để mắt không phải dò lại từ đầu.
const tail = (text: string, words = 26) => {
  const parts = text.split(' ')
  return parts.length > words ? `…${parts.slice(-words).join(' ')}` : text
}

const clock = (seconds: number) => `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`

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
        'press inline-flex size-16 items-center justify-center rounded-full transition-colors duration-200 disabled:opacity-40',
        danger
          ? 'bg-[#e5484d] text-white hover:bg-[#d93d42]'
          : off
            ? 'bg-text-primary text-bg-default'
            : 'bg-[color-mix(in_oklab,var(--text-primary)_10%,transparent)] text-text-primary hover:bg-[color-mix(in_oklab,var(--text-primary)_16%,transparent)]',
      )}
    >
      {children}
    </button>
  )
}

// S28 Live: nói chuyện trực tiếp với MIRA qua Gemini Live. Lệnh (nhắc hẹn, việc, lịch…) vẫn do MIRA thực hiện và vẫn chờ xác nhận.
// Không dùng được Gemini thì quay về Web Speech API của trình duyệt với câu trả lời theo kịch bản.
export function LivePage() {
  const navigate = useNavigate()
  const from = (useLocation().state as { from?: string } | null)?.from ?? '/'
  const [state, setState] = useState<LiveState>('connecting')
  const levelRef = useRef(0)
  const dark = useDark()
  const [seconds, setSeconds] = useState(0)
  const [heard, setHeard] = useState('')
  const [said, setSaid] = useState('')
  const [captions, setCaptions] = useState(true)
  const [camera, setCamera] = useState(false)
  const [typing, setTyping] = useState(false)
  const [draft, setDraft] = useState('')
  // Nhận giọng nói cần dịch vụ của trình duyệt; lỗi mạng hay không hỗ trợ thì chuyển sang câu gợi ý và gõ.
  const [recFailed, setRecFailed] = useState(false)
  const [online, setOnline] = useState(false)
  const supported = online || (Boolean(getRecognition()) && !recFailed)

  const conversationId = useRef('')
  const stateRef = useRef<LiveState>('connecting')
  const recognition = useRef<Recognition | null>(null)
  const gemini = useRef<GeminiLive | null>(null)
  const micStream = useRef<MediaStream | null>(null)
  const camStream = useRef<MediaStream | null>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const audioCtx = useRef<AudioContext | null>(null)
  const frame = useRef(0)
  const ended = useRef(false)
  // Mỗi lần mở micro một số; lần cũ hoàn tất muộn (rời màn, hoặc React chạy effect hai lần khi dev) thì tự tắt micro.
  const session = useRef(0)
  const mutedRef = useRef(false)
  // Câu gõ trong lúc còn đang kết nối: giữ lại, nối xong thì gửi.
  const queued = useRef('')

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
      if (gemini.current) return gemini.current.sendText(clean)
      if (stateRef.current === 'connecting') {
        queued.current = clean
        return setHeard(clean)
      }
      const denied = stateRef.current === 'denied'
      recognition.current?.abort()
      setHeard(clean)
      setSaid('')
      go('thinking')
      const id = conversationId.current
      let spoken: string | null = null
      if (liveUnderstands(id, clean)) await sleep(700)
      else {
        const before = findConversation(getData(), id)?.messages ?? []
        spoken = await askGemini([...before, { id: '', role: 'user', text: clean, status: 'done' }], getData().settings.personality, new AbortController().signal).catch(() => null)
      }
      if (ended.current) return
      if (spoken) {
        recordLiveTurn(id, clean, spoken)
        spoken = plain(spoken)
      } else {
        const reply = addLiveTurn(id, clean)
        if (!reply) return
        spoken = spokenOf(reply)
      }
      const full = spoken
      go('speaking')
      const words = full.split(' ')
      const synth = window.speechSynthesis
      const voice = synth?.getVoices().find((item) => item.lang.toLowerCase().startsWith('vi'))
      // Máy không có giọng tiếng Việt thì chỉ hiện phụ đề, vì giọng tiếng Anh đọc tiếng Việt không nghe ra.
      if (voice) {
        const utterance = new SpeechSynthesisUtterance(full)
        utterance.lang = 'vi-VN'
        utterance.voice = voice
        utterance.rate = 1.05
        let shown = 0
        utterance.onboundary = (event) => {
          shown = full.slice(0, event.charIndex).split(' ').length
          setSaid(words.slice(0, shown + 1).join(' '))
        }
        await new Promise<void>((resolve) => {
          utterance.onend = () => resolve()
          utterance.onerror = () => resolve()
          synth.cancel()
          synth.speak(utterance)
          // Giọng đọc không khởi động được thì vẫn hiện phụ đề.
          setTimeout(() => {
            if (!synth.speaking) resolve()
          }, 2000)
        })
      }
      // Phụ đề chạy nốt nếu giọng đọc không báo từng từ.
      for (let index = 0; index <= words.length && !ended.current; index += 2) {
        setSaid(words.slice(0, index + 2).join(' '))
        if (voice) break
        await sleep(120)
      }
      setSaid(full)
      if (ended.current || stateRef.current !== 'speaking') return
      if (denied) go('denied')
      else listen()
    },
    [go, listen],
  )

  // Mở micro, đo âm lượng cho quả cầu, và bật nhận giọng nói nếu trình duyệt hỗ trợ.
  const connect = useCallback(async () => {
    const mine = ++session.current
    go('connecting')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
      if (mine !== session.current) return stream.getTracks().forEach((track) => track.stop())
      micStream.current = stream
      void audioCtx.current?.close().catch(() => undefined)
      cancelAnimationFrame(frame.current)
      const ctx = new AudioContext()
      audioCtx.current = ctx
      void ctx.resume()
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
        // Khi MIRA nói, dải sáng theo giọng của MIRA; giọng đọc của trình duyệt không đo được nên dùng một sóng nhẹ.
        const speaking = current !== 'speaking' ? 0 : gemini.current ? gemini.current.level() : 0.35 + Math.sin(performance.now() / 140) * 0.2
        const next = current === 'listening' ? Math.min(rms * 6, 1) : speaking
        last += (next - last) * 0.5
        levelRef.current = last
      }
      frame.current = requestAnimationFrame(tick)
    } catch {
      if (mine === session.current) go('denied')
      return
    }
    const id = conversationId.current
    const opened = performance.now()
    const live = await openGeminiLive(audioCtx.current, micStream.current, getData().settings.personality, {
      onHeard: setHeard,
      onSaid: setSaid,
      onState: (next) => {
        if (!ended.current && mine === session.current) go(next === 'idle' ? (mutedRef.current ? 'muted' : 'listening') : next)
      },
      onCommand: (command) => {
        if (!liveUnderstands(id, command)) return 'MIRA chưa có lệnh này. Hãy tự trả lời, hoặc hỏi lại cho rõ.'
        const reply = addLiveTurn(id, command)
        return reply ? spokenOf(reply) : 'Chưa làm được.'
      },
      onTurn: (userText, miraText, handled) => {
        if (!handled) recordLiveTurn(id, userText, miraText)
      },
      // Phiên Gemini có giới hạn thời gian; hết thì nối lại. Vừa mở đã đóng thì thôi, tránh nối lại mãi.
      onClose: () => {
        if (ended.current || mine !== session.current) return
        gemini.current = null
        micStream.current?.getTracks().forEach((track) => track.stop())
        if (performance.now() - opened > 15_000) void connect()
        else go('denied')
      },
    })
    if (mine !== session.current) return live?.close()
    gemini.current = live
    setOnline(Boolean(live))
    if (live) {
      live.setMuted(mutedRef.current)
      go(mutedRef.current ? 'muted' : 'listening')
      if (queued.current) live.sendText(queued.current)
      queued.current = ''
      return
    }
    // Trên điện thoại, micro chỉ phục vụ được một nơi: nhường cho bộ nhận giọng nói của trình duyệt.
    if (matchMedia('(pointer: coarse)').matches) micStream.current?.getTracks().forEach((track) => track.stop())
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
    if (mine !== session.current) return
    listen()
    if (queued.current) void handle(queued.current)
    queued.current = ''
  }, [go, handle, listen])

  useEffect(() => {
    document.title = 'Live · MIRA'
    ended.current = false
    conversationId.current = startLiveConversation()
    void connect()
    const timer = setInterval(() => setSeconds((value) => value + 1), 1000)
    return () => {
      ended.current = true
      session.current++
      clearInterval(timer)
      cancelAnimationFrame(frame.current)
      gemini.current?.close()
      gemini.current = null
      recognition.current?.abort()
      window.speechSynthesis?.cancel()
      micStream.current?.getTracks().forEach((track) => track.stop())
      camStream.current?.getTracks().forEach((track) => track.stop())
      void audioCtx.current?.close()
      // Chưa nói câu nào thì không để lại cuộc trò chuyện rỗng.
      endLiveConversation(conversationId.current)
    }
  }, [connect])

  const [leaving, setLeaving] = useState(false)
  const end = async () => {
    if (leaving) return
    ended.current = true
    gemini.current?.close()
    gemini.current = null
    window.speechSynthesis?.cancel()
    setLeaving(true)
    await sleep(220)
    const id = conversationId.current
    const kept = endLiveConversation(id)
    const hasCards = findConversation(getData(), id)?.messages.some((message) => isWaitingCard(message.card)) ?? false
    if (kept) {
      selectConversation(id)
      toast(hasCards ? 'Đã lưu bản ghi Live, có thẻ chờ bạn xác nhận' : 'Đã lưu bản ghi Live vào Trò chuyện')
      navigate(hasCards ? '/chat/thread' : from, { replace: true })
    } else {
      navigate(from, { replace: true })
    }
  }

  const toggleMute = () => {
    if (state === 'denied' || state === 'connecting') return
    const muted = !mutedRef.current
    mutedRef.current = muted
    gemini.current?.setMuted(muted)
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
    void audioCtx.current?.resume()
    if (state !== 'speaking') return
    if (gemini.current) return gemini.current.hush()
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
      <Aurora levelRef={levelRef} mood={state} dark={dark} />

      <header className="relative z-10 grid grid-cols-[1fr_auto_1fr] items-center px-3 pt-[calc(var(--safe-top)+8px)]">
        <button type="button" aria-label="Thu nhỏ và kết thúc Live" title="Kết thúc Live" onClick={() => void end()} className="press inline-flex size-11 items-center justify-center justify-self-start rounded-full text-text-secondary hover:bg-bg-muted hover:text-text-primary">
          <ChevronDown size={26} />
        </button>
        <span className="t-small inline-flex items-center gap-2 rounded-full bg-[color-mix(in_oklab,var(--text-primary)_7%,transparent)] px-3 py-1 font-medium">
          <span className={cn('size-1.5 rounded-full', state === 'muted' || state === 'denied' ? 'bg-text-secondary' : 'animate-pulse bg-[#e5484d]')} aria-hidden="true" />
          Live
          <span className="font-normal tabular-nums text-text-secondary">{clock(seconds)}</span>
        </span>
        <div className="flex justify-self-end">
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

      {/* Chạm vào vùng giữa khi MIRA đang nói để ngắt lời. */}
      <main onClick={interrupt} className="relative z-10 flex min-h-0 flex-1 flex-col items-center px-6 pt-[14vh] md:pt-[18vh]">
        <p role="status" aria-live="polite" className="t-small font-medium text-text-secondary">
          {STATE_LABEL[state]}
          {state === 'speaking' && <span className="sr-only">. Chạm để ngắt lời.</span>}
        </p>
        <div className="mt-5 flex w-full max-w-xl flex-col items-center text-center" aria-live="polite">
          {state === 'denied' ? (
            <div className="flex flex-col items-center gap-4">
              <p className="t-h2 font-medium">Bật quyền micro để MIRA nghe được bạn.</p>
              <div className="flex gap-2">
                <button type="button" onClick={() => void connect()} className="t-small press inline-flex h-11 items-center gap-1.5 rounded-full bg-text-primary px-5 font-medium text-bg-default">
                  <RefreshCw size={16} aria-hidden="true" />
                  Thử lại
                </button>
                <button type="button" onClick={() => setTyping(true)} className="t-small press inline-flex h-11 items-center gap-1.5 rounded-full bg-bg-muted px-5 font-medium">
                  <Keyboard size={16} aria-hidden="true" />
                  Gõ thay
                </button>
              </div>
            </div>
          ) : captions ? (
            <>
              {heard && <p className="t-body line-clamp-2 text-text-secondary">{heard}</p>}
              {said ? (
                <p className="t-speech mt-3">{tail(said)}</p>
              ) : (
                !heard &&
                state === 'listening' && (
                  <>
                    <p className="t-speech text-text-secondary/80">Mình đang nghe, bạn cứ nói</p>
                    {online && <p className="t-small mt-3 text-text-secondary">Giọng nói được gửi tới Gemini để trả lời</p>}
                  </>
                )
              )}
            </>
          ) : null}
        </div>
      </main>

      {!supported && state !== 'denied' && !typing && (
        <div className="relative z-10 mx-auto flex max-w-full gap-2 overflow-x-auto px-4 pb-4 [scrollbar-width:none]">
          {PROMPTS.map((prompt) => (
            <button key={prompt} type="button" onClick={() => void handle(prompt)} disabled={state === 'thinking' || state === 'speaking'} className="t-small press shrink-0 rounded-full bg-[color-mix(in_oklab,var(--text-primary)_8%,transparent)] px-4 py-2 hover:bg-[color-mix(in_oklab,var(--text-primary)_14%,transparent)] disabled:opacity-40">
              {prompt}
            </button>
          ))}
        </div>
      )}

      {typing && (
        <form onSubmit={submitTyped} className="live-pop relative z-10 mx-auto mb-4 flex w-[calc(100%-2rem)] max-w-md items-center gap-2 rounded-full bg-[color-mix(in_oklab,var(--bg-surface)_92%,transparent)] py-1 pl-4 pr-1 shadow-float">
          <label htmlFor="live-text" className="sr-only">
            Gõ cho MIRA
          </label>
          <input id="live-text" autoFocus value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Gõ cho MIRA…" className="t-body h-10 min-w-0 flex-1 bg-transparent placeholder:text-text-secondary" />
          <button type="submit" aria-label="Gửi" disabled={!draft.trim()} className="press inline-flex size-10 items-center justify-center rounded-full bg-primary text-on-primary disabled:opacity-40">
            <ArrowUp size={18} />
          </button>
        </form>
      )}

      <footer className="relative z-10 flex items-center justify-center gap-5 px-6 pb-[calc(var(--safe-bottom)+clamp(40px,9dvh,88px))] pt-2">
        <ControlButton label={camera ? 'Tắt camera' : 'Bật camera'} off={camera} onClick={() => void toggleCamera()}>
          {camera ? <Video size={24} /> : <VideoOff size={24} />}
        </ControlButton>
        <ControlButton label={state === 'muted' ? 'Bật micro' : 'Tắt micro'} off={state === 'muted'} disabled={state === 'denied'} onClick={toggleMute}>
          {state === 'muted' ? <MicOff size={24} /> : <Mic size={24} />}
        </ControlButton>
        <ControlButton label="Kết thúc Live" danger onClick={() => void end()}>
          <X size={26} strokeWidth={2.5} />
        </ControlButton>
      </footer>
    </div>
  )
}
