import type { EmailCard } from '../../store/types'
import { ActionConfirm } from '../permissions/ActionConfirm'
import { describeEmail, executeEmail, patchCard, type MessageRef } from './actions'

// Bước xác nhận gửi email, dùng chung cho Trò chuyện và màn “MIRA đang làm”.
export function EmailConfirm({ card, target, onClose }: { card: EmailCard; target: MessageRef; onClose: () => void }) {
  return (
    <ActionConfirm
      summary={describeEmail(card)}
      onConfirm={() => {
        executeEmail(target)
        onClose()
      }}
      onCancel={() => {
        patchCard(target, 'email', (current) => {
          current.state = 'cancelled'
        })
        onClose()
      }}
    />
  )
}
