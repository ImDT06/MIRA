import { GoogleGenAI } from '@google/genai'

// Chạy trên server (Vercel Function, hoặc middleware trong vite.config.ts khi dev) để key không xuống trình duyệt.
const MODEL = 'gemini-3.8-flash'
const MAX_MESSAGES = 20
const MAX_CHARS = 4000

const TONE = {
  'Vui vẻ': 'Giọng vui vẻ, gần gũi.',
  'Nhẹ nhàng': 'Giọng nhẹ nhàng, ấm áp.',
  'Thẳng thắn': 'Giọng thẳng thắn, đi vào việc ngay nhưng vẫn tử tế.',
}

const instruction = (personality) => `Bạn là MIRA, người bạn đồng hành AI nói tiếng Việt. Xưng "mình", gọi người dùng là "bạn". ${TONE[personality] ?? TONE['Nhẹ nhàng']}
Trả lời ngắn gọn, thường dưới 120 từ, trừ khi người dùng muốn chi tiết. Chỉ định dạng bằng **đậm**, danh sách "- " hoặc "1. "; không dùng bảng, khối mã hay liên kết.
Ở lượt này bạn chỉ trò chuyện: không tạo việc, đặt lịch, ghi chú, gửi email hay lưu ký ức được. Tuyệt đối không nói là đã làm những việc đó. Nếu người dùng cần, gợi ý họ nhắn theo mẫu như "Nhắc mình nộp báo cáo lúc 5 giờ chiều" hoặc "Đặt lịch họp nhóm thứ Sáu 9h".
Bạn không thấy danh sách việc, lịch hay ký ức của người dùng. Khi được hỏi, đừng đoán; gợi ý họ nhắn "Hôm nay có gì?".
Nếu người dùng có dấu hiệu muốn tự làm hại mình, hãy lắng nghe và khuyên họ liên hệ người thân tin cậy hoặc gọi 115 ngay.`

const fail = (status, error) => Response.json({ error }, { status })

// Chỉ nhận đúng dạng cần dùng và cắt bớt độ dài, vì ai có link web cũng gọi được đường dẫn này.
function toContents(messages) {
  if (!Array.isArray(messages)) return []
  const contents = messages
    .slice(-MAX_MESSAGES)
    .filter((message) => typeof message?.text === 'string' && message.text.trim())
    .map((message) => ({ role: message.role === 'mira' ? 'model' : 'user', parts: [{ text: message.text.slice(0, MAX_CHARS) }] }))
  // Gemini cần cuộc trò chuyện mở đầu bằng lượt của người dùng.
  const first = contents.findIndex((content) => content.role === 'user')
  return first < 0 ? [] : contents.slice(first)
}

export async function POST(request) {
  const apiKey = process.env.GEMINI_API_KEY?.trim()
  if (!apiKey) return fail(503, 'not-configured')

  const body = await request.json().catch(() => null)
  const contents = toContents(body?.messages)
  if (contents.at(-1)?.role !== 'user') return fail(400, 'bad-request')

  try {
    const result = await new GoogleGenAI({ apiKey }).models.generateContent({
      model: MODEL,
      contents,
      config: {
        systemInstruction: instruction(body.personality),
        // Gồm cả phần model suy nghĩ, nên để rộng hơn độ dài câu trả lời.
        maxOutputTokens: 2048,
        thinkingConfig: { thinkingLevel: 'LOW' },
      },
    })
    const text = result.text?.trim()
    return text ? Response.json({ text }) : fail(502, 'empty')
  } catch (error) {
    console.error('Gemini:', error?.status ?? '', error?.message ?? error)
    return fail(error?.status === 429 ? 429 : 502, 'gemini-failed')
  }
}
