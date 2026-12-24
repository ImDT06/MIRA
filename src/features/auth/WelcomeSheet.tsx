import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Chip, SettingRow, Toggle } from '../../components/ui/Controls'
import { Dialog } from '../../components/ui/Dialog'
import { useAccount, useApp, useData } from '../../store/useApp'
import { setWorkflowEnabled } from '../automation/AutomationPages'
import { scheduleLabel } from '../automation/run'
import { saveInterest } from '../memory/actions'

// S05: hỏi trước khi ghi nhớ sở thích và giới thiệu hai mẫu tự động hóa đang bật sẵn.
export function WelcomeSheet() {
  const account = useAccount()
  const updateProfile = useApp((state) => state.updateProfile)
  const workflows = useData((data) => data.workflows)
  // Im lặng không tính là đồng ý, nên lúc đầu chưa chọn gì.
  const [remember, setRemember] = useState<boolean | null>(null)
  if (!account) return null
  const interests = account.interests.trim()

  const start = () => {
    if (remember) saveInterest(interests)
    updateProfile({ welcomed: true })
  }

  return (
    <Dialog open onClose={() => updateProfile({ welcomed: true })} title="Chào mừng" footer={<Button onClick={start}>Bắt đầu</Button>}>
      <p className="t-display">Chào {account.name}, mình là MIRA</p>
      <p className="t-body mt-1 text-text-secondary">Hiểu bạn trước, giúp bạn sau.</p>

      {interests && (
        <section aria-labelledby="interest-heading" className="mt-4 rounded-card border border-dashed border-accent bg-accent-soft p-4">
          <h2 id="interest-heading" className="t-title">
            Bạn có muốn mình nhớ sở thích “{interests}” không?
          </h2>
          <p className="t-small mt-1">Để MIRA gợi ý gần với bạn hơn. Bạn sửa hoặc xóa lúc nào cũng được.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Chip selected={remember === true} onClick={() => setRemember(true)}>
              Nhớ giúp mình
            </Chip>
            <Chip selected={remember === false} onClick={() => setRemember(false)}>
              Không cần
            </Chip>
          </div>
        </section>
      )}

      <h2 className="t-h2 mt-6">Hai việc mình làm sẵn cho bạn</h2>
      <p className="t-small mt-1 text-text-secondary">MIRA chỉ đọc và tóm tắt, không tự thay đổi gì.</p>
      <div className="divide-y divide-border-default">
        {workflows
          .filter((workflow) => workflow.id !== 'weekly')
          .map((workflow) => (
            <SettingRow key={workflow.id} title={workflow.title} description={`${scheduleLabel(workflow)}. ${workflow.description}`}>
              <Toggle hideLabel label={workflow.title} checked={workflow.enabled} onChange={(enabled) => setWorkflowEnabled(workflow.id, enabled)} />
            </SettingRow>
          ))}
      </div>
    </Dialog>
  )
}
