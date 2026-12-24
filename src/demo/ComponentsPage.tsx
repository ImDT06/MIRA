import { CalendarDays, ListChecks, Plus } from 'lucide-react'
import { useState } from 'react'
import { Button } from '../components/ui/Button'
import { Card, Checkbox, Chip, Segmented, Tag, Toggle } from '../components/ui/Controls'
import { Dialog } from '../components/ui/Dialog'
import { Field, PasswordField, TextareaField } from '../components/ui/Field'
import { StateCard } from '../features/chat/Cards'
import { Screen } from '../layout/Screen'
import { toast } from '../store/useToast'

// Trang đối chiếu các thành phần trong D2, mở từ bảng điều khiển demo.
export function ComponentsPage() {
  const [toggle, setToggle] = useState(true)
  const [check, setCheck] = useState(true)
  const [chip, setChip] = useState('Tất cả')
  const [tab, setTab] = useState('tasks')
  const [dialog, setDialog] = useState(false)

  return (
    <Screen title="Thành phần giao diện" back="/me" wide>
      <Card className="grid gap-3 p-4 md:grid-cols-3">
        <h2 className="t-h2 md:col-span-3">Ba trạng thái nội dung</h2>
        <StateCard state="proposal" overline="Đề xuất ghi nhớ" title="Đề xuất, chưa lưu" />
        <StateCard state="pending" overline="Xem trước" title="Đang chờ xác nhận" />
        <StateCard state="done" overline="Đã thực hiện" title="Đã thực hiện" />
      </Card>
      <Card className="p-4">
        <h2 className="t-h2">Nút</h2>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button>
            <Plus size={20} />
            Nút chính
          </Button>
          <Button variant="secondary">Nút phụ</Button>
          <Button variant="text">Nút chữ</Button>
          <Button variant="danger">Xóa</Button>
          <Button small>Nút nhỏ</Button>
          <Button disabled>Vô hiệu</Button>
          <Button loading>Đang tải</Button>
        </div>
      </Card>
      <Card className="grid gap-4 p-4 md:grid-cols-2">
        <h2 className="t-h2 md:col-span-2">Ô nhập</h2>
        <Field label="Bình thường" placeholder="Chữ gợi ý" />
        <Field label="Lỗi" defaultValue="abc" error="Email chưa đúng dạng. Ví dụ: ten@email.com" />
        <Field label="Vô hiệu" defaultValue="Không sửa được" disabled />
        <PasswordField label="Mật khẩu" defaultValue="mira1234" />
        <TextareaField label="Nhiều dòng" className="md:col-span-2" placeholder="Chữ gợi ý" />
      </Card>
      <Card className="p-4">
        <h2 className="t-h2">Chip, nhãn, công tắc, ô tích</h2>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {['Tất cả', 'Cần làm', 'Đã xong'].map((option) => (
            <Chip key={option} selected={chip === option} onClick={() => setChip(option)}>
              {option}
            </Chip>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Tag tone="success">Đã lưu</Tag>
          <Tag tone="warning">Đang chờ xác nhận</Tag>
          <Tag tone="danger">Lỗi</Tag>
          <Tag tone="accent">MIRA tạo</Tag>
          <Tag>Chưa kết nối</Tag>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-6">
          <Toggle label="Công tắc" checked={toggle} onChange={setToggle} />
          <Toggle label="Vô hiệu" checked={false} onChange={() => undefined} disabled />
          <Checkbox label="Ô tích" checked={check} onChange={setCheck} />
        </div>
      </Card>
      <Card className="p-4">
        <h2 className="t-h2">Thanh tab, hộp thoại, thông báo nhanh</h2>
        <div className="mt-3">
          <Segmented
            label="Ví dụ thanh tab"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'tasks', label: 'Việc', icon: <ListChecks size={20} /> },
              { value: 'calendar', label: 'Lịch', icon: <CalendarDays size={20} /> },
            ]}
          />
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => setDialog(true)}>
            Mở hộp thoại
          </Button>
          <Button variant="secondary" onClick={() => toast('Đã lưu thay đổi')}>
            Thông báo nhanh
          </Button>
          <Button variant="secondary" onClick={() => toast('Đã tạo 3 sự kiện', () => undefined)}>
            Có nút Hoàn tác
          </Button>
        </div>
      </Card>
      <Dialog
        open={dialog}
        onClose={() => setDialog(false)}
        title="Tiêu đề hộp thoại"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDialog(false)}>
              Hủy
            </Button>
            <Button onClick={() => setDialog(false)}>Xác nhận</Button>
          </>
        }
      >
        <p className="t-body">Đóng bằng nút Hủy, phím Esc hoặc bấm ra ngoài.</p>
      </Dialog>
    </Screen>
  )
}
