import { ChevronLeft, CircleAlert, CircleCheck, RefreshCw } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { LogoMark } from '../../components/Logo'
import { ThemeToggle } from '../../components/ThemeToggle'
import { Button } from '../../components/ui/Button'
import { Field, FieldError, PasswordField } from '../../components/ui/Field'
import { DemoButton } from '../../demo/DemoPanel'
import { linkClass } from '../../layout/Screen'
import { cn, isEmail, sleep } from '../../lib/utils'
import { DEMO_EMAIL, DEMO_OTP, DEMO_PASSWORD } from '../../store/seed'
import { accountExists, checkLogin, useApp } from '../../store/useApp'
import { toast } from '../../store/useToast'

interface AuthLayoutProps {
  title: string
  subtitle?: ReactNode
  // Có back là bước con trong luồng, header hiện nút quay lại.
  back?: string
  submitLabel: string
  // Câu giải thích khi nút chính chưa bấm được.
  blocked?: string
  onSubmit: () => Promise<void> | void
  children: ReactNode
  links?: ReactNode
}

// Khung T4: header gọn, một cột trường nhập, nút chính toàn chiều rộng ở đáy.
function AuthLayout({ title, subtitle, back, submitLabel, blocked, onSubmit, children, links }: AuthLayoutProps) {
  const [loading, setLoading] = useState(false)
  const [offline, setOffline] = useState(false)

  useEffect(() => {
    document.title = `${title} · MIRA`
  }, [title])

  const run = async () => {
    if (blocked || loading) return
    if (!navigator.onLine) return setOffline(true)
    setOffline(false)
    setLoading(true)
    await sleep(600)
    setLoading(false)
    await onSubmit()
  }

  return (
    <div className="relative flex h-dvh items-stretch justify-center overflow-hidden md:items-center md:p-6">
      {/* Quầng tím mờ phía trên: tạo điểm nhấn thương hiệu mà không cần khung hay viền. */}
      <div aria-hidden="true" className="pointer-events-none absolute -top-40 left-1/2 size-[560px] -translate-x-1/2 rounded-full bg-accent opacity-[0.14] blur-[120px]" />
      <form
        noValidate
        onSubmit={(event: FormEvent) => {
          event.preventDefault()
          void run()
        }}
        className="relative flex w-full max-w-[520px] flex-col md:max-h-full md:max-w-[420px] md:rounded-dlg md:bg-bg-surface md:p-2 md:shadow-float"
      >
        <header className="flex shrink-0 items-center justify-between px-1 pt-[var(--safe-top)]">
          <div className="flex h-14 items-center">
            {back && (
              <Link to={back} aria-label="Quay lại" className="inline-flex size-11 items-center justify-center rounded-full hover:bg-bg-muted">
                <ChevronLeft size={24} aria-hidden="true" />
              </Link>
            )}
          </div>
          <div className="flex">
            <DemoButton />
            <ThemeToggle />
          </div>
        </header>
        <main className="message-in flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pb-4 pt-4 max-md:justify-center">
          {!back && (
            <div className="mb-8 flex items-center gap-3">
              <LogoMark size={48} />
              <span className="text-[1.75rem] font-bold leading-none tracking-tight">MIRA</span>
            </div>
          )}
          <h1 className="t-h1">{title}</h1>
          {subtitle && <p className="t-body mt-1 text-text-secondary">{subtitle}</p>}
          <div className="mt-6 flex flex-col gap-4">{children}</div>
          {offline && (
            <div role="alert" className="t-small mt-4 flex flex-wrap items-center gap-2 rounded-ctl bg-danger-soft px-4 py-2 text-danger">
              <CircleAlert size={18} className="shrink-0" aria-hidden="true" />
              <span className="min-w-0 flex-1 basis-40">Mất kết nối mạng nên mình chưa gửi được.</span>
              <Button variant="secondary" small onClick={() => void run()}>
                <RefreshCw size={18} />
                Thử lại
              </Button>
            </div>
          )}
        </main>
        <div className="shrink-0 px-4 pb-[max(12px,var(--safe-bottom))] pt-2 text-center">
          {blocked && (
            <p id="submit-hint" className="t-caption mb-2 text-text-secondary">
              {blocked}
            </p>
          )}
          <Button type="submit" loading={loading} disabled={Boolean(blocked)} aria-describedby={blocked ? 'submit-hint' : undefined} className="w-full">
            {submitLabel}
          </Button>
          {links}
        </div>
      </form>
    </div>
  )
}

const EMAIL_ERROR = 'Email chưa đúng dạng. Ví dụ: ten@email.com'
const NO_ACCOUNT = 'Email này chưa có tài khoản. Bạn kiểm tra lại hoặc đăng ký mới nhé.'

// S01
export function LoginPage() {
  const login = useApp((state) => state.login)
  const prefill = useLocation().state as { email?: string; notice?: string } | null
  const [email, setEmail] = useState(prefill?.email ?? '')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({})

  const submit = () => {
    if (!isEmail(email)) return setErrors({ email: EMAIL_ERROR })
    if (!accountExists(email)) return setErrors({ email: NO_ACCOUNT })
    if (!checkLogin(email, password)) return setErrors({ password: 'Mật khẩu chưa đúng. Bạn thử nhập lại nhé.' })
    login(email)
  }

  return (
    <AuthLayout
      title="Đăng nhập"
      submitLabel="Đăng nhập"
      blocked={email.trim() && password ? undefined : 'Nhập email và mật khẩu để đăng nhập.'}
      onSubmit={submit}
      links={
        <>
          <Link to="/register" className={cn(linkClass, 'mt-1')}>
            Chưa có tài khoản? Đăng ký
          </Link>
          <p className="t-caption text-text-secondary">
            Bản demo: {DEMO_EMAIL} / {DEMO_PASSWORD}
            <button
              type="button"
              className="ml-1 inline-flex min-h-11 items-center px-1 font-semibold text-accent hover:underline"
              onClick={() => {
                setEmail(DEMO_EMAIL)
                setPassword(DEMO_PASSWORD)
                setErrors({})
              }}
            >
              Điền sẵn
            </button>
          </p>
        </>
      }
    >
      {prefill?.notice && (
        <p role="status" className="t-small flex items-start gap-2 rounded-ctl bg-success-soft px-4 py-3 text-success">
          <CircleCheck size={18} className="mt-px shrink-0" aria-hidden="true" />
          {prefill.notice}
        </p>
      )}
      <Field label="Email" type="email" autoComplete="email" placeholder="ten@email.com" value={email} error={errors.email} onChange={(event) => setEmail(event.target.value)} />
      <div>
        <PasswordField label="Mật khẩu" autoComplete="current-password" value={password} error={errors.password} onChange={(event) => setPassword(event.target.value)} />
        <Link to="/forgot" state={{ email }} className={linkClass}>
          Quên mật khẩu
        </Link>
      </div>
    </AuthLayout>
  )
}

interface RegisterForm {
  name: string
  email: string
  password: string
  interests: string
}

type OtpState = ({ kind: 'register' } & RegisterForm) | { kind: 'reset'; email: string; password: string }

// S02
export function RegisterPage() {
  const navigate = useNavigate()
  const [form, setForm] = useState<RegisterForm>((useLocation().state as RegisterForm | null) ?? { name: '', email: '', password: '', interests: '' })
  const [errors, setErrors] = useState<Partial<RegisterForm>>({})
  const change = (key: keyof RegisterForm) => (event: { target: { value: string } }) => setForm({ ...form, [key]: event.target.value })

  const submit = () => {
    const next: Partial<RegisterForm> = {}
    if (!isEmail(form.email)) next.email = EMAIL_ERROR
    else if (accountExists(form.email)) next.email = 'Email này đã có tài khoản. Bạn đăng nhập hoặc dùng email khác nhé.'
    if (form.password.length < 8) next.password = 'Mật khẩu cần ít nhất 8 ký tự.'
    setErrors(next)
    if (Object.keys(next).length === 0) navigate('/otp', { state: { kind: 'register', ...form, name: form.name.trim() } satisfies OtpState })
  }

  return (
    <AuthLayout
      title="Đăng ký"
      back="/login"
      submitLabel="Tiếp tục"
      blocked={form.name.trim() && form.email.trim() && form.password ? undefined : 'Nhập họ tên, email và mật khẩu để tiếp tục.'}
      onSubmit={submit}
      links={
        <Link to="/login" className={cn(linkClass, 'mt-1')}>
          Đã có tài khoản? Đăng nhập
        </Link>
      }
    >
      <Field label="Họ tên" autoComplete="name" value={form.name} onChange={change('name')} />
      <Field label="Email" type="email" autoComplete="email" placeholder="ten@email.com" value={form.email} error={errors.email} onChange={change('email')} />
      <PasswordField
        label="Mật khẩu"
        autoComplete="new-password"
        value={form.password}
        error={errors.password}
        hint="Ít nhất 8 ký tự. Bản demo lưu ngay trên trình duyệt, đừng dùng mật khẩu thật."
        onChange={change('password')}
      />
      <Field label="Sở thích (không bắt buộc)" placeholder="Ví dụ: đọc sách" value={form.interests} hint="MIRA sẽ hỏi bạn trước khi ghi nhớ điều này." onChange={change('interests')} />
    </AuthLayout>
  )
}

// S04
export function ForgotPage() {
  const navigate = useNavigate()
  const [email, setEmail] = useState((useLocation().state as { email?: string } | null)?.email ?? '')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({})

  const submit = () => {
    const next: typeof errors = {}
    if (!isEmail(email)) next.email = EMAIL_ERROR
    else if (!accountExists(email)) next.email = NO_ACCOUNT
    if (password.length < 8) next.password = 'Mật khẩu cần ít nhất 8 ký tự.'
    setErrors(next)
    if (Object.keys(next).length === 0) navigate('/otp', { state: { kind: 'reset', email: email.trim(), password } satisfies OtpState })
  }

  return (
    <AuthLayout
      title="Quên mật khẩu"
      subtitle="Nhập email và mật khẩu mới. Mình sẽ gửi mã 6 số để xác nhận đúng là bạn."
      back="/login"
      submitLabel="Gửi mã"
      blocked={email.trim() && password ? undefined : 'Nhập email và mật khẩu mới để nhận mã.'}
      onSubmit={submit}
    >
      <Field label="Email" type="email" autoComplete="email" placeholder="ten@email.com" value={email} error={errors.email} onChange={(event) => setEmail(event.target.value)} />
      <PasswordField label="Mật khẩu mới" autoComplete="new-password" hint="Ít nhất 8 ký tự." value={password} error={errors.password} onChange={(event) => setPassword(event.target.value)} />
    </AuthLayout>
  )
}

const OTP_LENGTH = 6
const OTP_SECONDS = 60
const blank = () => Array<string>(OTP_LENGTH).fill('')

// S03
export function OtpPage() {
  const navigate = useNavigate()
  const request = useLocation().state as OtpState | null
  const createAccount = useApp((state) => state.createAccount)
  const resetPassword = useApp((state) => state.resetPassword)
  const [digits, setDigits] = useState(blank)
  const [seconds, setSeconds] = useState(OTP_SECONDS)
  const [error, setError] = useState('')
  const [canResend, setCanResend] = useState(false)
  const inputs = useRef<Array<HTMLInputElement | null>>([])

  useEffect(() => {
    inputs.current[0]?.focus()
  }, [])

  useEffect(() => {
    if (seconds <= 0) return setCanResend(true)
    const timer = setTimeout(() => setSeconds(seconds - 1), 1000)
    return () => clearTimeout(timer)
  }, [seconds])

  if (!request) return <Navigate to="/login" replace />

  const fill = (start: number, value: string) => {
    const incoming = value.replace(/\D/g, '').slice(0, OTP_LENGTH - start).split('')
    if (!incoming.length) return
    const next = [...digits]
    incoming.forEach((digit, offset) => (next[start + offset] = digit))
    setDigits(next)
    setError('')
    inputs.current[Math.min(start + incoming.length, OTP_LENGTH - 1)]?.focus()
  }

  const clear = (index: number) => {
    const next = [...digits]
    if (next[index]) {
      next[index] = ''
    } else if (index > 0) {
      next[index - 1] = ''
      inputs.current[index - 1]?.focus()
    }
    setDigits(next)
  }

  const resend = () => {
    setDigits(blank())
    setSeconds(OTP_SECONDS)
    setCanResend(false)
    setError('')
    toast('Đã gửi lại mã')
    inputs.current[0]?.focus()
  }

  const submit = () => {
    if (seconds <= 0) return setError('Mã đã hết hạn. Bạn bấm “Gửi lại mã” để nhận mã mới nhé.')
    if (digits.join('') !== DEMO_OTP) {
      setCanResend(true)
      return setError('Mã chưa đúng. Bạn nhập lại hoặc bấm “Gửi lại mã” nhé.')
    }
    if (request.kind === 'register') return createAccount({ name: request.name, email: request.email, password: request.password, interests: request.interests })
    resetPassword(request.email, request.password)
    navigate('/login', { replace: true, state: { email: request.email, notice: 'Đã đổi mật khẩu. Bạn đăng nhập bằng mật khẩu mới nhé.' } })
  }

  return (
    <AuthLayout
      title="Nhập mã xác thực"
      subtitle={
        <>
          Mình đã gửi mã 6 số tới <strong className="font-semibold text-text-primary">{request.email}</strong>.
        </>
      }
      back={request.kind === 'register' ? '/register' : '/forgot'}
      submitLabel="Xác nhận"
      blocked={digits.every(Boolean) ? undefined : 'Nhập đủ 6 số để xác nhận.'}
      onSubmit={submit}
    >
      <div>
        <div className="flex justify-between gap-2" role="group" aria-label="Mã xác thực 6 số">
          {digits.map((digit, index) => (
            <input
              key={index}
              ref={(element) => {
                inputs.current[index] = element
              }}
              value={digit}
              inputMode="numeric"
              autoComplete={index === 0 ? 'one-time-code' : 'off'}
              aria-label={`Số thứ ${index + 1}`}
              aria-invalid={Boolean(error) || undefined}
              className={cn(
                't-h2 h-14 w-full min-w-0 rounded-ctl border-2 border-transparent bg-bg-muted text-center transition-[border-color,box-shadow] duration-150 ease-out focus:border-accent focus:shadow-[0_0_0_3px_var(--accent-soft)]',
                error && 'border-danger',
              )}
              onChange={(event) => fill(index, event.target.value)}
              onFocus={(event) => event.target.select()}
              onPaste={(event) => {
                event.preventDefault()
                fill(index, event.clipboardData.getData('text'))
              }}
              onKeyDown={(event) => {
                if (event.key === 'Backspace') {
                  event.preventDefault()
                  clear(index)
                }
                if (event.key === 'ArrowLeft') inputs.current[index - 1]?.focus()
                if (event.key === 'ArrowRight') inputs.current[index + 1]?.focus()
              }}
            />
          ))}
        </div>
        {error && <FieldError>{error}</FieldError>}
        <div className="mt-2 flex min-h-11 items-center justify-between gap-2">
          <span className="t-small tabular-nums text-text-secondary">{seconds > 0 ? `Mã còn hiệu lực ${seconds} giây` : 'Mã đã hết hạn'}</span>
          {canResend && (
            <Button variant="text" small onClick={resend} className="-mr-3">
              Gửi lại mã
            </Button>
          )}
        </div>
        <p className="t-caption text-text-secondary">Bản demo, mã xác thực là {DEMO_OTP}</p>
      </div>
    </AuthLayout>
  )
}
