import { Clock } from 'lucide-react'
import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Tag } from '../../components/ui/Controls'
import { Dialog } from '../../components/ui/Dialog'
import { sleep } from '../../lib/utils'
import { useData } from '../../store/useApp'
import type { Permission } from '../../store/types'
import { GrantDialog, PERMISSIONS } from './GrantDialog'

export interface ActionSummary {
  title: string
  rows: Array<{ label: string; value: string }>
  permission: Permission
  confirmLabel: string
}

interface ActionConfirmProps {
  summary: ActionSummary
  onConfirm: () => void
  onCancel: () => void
}

// S09: chỉ mở khi gửi email, vì không hoàn tác được; thiếu quyền thì dẫn tới S24 rồi quay lại đây.
export function ActionConfirm({ summary, onConfirm, onCancel }: ActionConfirmProps) {
  const connections = useData((data) => data.connections)
  const [granting, setGranting] = useState(false)
  const [loading, setLoading] = useState(false)

  if (granting) {
    return <GrantDialog permission={summary.permission} onGrant={() => setGranting(false)} onBack={() => setGranting(false)} />
  }

  const missing = !connections[summary.permission]

  const confirm = async () => {
    setLoading(true)
    await sleep(700)
    setLoading(false)
    onConfirm()
  }

  return (
    <Dialog
      open
      onClose={onCancel}
      title={missing ? PERMISSIONS[summary.permission].missing : summary.title}
      footer={
        <>
          <Button variant="secondary" onClick={onCancel} disabled={loading}>
            Hủy
          </Button>
          {missing ? (
            <Button onClick={() => setGranting(true)}>Cấp quyền</Button>
          ) : (
            <Button loading={loading} onClick={confirm}>
              {summary.confirmLabel}
            </Button>
          )}
        </>
      }
    >
      <Tag tone="warning">
        <Clock size={14} aria-hidden="true" />
        Đang chờ xác nhận
      </Tag>
      <dl className="mt-3 divide-y divide-border-divider">
        {summary.rows.map(({ label, value }) => (
          <div key={label} className="flex gap-3 py-2">
            <dt className="t-small w-24 shrink-0 text-text-secondary">{label}</dt>
            <dd className="t-small min-w-0 flex-1 whitespace-pre-line break-words">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="t-small mt-3 font-medium">{missing ? 'Bạn cấp quyền xong, mình sẽ hỏi lại lần nữa trước khi gửi.' : 'Không thể hoàn tác sau khi gửi.'}</p>
    </Dialog>
  )
}
