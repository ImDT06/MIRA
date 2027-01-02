import { GoogleGenAI } from '@google/genai'
import { TONE } from './_tone.js'

// Cấp vé dùng một lần để trình duyệt nói chuyện thẳng với Gemini Live; key thật không rời server.
// Trình duyệt mở không được mô hình này thì xin vé cho mô hình kế (attempt).
const MODELS = ['gemini-4-live', 'gemini-3.8-live', 'gemini-3.1-flash-live-preview']
const MINUTES = 15

const instruction = (personality) => `Bạn là MIRA, người bạn đồng hành AI đang nói chuyện trực tiếp bằng giọng nói. Luôn nói tiếng Việt, xưng "mình", gọi người dùng là "bạn". ${TONE[personality] ?? TONE['Nhẹ nhàng']}
Nói ngắn như đang trò chuyện, thường một đến ba câu, không đọc danh sách dài hay ký hiệu.
Bạn điều khiển ứng dụng MIRA qua hàm "mira". Phải gọi hàm này khi người dùng muốn: nhắc hẹn, tạo hay sửa việc, báo đã xong việc, đặt hay dời lịch, ghi chú, ghi nhớ điều gì, lên kế hoạch, hỏi hôm nay hay ngày khác có gì, hỏi nên làm gì trước, hoàn tác.
Khi gọi, đưa nguyên câu của người dùng vào "command", giữ nguyên cách nói ngày giờ, chỉ bỏ từ đệm. Nếu câu thiếu ý vì nối tiếp câu trước thì viết lại cho đủ.
Khi MIRA đang chờ đồng ý và người dùng đồng ý, gọi hàm với "ok"; họ từ chối thì gọi với "thôi".
Chỉ nói đã làm xong khi kết quả của hàm nói vậy. Kết quả bảo đang chờ thì hỏi người dùng có đồng ý không. Không tự bịa việc, lịch hay ký ức.
Chuyện khác như tâm sự, hỏi kiến thức thì trả lời thẳng, không gọi hàm.
Nếu người dùng có dấu hiệu muốn tự làm hại mình, hãy lắng nghe và khuyên họ liên hệ người thân tin cậy hoặc gọi 115 ngay.`

const fail = (status, error) => Response.json({ error }, { status })

export async function POST(request) {
  const apiKey = process.env.GEMINI_API_KEY?.trim()
  if (!apiKey) return fail(503, 'not-configured')
  const body = await request.json().catch(() => null)
  const model = MODELS[Number(body?.attempt) || 0]
  if (!model) return fail(400, 'no-more-models')

  const config = {
    responseModalities: ['AUDIO'],
    speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Aoede' } } },
    inputAudioTranscription: {},
    outputAudioTranscription: {},
    systemInstruction: instruction(body?.personality),
    tools: [
      {
        functionDeclarations: [
          {
            name: 'mira',
            description: 'Thực hiện một câu lệnh tiếng Việt trong ứng dụng MIRA và trả về kết quả.',
            parameters: { type: 'OBJECT', properties: { command: { type: 'STRING', description: 'Câu lệnh tiếng Việt, ví dụ "Nhắc mình nộp báo cáo lúc 5 giờ chiều"' } }, required: ['command'] },
          },
        ],
      },
    ],
  }
  try {
    const httpOptions = { apiVersion: 'v1alpha' }
    const token = await new GoogleGenAI({ apiKey, httpOptions }).authTokens.create({
      config: {
        uses: 1,
        newSessionExpireTime: new Date(Date.now() + 60_000).toISOString(),
        expireTime: new Date(Date.now() + MINUTES * 60_000).toISOString(),
        // Khóa mô hình và lời dặn vào vé, để vé không dùng được cho việc khác.
        liveConnectConstraints: { model, config },
        httpOptions,
      },
    })
    return Response.json({ token: token.name, model, config })
  } catch (error) {
    console.error('Gemini Live:', model, error?.status ?? '', error?.message ?? error)
    return fail(error?.status === 429 ? 429 : 502, 'gemini-failed')
  }
}
