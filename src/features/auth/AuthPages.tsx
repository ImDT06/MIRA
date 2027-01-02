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

// Khung chung cho các màn xác thực: nền có quầng tím nhẹ, một cột giữa màn, không khung viền.
function AuthFrame({ back, children }: { back?: string; children: ReactNode }) {
  return (
    <div className="relative flex h-dvh flex-col overflow-hidden">
      <div aria-hidden="true" className="pointer-events-none absolute -top-48 left-1/2 size-[620px] -translate-x-1/2 rounded-full bg-accent opacity-[0.13] blur-[130px]" />
      <header className="relative flex shrink-0 items-center justify-between px-2 pt-[var(--safe-top)]">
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
      <div className="relative flex min-h-0 flex-1 flex-col overflow-y-auto">
        <div className="message-in mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center px-5 pb-[max(20px,var(--safe-bottom))] pt-2">{children}</div>
      </div>
    </div>
  )
}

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

// Khung T4: tiêu đề, một cột trường nhập, nút chính ngay dưới các trường.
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
    <AuthFrame back={back}>
      <form
        noValidate
        onSubmit={(event: FormEvent) => {
          event.preventDefault()
          void run()
        }}
        className="flex flex-col"
      >
        <h1 className="t-h1">{title}</h1>
        {subtitle && <p className="t-body mt-2 text-text-secondary">{subtitle}</p>}
        <div className="mt-6 flex flex-col gap-4">{children}</div>
        {offline && <OfflineNotice onRetry={() => void run()} />}
        <div className="mt-6 text-center">
          <Button type="submit" loading={loading} disabled={Boolean(blocked)} aria-describedby={blocked ? 'submit-hint' : undefined} className="w-full">
            {submitLabel}
          </Button>
          {blocked && (
            <p id="submit-hint" className="t-caption mt-2 text-text-secondary">
              {blocked}
            </p>
          )}
          {links}
        </div>
      </form>
    </AuthFrame>
  )
}

function OfflineNotice({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className="t-small mt-4 flex flex-wrap items-center gap-2 rounded-ctl bg-danger-soft px-4 py-2 text-danger">
      <CircleAlert size={18} className="shrink-0" aria-hidden="true" />
      <span className="min-w-0 flex-1 basis-40">Mất kết nối mạng nên mình chưa gửi được.</span>
      <Button variant="secondary" small onClick={onRetry}>
        <RefreshCw size={18} />
        Thử lại
      </Button>
    </div>
  )
}

const EMAIL_ERROR = 'Email chưa đúng dạng. Ví dụ: ten@email.com'
const NO_ACCOUNT = 'Email này chưa có tài khoản. Bạn kiểm tra lại hoặc đăng ký mới nhé.'

function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" className="size-5" aria-hidden="true">
      <path fill="#FFC107" d="M43.611 20.083H42V20H24v8h11.303c-1.649 4.657-6.08 8-11.303 8-6.627 0-12-5.373-12-12s5.373-12 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-1.341-.138-2.65-.389-3.917z" />
      <path fill="#FF3D00" d="m6.306 14.691 6.571 4.819C14.655 15.108 18.961 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 16.318 4 9.656 8.337 6.306 14.691z" />
      <path fill="#4CAF50" d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238A11.91 11.91 0 0 1 24 36c-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44z" />
      <path fill="#1976D2" d="M43.611 20.083H42V20H24v8h11.303a12.04 12.04 0 0 1-4.087 5.571l.003-.002 6.19 5.238C36.971 39.205 44 34 44 24c0-1.341-.138-2.65-.389-3.917z" />
    </svg>
  )
}

// S01: theo mẫu đăng nhập của các app hiện nay (Claude Duet, Google, Notion): nút Google lên đầu, email ở dưới,
// mật khẩu tách sang bước hai để mỗi lúc chỉ hỏi một việc.
export function LoginPage() {
  const login = useApp((state) => state.login)
  const prefill = useLocation().state as { email?: string; notice?: string } | null
  const [step, setStep] = useState<'start' | 'password'>(prefill?.email ? 'password' : 'start')
  const [email, setEmail] = useState(prefill?.email ?? '')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({})
  const [busy, setBusy] = useState<'google' | 'email' | 'password' | null>(null)
  const [offline, setOffline] = useState(false)

  useEffect(() => {
    document.title = 'Đăng nhập · MIRA'
  }, [])

  const wait = async (kind: NonNullable<typeof busy>, ms: number) => {
    if (!navigator.onLine) {
      setOffline(true)
      return false
    }
    setOffline(false)
    setBusy(kind)
    await sleep(ms)
    setBusy(null)
    return true
  }

  // Bản demo chưa nối Google thật: giả lập cửa sổ Google rồi vào bằng tài khoản mẫu.
  const google = async () => {
    if (busy || !(await wait('google', 900))) return
    login(DEMO_EMAIL)
    toast('Bản demo: đã vào bằng tài khoản mẫu thay cho Google')
  }

  const continueEmail = async () => {
    if (busy) return
    if (!isEmail(email)) return setErrors({ email: EMAIL_ERROR })
    if (!(await wait('email', 450))) return
    if (!accountExists(email)) return setErrors({ email: NO_ACCOUNT })
    setErrors({})
    setStep('password')
  }

  const submitPassword = async () => {
    if (busy) return
    if (!password) return setErrors({ password: 'Bạn nhập mật khẩu nhé.' })
    if (!(await wait('password', 600))) return
    if (!checkLogin(email, password)) return setErrors({ password: 'Mật khẩu chưa đúng. Bạn thử nhập lại nhé.' })
    login(email)
  }

  const useDemo = () => {
    setEmail(DEMO_EMAIL)
    setPassword(DEMO_PASSWORD)
    setErrors({})
    setStep('password')
  }

  const notice = prefill?.notice && (
    <p role="status" className="t-small mb-4 flex items-start gap-2 rounded-ctl bg-success-soft px-4 py-3 text-success">
      <CircleCheck size={18} className="mt-px shrink-0" aria-hidden="true" />
      {prefill.notice}
    </p>
  )

  if (step === 'password') {
    return (
      <AuthFrame>
        <form
          key="password"
          noValidate
          onSubmit={(event: FormEvent) => {
            event.preventDefault()
            void submitPassword()
          }}
          className="message-in flex flex-col"
        >
          {notice}
          <h1 className="t-h1">Nhập mật khẩu</h1>
          <div className="mt-3 flex min-h-11 items-center gap-2 self-start rounded-full bg-bg-muted py-1 pl-4 pr-1">
            <span className="t-small truncate font-medium">{email}</span>
            <button type="button" onClick={() => setStep('start')} className="t-small inline-flex min-h-9 items-center rounded-full px-3 font-semibold text-accent hover:bg-accent-soft">
              Đổi
            </button>
          </div>
          <PasswordField label="Mật khẩu" autoComplete="current-password" autoFocus className="mt-6" value={password} error={errors.password} onChange={(event) => setPassword(event.target.value)} />
          <Link to="/forgot" state={{ email }} className={cn(linkClass, 'self-start')}>
            Quên mật khẩu?
          </Link>
          {offline && <OfflineNotice onRetry={() => void submitPassword()} />}
          <Button type="submit" loading={busy === 'password'} className="mt-4 w-full">
            Đăng nhập
          </Button>
        </form>
      </AuthFrame>
    )
  }

  return (
    <AuthFrame>
      <div className="flex flex-col">
        {notice}
        <LogoMark size={56} />
        <h1 className="t-display mt-5">Chào mừng đến với MIRA</h1>

        <button
          type="button"
          onClick={() => void google()}
          disabled={Boolean(busy)}
          className="t-button press mt-8 inline-flex h-12 w-full items-center justify-center gap-3 rounded-full border border-border-default bg-bg-surface text-text-primary shadow-card hover:bg-bg-muted disabled:opacity-70"
        >
          {busy === 'google' ? <span className="size-5 animate-spin rounded-full border-2 border-text-secondary border-t-transparent" aria-hidden="true" /> : <GoogleMark />}
          {busy === 'google' ? 'Đang kết nối Google…' : 'Tiếp tục với Google'}
        </button>

        <div className="my-6 flex items-center gap-3" role="separator" aria-label="hoặc">
          <span className="h-px flex-1 bg-grid-line" />
          <span className="t-small text-text-secondary">hoặc</span>
          <span className="h-px flex-1 bg-grid-line" />
        </div>

        <form
          noValidate
          onSubmit={(event: FormEvent) => {
            event.preventDefault()
            void continueEmail()
          }}
          className="flex flex-col gap-3"
        >
          <Field label="Email" type="email" autoComplete="email" inputMode="email" placeholder="ten@email.com" value={email} error={errors.email} onChange={(event) => setEmail(event.target.value)} />
          {offline && <OfflineNotice onRetry={() => void continueEmail()} />}
          <Button type="submit" loading={busy === 'email'} disabled={!email.trim()} className="w-full">
            Tiếp tục với email
          </Button>
        </form>

        <p className="t-small mt-5 text-center text-text-secondary">
          Chưa có tài khoản?{' '}
          <Link to="/register" className="font-semibold text-accent hover:underline">
            Đăng ký
          </Link>
        </p>

        <p className="t-caption mt-8 text-center text-text-secondary">
          Khi tiếp tục, bạn đồng ý với <span className="font-semibold text-text-primary">Điều khoản sử dụng</span> và{' '}
          <span className="font-semibold text-text-primary">Chính sách quyền riêng tư</span> của MIRA.
        </p>
        <p className="t-caption mt-3 text-center text-text-secondary">
          Bản demo: {DEMO_EMAIL} / {DEMO_PASSWORD}
          <button type="button" onClick={useDemo} className="ml-1 inline-flex min-h-11 items-center px-1 font-semibold text-accent hover:underline">
            Dùng thử
          </button>
        </p>
      </div>
    </AuthFrame>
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
                't-h2 h-14 w-full min-w-0 rounded-ctl border border-border-default bg-bg-muted text-center transition-[border-color,box-shadow] duration-150 ease-out focus:border-accent focus:shadow-[0_0_0_3px_var(--accent-soft)]',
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
