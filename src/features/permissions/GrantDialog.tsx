import { CalendarDays, Mail, ShieldCheck, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Tag } from '../../components/ui/Controls'
import { Dialog } from '../../components/ui/Dialog'
import { cn, sleep } from '../../lib/utils'
import type { Permission } from '../../store/types'
import { grantPermission } from './actions'

export const PERMISSIONS: Record<Permission, { name: string; purpose: string; missing: string; icon: LucideIcon }> = {
  calendar: { name: 'Google Calendar', purpose: 'Xem lịch để tìm khung trống, và tạo sự kiện sau khi bạn xác nhận.', missing: 'MIRA chưa có quyền Calendar', icon: CalendarDays },
  gmail: { name: 'Gmail', purpose: 'Gửi email thay bạn, sau khi bạn xem và xác nhận từng thư.', missing: 'MIRA chưa có quyền Gmail', icon: Mail },
}

// S24: liệt kê từng quyền và mục đích trước khi cấp; từ chối thì giữ nguyên trạng thái chưa kết nối.
export function GrantDialog({ permission, onGrant, onBack }: { permission: Permission | 'all'; onGrant: () => void; onBack: () => void }) {
  const [loading, setLoading] = useState(false)
  const keys = Object.keys(PERMISSIONS) as Permission[]
  return (
    <Dialog
      open
      variant="page"
      onClose={onBack}
      title={permission === 'all' ? 'Kết nối tài khoản Google' : `Cho MIRA dùng ${PERMISSIONS[permission].name}`}
      footer={
        <div className="flex flex-col gap-2">
          <Button
            loading={loading}
            onClick={async () => {
              setLoading(true)
              await sleep(700)
              grantPermission(permission)
              onGrant()
            }}
          >
            {permission === 'all' ? 'Kết nối' : 'Cấp quyền'}
          </Button>
          <Button variant="text" disabled={loading} onClick={onBack}>
            Không phải bây giờ
          </Button>
        </div>
      }
    >
      <p className="t-body text-text-secondary">{permission === 'all' ? 'MIRA xin hai quyền dưới đây. Bạn tắt riêng từng quyền lúc nào cũng được.' : 'MIRA chỉ xin đúng quyền cần cho việc bạn vừa nhờ.'}</p>
      <ul className="mt-4 flex flex-col gap-3">
        {keys.map((key) => {
          const { name, purpose, icon: Icon } = PERMISSIONS[key]
          const requested = permission === 'all' || key === permission
          return (
            <li key={key} className={cn('flex items-start gap-3 rounded-card border p-4', requested ? 'border-transparent bg-accent-soft' : 'border-border-default')}>
              <Icon size={22} className="mt-0.5 shrink-0" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="t-title">{name}</p>
                <p className="t-small text-text-secondary">{purpose}</p>
              </div>
              {!requested && <Tag>Không xin lần này</Tag>}
            </li>
          )
        })}
      </ul>
      <p className="t-small mt-4 flex items-start gap-2">
        <ShieldCheck size={20} className="shrink-0 text-accent" aria-hidden="true" />
        MIRA luôn hỏi trước khi làm. Bạn thu hồi quyền bất cứ lúc nào trong Tôi, mục Kết nối & quyền.
      </p>
    </Dialog>
  )
}
