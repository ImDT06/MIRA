import { Check, ChevronRight, Monitor, Moon, Sun } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { Button } from '../../components/ui/Button'
import { Card, Segmented, SettingRow, Tag, Toggle } from '../../components/ui/Controls'
import { ConfirmDelete, Dialog } from '../../components/ui/Dialog'
import { Field, SelectField, TimeField } from '../../components/ui/Field'
import { Screen, SectionHeading } from '../../layout/Screen'
import { cn } from '../../lib/utils'
import { updateData, useAccount, useApp, useData } from '../../store/useApp'
import { toast } from '../../store/useToast'
import type { Personality, Proactive, Settings, ThemePref } from '../../store/types'
import { stopReply } from '../chat/engine'
import { deleteAllMemories, INTEREST_SOURCE, saveInterest } from '../memory/actions'

const PERSONALITIES: Array<{ value: Personality; hint: string }> = [
  { value: 'Vui vẻ', hint: 'Gần gũi, hào hứng như một người bạn.' },
  { value: 'Nhẹ nhàng', hint: 'Chậm rãi, lắng nghe, không thúc ép.' },
  { value: 'Thẳng thắn', hint: 'Ngắn gọn, đi thẳng vào việc cần làm.' },
]

const TIMEZONES = ['(GMT+7) Hà Nội', '(GMT+8) Singapore', '(GMT+9) Tokyo', '(GMT+0) London']

const setSetting = <K extends keyof Settings>(key: K, value: Settings[K]) =>
  updateData((data) => {
    data.settings[key] = value
  })

function AccountSection() {
  const account = useAccount()
  const updateProfile = useApp((state) => state.updateProfile)
  const memories = useData((data) => data.memories)
  const [name, setName] = useState(account?.name ?? '')
  const interests = account?.interests.trim()
  const interestSaved = memories.some((memory) => memory.source === INTEREST_SOURCE)
  const unchanged = name.trim() === account?.name

  return (
    <Card className="p-4">
      <form
        className="flex items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          if (!name.trim() || unchanged) return
          updateProfile({ name: name.trim() })
          toast('Đã lưu tên hiển thị')
        }}
      >
        <Field label="Tên hiển thị" className="min-w-0 flex-1" value={name} onChange={(event) => setName(event.target.value)} />
        {!unchanged && name.trim() && <Button type="submit">Lưu</Button>}
      </form>
      {!name.trim() && <p className="t-caption mt-1 text-text-secondary">Bạn cho mình biết tên để tiện xưng hô nhé.</p>}
      <p className="t-small mt-3 text-text-secondary">Email: {account?.email}</p>
      {interests && (
        <div className="mt-2 flex min-h-11 flex-wrap items-center justify-between gap-2">
          <p className="t-small">Sở thích: {interests}</p>
          {interestSaved ? (
            <Tag tone="success">
              <Check size={14} aria-hidden="true" />
              Đã ghi nhớ
            </Tag>
          ) : (
            <Button
              variant="text"
              small
              className="-mr-3"
              onClick={() => {
                saveInterest(interests)
                toast('Đã lưu vào Trí nhớ')
              }}
            >
              Lưu vào Trí nhớ
            </Button>
          )}
        </div>
      )}
      <SelectField label="Múi giờ" className="mt-2" options={TIMEZONES} value={useData((data) => data.settings.timezone)} onChange={(event) => setSetting('timezone', event.target.value)} />
    </Card>
  )
}

function PersonalitySection({ current }: { current: Personality }) {
  return (
    <div role="radiogroup" aria-label="Tính cách MIRA" className="flex flex-col gap-2">
      {PERSONALITIES.map(({ value, hint }) => {
        const selected = current === value
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => setSetting('personality', value)}
            className={cn('press flex min-h-14 items-center gap-3 rounded-card border px-4 py-3 text-left', selected ? 'border-transparent bg-accent-soft' : 'border-border-default bg-bg-surface hover:bg-accent-soft')}
          >
            <span className="min-w-0 flex-1">
              <span className="t-title block">{value}</span>
              <span className={cn('t-small block', !selected && 'text-text-secondary')}>{hint}</span>
            </span>
            {selected && <Check size={20} strokeWidth={2.5} className="shrink-0 text-accent" aria-hidden="true" />}
          </button>
        )
      })}
    </div>
  )
}

function DisplaySection({ settings }: { settings: Settings }) {
  const theme = useApp((state) => state.theme)
  const setTheme = useApp((state) => state.setTheme)
  return (
    <Card className="p-4">
      <p className="t-small mb-1.5 font-medium">Giao diện</p>
      <Segmented
        label="Giao diện"
        value={theme}
        onChange={(value) => setTheme(value as ThemePref)}
        options={[
          { value: 'light', label: 'Sáng', icon: <Sun size={16} /> },
          { value: 'dark', label: 'Tối', icon: <Moon size={16} /> },
          { value: 'system', label: 'Theo máy', icon: <Monitor size={16} /> },
        ]}
      />
      <SelectField label="Ngôn ngữ" className="mt-3" options={['Tiếng Việt']} value={settings.language} onChange={(event) => setSetting('language', event.target.value)} />
    </Card>
  )
}

function PrivacySection() {
  const memoryEnabled = useData((data) => data.memoryEnabled)
  const memoryCount = useData((data) => data.memories.length)
  const [confirming, setConfirming] = useState(false)
  return (
    <Card className="px-4 py-1">
      <div className="divide-y divide-border-default">
        <SettingRow title="Cho MIRA dùng trí nhớ" description="Khi tắt, MIRA không dùng và không đề xuất ghi nhớ thêm. Ký ức đã lưu vẫn được giữ.">
          <Toggle
            hideLabel
            label="Cho MIRA dùng trí nhớ"
            checked={memoryEnabled}
            onChange={(value) =>
              updateData((data) => {
                data.memoryEnabled = value
              })
            }
          />
        </SettingRow>
        <Link to="/me/connections" state={{ from: 'settings' }} className="flex min-h-14 items-center gap-2 hover:text-accent">
          <span className="t-title flex-1">Kết nối & quyền</span>
          <ChevronRight size={20} className="text-text-secondary" aria-hidden="true" />
        </Link>
        <div className="py-3">
          <Button variant="danger" small className="w-full" disabled={memoryCount === 0} onClick={() => setConfirming(true)}>
            Xóa toàn bộ trí nhớ
          </Button>
          {memoryCount === 0 && <p className="t-caption mt-1 text-center text-text-secondary">MIRA chưa nhớ điều gì nên không có gì để xóa.</p>}
        </div>
      </div>
      {confirming && (
        <ConfirmDelete
          title="Xóa toàn bộ trí nhớ?"
          confirmLabel={`Xóa ${memoryCount} mục`}
          onCancel={() => setConfirming(false)}
          onConfirm={() => {
            deleteAllMemories()
            setConfirming(false)
          }}
        >
          <p>MIRA sẽ quên {memoryCount} điều, kể cả những đề xuất đang chờ bạn quyết định.</p>
          <p className="t-small mt-2 text-text-secondary">Không thể hoàn tác.</p>
        </ConfirmDelete>
      )}
    </Card>
  )
}

function LogoutButton() {
  const logout = useApp((state) => state.logout)
  const [confirming, setConfirming] = useState(false)
  return (
    <>
      <Button variant="danger" className="mt-3" onClick={() => setConfirming(true)}>
        Đăng xuất
      </Button>
      {confirming && (
        <Dialog
          open
          onClose={() => setConfirming(false)}
          title="Đăng xuất?"
          footer={
            <>
              <Button variant="secondary" onClick={() => setConfirming(false)}>
                Hủy
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  stopReply()
                  logout()
                }}
              >
                Đăng xuất
              </Button>
            </>
          }
        >
          <p className="t-body">Dữ liệu của bạn vẫn được giữ cho lần đăng nhập sau.</p>
        </Dialog>
      )}
    </>
  )
}

const PROACTIVE_HINTS: Record<Proactive, string> = {
  Tắt: 'MIRA chỉ trả lời khi bạn nhắn.',
  'Chỉ việc gấp': 'MIRA chỉ nhắn khi hạn của việc quan trọng sát với lịch hẹn.',
  'Đầy đủ': 'MIRA nhắn cả khi có việc nên chuẩn bị trước hoặc đã quá hạn, nhiều nhất một tin mỗi giờ.',
}

function ProactiveSection({ settings }: { settings: Settings }) {
  return (
    <Card className="p-4">
      <p className="t-small mb-1.5 font-medium">MIRA chủ động nhắn trước</p>
      <Segmented
        label="MIRA chủ động nhắn trước"
        value={settings.proactive}
        onChange={(value) => setSetting('proactive', value as Proactive)}
        options={(Object.keys(PROACTIVE_HINTS) as Proactive[]).map((value) => ({ value, label: value }))}
      />
      <p className="t-small mt-2 text-text-secondary">{PROACTIVE_HINTS[settings.proactive]}</p>
      {settings.proactive !== 'Tắt' && (
        <div className="mt-3 grid grid-cols-2 gap-3">
          <TimeField label="Yên lặng từ" value={settings.quietFrom} onChange={(event) => setSetting('quietFrom', event.target.value)} />
          <TimeField label="Đến" value={settings.quietTo} onChange={(event) => setSetting('quietTo', event.target.value)} />
        </div>
      )}
    </Card>
  )
}

// S27
export function SettingsPage() {
  const settings = useData((data) => data.settings)
  return (
    <Screen title="Cài đặt" back="/me">
      <SectionHeading title="Tài khoản" />
      <AccountSection />
      <SectionHeading title="Tính cách MIRA" />
      <PersonalitySection current={settings.personality} />
      <SectionHeading title="Thông báo" />
      <Card className="px-4 py-1">
        <SettingRow title="Thông báo từ MIRA" description="Khi tắt, tự động hóa vẫn chạy và kết quả nằm trong Lịch sử chạy.">
          <Toggle hideLabel label="Thông báo từ MIRA" checked={settings.notifications} onChange={(value) => setSetting('notifications', value)} />
        </SettingRow>
      </Card>
      <ProactiveSection settings={settings} />
      <SectionHeading title="Hiển thị" />
      <DisplaySection settings={settings} />
      <SectionHeading title="Quyền riêng tư" />
      <PrivacySection />
      <LogoutButton />
    </Screen>
  )
}
