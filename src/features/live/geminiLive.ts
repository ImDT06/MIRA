import type { LiveConnectConfig, LiveServerMessage, Session } from '@google/genai'
import type { Personality } from '../../store/types'

// Nói chuyện trực tiếp với Gemini Live: gửi tiếng từ micro, nhận giọng nói và phụ đề của cả hai bên.
// Không dùng nhận giọng nói của trình duyệt nên chạy được cả ở nơi không có Web Speech API.

const INPUT_RATE = 16_000
const OUTPUT_RATE = 24_000
const MAX_MODELS = 3
const CONNECT_TIMEOUT = 8000

interface Handlers {
  onHeard: (text: string) => void
  onSaid: (text: string) => void
  onState: (state: 'thinking' | 'speaking' | 'idle') => void
  // Chạy một câu lệnh của MIRA, trả về kết quả để Gemini nói lại.
  onCommand: (command: string) => string
  // Hết một lượt nói. handled: lượt này đã chạy lệnh nên bản ghi đã có.
  onTurn: (heard: string, said: string, handled: boolean) => void
  onClose: () => void
}

export interface GeminiLive {
  sendText: (text: string) => void
  setMuted: (muted: boolean) => void
  // Ngắt lời: im ngay và bỏ phần còn lại của câu đang nói.
  hush: () => void
  level: () => number
  close: () => void
}

// Chạy trên luồng âm thanh: hạ tần số về 16 kHz và gom mỗi 100 ms một gói.
const WORKLET = `registerProcessor('mira-mic', class extends AudioWorkletProcessor {
  constructor() { super(); this.out = new Int16Array(1600); this.n = 0; this.sum = 0; this.count = 0; this.pos = 0; this.step = ${INPUT_RATE} / sampleRate }
  process(inputs) {
    const input = inputs[0][0]
    if (!input) return true
    for (const value of input) {
      this.sum += value; this.count++; this.pos += this.step
      if (this.pos < 1) continue
      this.pos -= 1
      this.out[this.n++] = Math.max(-1, Math.min(1, this.sum / this.count)) * 32767
      this.sum = 0; this.count = 0
      if (this.n === this.out.length) { this.port.postMessage(this.out.slice()); this.n = 0 }
    }
    return true
  }
})`

const toBase64 = (pcm: Int16Array) => {
  let binary = ''
  for (const byte of new Uint8Array(pcm.buffer)) binary += String.fromCharCode(byte)
  return btoa(binary)
}

const toFloats = (base64: string) => {
  const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0))
  const pcm = new Int16Array(bytes.buffer, 0, bytes.length >> 1)
  return Float32Array.from(pcm, (value) => value / 32768)
}

// Trả về null khi không dùng được Gemini (thiếu key, hết lượt, mất mạng), để Live quay về cách của trình duyệt.
export async function openGeminiLive(ctx: AudioContext, stream: MediaStream, personality: Personality, on: Handlers): Promise<GeminiLive | null> {
  // Tải thư viện song song với xin vé để nối nhanh hơn.
  const library = import('@google/genai')
  library.catch(() => undefined)
  for (let attempt = 0; attempt < MAX_MODELS; attempt++) {
    try {
      const response = await fetch('/api/live', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ personality, attempt }),
        signal: AbortSignal.timeout(CONNECT_TIMEOUT),
      })
      if ([404, 405, 503].includes(response.status)) return null
      if (!response.ok) continue
      const ticket = (await response.json()) as { token: string; model: string; config: LiveConnectConfig }
      const { GoogleGenAI } = await library
      return await start(new GoogleGenAI({ apiKey: ticket.token, httpOptions: { apiVersion: 'v1alpha' } }), ticket, ctx, stream, on)
    } catch (error) {
      console.warn('Gemini Live:', error)
    }
  }
  return null
}

async function start(ai: InstanceType<typeof import('@google/genai').GoogleGenAI>, { model, config }: { model: string; config: LiveConnectConfig }, ctx: AudioContext, stream: MediaStream, on: Handlers): Promise<GeminiLive> {
  let session: Session | null = null
  let closed = false
  let muted = false

  // Phát giọng nói: xếp các đoạn nối đuôi nhau.
  const speaker = ctx.createAnalyser()
  speaker.fftSize = 512
  speaker.connect(ctx.destination)
  const wave = new Uint8Array(speaker.fftSize)
  const playing = new Set<AudioBufferSourceNode>()
  let playAt = 0
  // Đã ngắt lời thì bỏ các đoạn đến muộn của lượt cũ.
  let dropping = false
  let complete = true

  const silence = () => {
    for (const source of playing) {
      source.onended = null
      source.stop()
    }
    playing.clear()
    playAt = 0
  }
  const rest = () => {
    if (complete && playing.size === 0) on.onState('idle')
  }
  const play = (data: string) => {
    const floats = toFloats(data)
    if (!floats.length) return
    const buffer = ctx.createBuffer(1, floats.length, OUTPUT_RATE)
    buffer.copyToChannel(floats, 0)
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.connect(speaker)
    playAt = Math.max(playAt, ctx.currentTime + 0.06)
    source.start(playAt)
    playAt += buffer.duration
    playing.add(source)
    source.onended = () => {
      playing.delete(source)
      rest()
    }
    on.onState('speaking')
  }

  let heard = ''
  let said = ''
  // Chữ nghe được trong lúc MIRA đang nói: có thể là phần đuôi của câu cũ, hoặc câu mới đang chen ngang.
  let late = ''
  let handled = false
  // Đã chạy lệnh, đang chờ Gemini nói kết quả. Gemini báo hết lượt cả ở giữa hai bước này nên phải bỏ qua lần đó.
  let awaiting = 0
  const answered = () => {
    clearTimeout(awaiting)
    awaiting = 0
  }
  // Giữ phụ đề của lượt vừa xong trên màn tới khi có lượt mới.
  const flush = (next = '') => {
    if (heard.trim() || said.trim()) on.onTurn(heard.trim(), said.trim(), handled)
    heard = next
    said = ''
    late = ''
    handled = false
    if (next) on.onHeard(next.trim())
  }

  const receive = (message: LiveServerMessage) => {
    for (const call of message.toolCall?.functionCalls ?? []) {
      on.onState('thinking')
      const result = on.onCommand(String(call.args?.command ?? ''))
      handled = true
      clearTimeout(awaiting)
      awaiting = window.setTimeout(() => {
        awaiting = 0
        flush()
        rest()
      }, 8000)
      session?.sendToolResponse({ functionResponses: [{ id: call.id, name: call.name, response: { result } }] })
    }
    const content = message.serverContent
    if (!content) return
    const input = content.inputTranscription?.text
    if (input) {
      if (said) late += input
      else {
        if (!heard) on.onSaid('')
        heard += input
        on.onHeard(heard.trim())
      }
    }
    if (content.interrupted) {
      answered()
      silence()
      complete = true
      dropping = false
      flush(late)
      on.onSaid('')
      rest()
    }
    if (!dropping) {
      for (const part of content.modelTurn?.parts ?? []) {
        if (!part.inlineData?.data) continue
        complete = false
        answered()
        play(part.inlineData.data)
      }
      const output = content.outputTranscription?.text
      if (output) {
        said += output
        on.onSaid(said.trim())
      }
    }
    if (content.turnComplete && !awaiting) {
      complete = true
      dropping = false
      heard += late
      flush()
      rest()
    }
  }

  const connecting = ai.live.connect({
    model,
    config,
    callbacks: {
      onmessage: receive,
      onerror: (event) => console.warn('Gemini Live:', event.message),
      onclose: () => {
        if (closed || !session) return
        api.close()
        on.onClose()
      },
    },
  })
  let timer = 0
  session = await Promise.race([
    connecting,
    new Promise<never>((_, reject) => {
      timer = window.setTimeout(() => reject(new Error('timeout')), CONNECT_TIMEOUT)
    }),
  ]).catch((error) => {
    connecting.then((late) => late.close()).catch(() => undefined)
    throw error
  })
  clearTimeout(timer)

  const url = URL.createObjectURL(new Blob([WORKLET], { type: 'text/javascript' }))
  const source = ctx.createMediaStreamSource(stream)
  let mic: AudioWorkletNode | null = null

  const api: GeminiLive = {
    sendText: (text) => {
      silence()
      flush(text)
      on.onSaid('')
      on.onState('thinking')
      session?.sendRealtimeInput({ text })
    },
    setMuted: (value) => {
      muted = value
      if (muted) {
        session?.sendRealtimeInput({ audioStreamEnd: true })
        api.hush()
      }
    },
    hush: () => {
      dropping = !complete
      silence()
      on.onState('idle')
    },
    level: () => {
      speaker.getByteTimeDomainData(wave)
      let sum = 0
      for (const value of wave) sum += ((value - 128) / 128) ** 2
      return Math.min(Math.sqrt(sum / wave.length) * 5, 1)
    },
    close: () => {
      if (closed) return
      closed = true
      answered()
      silence()
      flush()
      if (mic) mic.port.onmessage = null
      source.disconnect()
      session?.close()
    },
  }

  try {
    await ctx.audioWorklet.addModule(url)
    mic = new AudioWorkletNode(ctx, 'mira-mic', { numberOfOutputs: 0 })
    mic.port.onmessage = ({ data }: MessageEvent<Int16Array>) => {
      if (!muted && !closed) session?.sendRealtimeInput({ audio: { data: toBase64(data), mimeType: `audio/pcm;rate=${INPUT_RATE}` } })
    }
    source.connect(mic)
  } catch (error) {
    api.close()
    throw error
  } finally {
    URL.revokeObjectURL(url)
  }
  return api
}
