import type { Message, Personality } from '../../store/types'

const TIMEOUT = 30_000

// Hỏi Gemini qua /api/chat. Trả về null khi server chưa có key, để MIRA dùng câu trả lời mẫu; lỗi khác thì ném ra.
export async function askGemini(messages: Message[], personality: Personality, signal: AbortSignal): Promise<string | null> {
  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ personality, messages: messages.slice(-20).map(({ role, text }) => ({ role, text })) }),
    signal: AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT)]),
  })
  // 404, 405: bản chạy không kèm server, ví dụ “vite preview”.
  if ([404, 405, 503].includes(response.status)) return null
  if (!response.ok) throw new Error(`/api/chat ${response.status}`)
  const { text } = (await response.json()) as { text: string }
  return text
}
