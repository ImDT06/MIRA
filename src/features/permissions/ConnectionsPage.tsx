import { Check, FileText, HardDrive } from 'lucide-react'
import { useState } from 'react'
import { useLocation } from 'react-router'
import { Button } from '../../components/ui/Button'
import { Card, SettingRow, Tag, Toggle } from '../../components/ui/Controls'
import { Dialog } from '../../components/ui/Dialog'
import { Screen, SectionHeading } from '../../layout/Screen'
import { useData } from '../../store/useApp'
import type { Permission } from '../../store/types'
import { disconnectGoogle, revokePermission } from './actions'
import { GrantDialog, PERMISSIONS } from './GrantDialog'

const SOON = [
  { name: 'Google Drive', icon: HardDrive },
  { name: 'Office365', icon: FileText },
]

// S23
export function ConnectionsPage() {
  const connections = useData((data) => data.connections)
  const fromSettings = (useLocation().state as { from?: string } | null)?.from === 'settings'
  const [granting, setGranting] = useState<Permission | 'all' | null>(null)
  const [revoking, setRevoking] = useState(false)

  return (
    <Screen title="Kết nối & quyền" back={fromSettings ? '/me/settings' : '/me'}>
      <p className="t-body text-text-secondary">MIRA chỉ dùng những quyền đang bật, và luôn hỏi bạn trước khi làm.</p>

      <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="t-title">Tài khoản Google</h2>
          {connections.google ? (
            <Tag tone="success">
              <Check size={14} aria-hidden="true" />
              Đã kết nối
            </Tag>
          ) : (
            <Tag>Chưa kết nối</Tag>
          )}
        </div>
        {connections.google ? (
          <>
            <div className="mt-2 divide-y divide-border-default border-y border-border-default">
              {(Object.keys(PERMISSIONS) as Permission[]).map((key) => (
                <SettingRow key={key} title={PERMISSIONS[key].name} description={PERMISSIONS[key].purpose}>
                  <Toggle hideLabel label={PERMISSIONS[key].name} checked={connections[key]} onChange={(checked) => (checked ? setGranting(key) : revokePermission(key))} />
                </SettingRow>
              ))}
            </div>
            <Button variant="danger" small className="mt-3 w-full" onClick={() => setRevoking(true)}>
              Thu hồi
            </Button>
          </>
        ) : (
          <>
            <p className="t-small mt-1 text-text-secondary">Kết nối để MIRA xem lịch, tạo sự kiện và gửi email khi bạn nhờ.</p>
            <Button className="mt-3 w-full" onClick={() => setGranting('all')}>
              Kết nối Google
            </Button>
          </>
        )}
      </Card>

      <SectionHeading title="Sắp có" />
      <Card className="px-4">
        <ul className="divide-y divide-border-default">
          {SOON.map(({ name, icon: Icon }) => (
            <li key={name} className="flex min-h-14 items-center gap-3 text-text-secondary">
              <Icon size={20} aria-hidden="true" />
              <span className="t-title flex-1">{name}</span>
              <span className="t-caption">Sắp có</span>
            </li>
          ))}
        </ul>
      </Card>

      {granting && <GrantDialog permission={granting} onGrant={() => setGranting(null)} onBack={() => setGranting(null)} />}
      {revoking && (
        <Dialog
          open
          onClose={() => setRevoking(false)}
          title="Thu hồi kết nối Google?"
          footer={
            <>
              <Button variant="secondary" onClick={() => setRevoking(false)}>
                Hủy
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  disconnectGoogle()
                  setRevoking(false)
                }}
              >
                Thu hồi
              </Button>
            </>
          }
        >
          <p className="t-body">MIRA sẽ không còn truy cập Google Calendar và Gmail. Dữ liệu trong MIRA vẫn được giữ, và bạn có thể kết nối lại bất cứ lúc nào.</p>
        </Dialog>
      )}
    </Screen>
  )
}
