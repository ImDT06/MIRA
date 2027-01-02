import { Brain, ChevronLeft, CircleAlert, CircleCheck, FlaskConical, Heart, ListChecks, Lock, Mail, PenLine, RefreshCw, User } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { ThemeToggle } from '../../components/ThemeToggle'
import { Button } from '../../components/ui/Button'
import { Field, FieldError, PasswordField } from '../../components/ui/Field'
import { DemoButton } from '../../demo/DemoPanel'
import { linkClass } from '../../layout/Screen'
import { cn, isEmail, sleep } from '../../lib/utils'
import { DEMO_EMAIL, DEMO_OTP, DEMO_PASSWORD } from '../../store/seed'
import { accountExists, checkLogin, useApp } from '../../store/useApp'
import { toast } from '../../store/useToast'

// Quả cầu MIRA: cùng hình với màn Live, là dấu hiệu thương hiệu xuyên suốt.
export function MiraOrb({ size = 96, className }: { size?: number; className?: string }) {
  return <span aria-hidden="true" className={cn('live-orb block shrink-0 rounded-full', className)} style={{ width: size, height: size }} />
}

const PILLARS = [
  { icon: Heart, title: 'Hiểu bạn', text: 'Hỏi thăm mỗi ngày, đi chậm lại khi bạn mệt.' },
  { icon: Brain, title: 'Nhớ điều quan trọng', text: 'Chỉ ghi nhớ khi bạn đồng ý, xem và xóa được.' },
  { icon: ListChecks, title: 'Làm thay bạn', text: 'Tạo việc, xếp lịch, soạn mail, luôn chờ bạn xác nhận.' },
]

// Khung chung cho các màn xác thực. Máy tính: bên trái là bảng giới thiệu tối như màn Live, bên phải là form.
// Điện thoại: chỉ có form, một cột.
function AuthFrame({ back, children }: { back?: string; children: ReactNode }) {
  return (
    <div className="flex h-dvh overflow-hidden">
      <aside className="live-bg relative hidden w-[44%] max-w-[620px] flex-col justify-between overflow-hidden p-10 text-white lg:flex">
        <div className="flex items-center gap-3">
          <MiraOrb size={36} />
          <span className="text-2xl font-bold tracking-tight">MIRA</span>
        </div>
        <div>
          <MiraOrb size={168} className="mb-10" />
          <p className="t-display max-w-[14ch]">Hiểu bạn trước, giúp bạn sau.</p>
          <ul className="mt-8 flex flex-col gap-5">
            {PILLARS.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex items-start gap-3">
                <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-white/10">
                  <Icon size={20} aria-hidden="true" />
                </span>
                <span>
                  <span className="t-title block">{title}</span>
                  <span className="t-small block text-white/65">{text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <p className="t-caption text-white/45">Đồ án SE215 · bản demo, dữ liệu lưu trên trình duyệt của bạn</p>
      </aside>
      <div className="relative flex min-w-0 flex-1 flex-col">
        <header className="relative z-10 flex shrink-0 items-center justify-between px-2 pt-[var(--safe-top)]">
          <div className="flex h-14 items-center">
            {back && (
              <Link to={back} aria-label="Quay lại" title="Quay lại" className="inline-flex size-11 items-center justify-center rounded-full hover:bg-bg-muted">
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
          <div className="mx-auto flex w-full max-w-[400px] flex-1 flex-col px-5 pb-[max(20px,var(--safe-bottom))] pt-2">{children}</div>
        </div>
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
        className="message-in my-auto flex flex-col py-6"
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

type LoginStep = 'start' | 'email' | 'password'

// S01. Theo mẫu đăng nhập của các trợ lý AI hiện nay (Claude, ChatGPT, Gemini): màn đầu chỉ có lời chào và các nút
// “Tiếp tục với…” đặt ở nửa dưới màn, trong tầm ngón cái (Fitts). Email và mật khẩu tách thành từng bước,
// mỗi lúc chỉ hỏi một việc (Hick, giảm tải nhận thức).
export function LoginPage() {
  const login = useApp((state) => state.login)
  const prefill = useLocation().state as { email?: string; notice?: string } | null
  const [step, setStep] = useState<LoginStep>(prefill?.email ? 'password' : 'start')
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

  const back = (to: LoginStep) => (
    <button type="button" onClick={() => setStep(to)} aria-label="Quay lại" title="Quay lại" className="press -ml-3 mb-4 inline-flex size-11 items-center justify-center self-start rounded-full hover:bg-bg-muted">
      <ChevronLeft size={24} aria-hidden="true" />
    </button>
  )

  if (step === 'email' || step === 'password') {
    const isEmailStep = step === 'email'
    return (
      <AuthFrame>
        <form
          key={step}
          noValidate
          onSubmit={(event: FormEvent) => {
            event.preventDefault()
            void (isEmailStep ? continueEmail() : submitPassword())
          }}
          className="message-in my-auto flex flex-col py-6"
        >
          {back(isEmailStep ? 'start' : 'email')}
          {notice}
          <h1 className="t-h1">{isEmailStep ? 'Đăng nhập bằng email' : 'Nhập mật khẩu'}</h1>
          {isEmailStep ? (
            <Field label="Email" type="email" icon={<Mail />} autoComplete="email" inputMode="email" autoFocus placeholder="ten@email.com" className="mt-6" value={email} error={errors.email} onChange={(event) => setEmail(event.target.value)} />
          ) : (
            <>
              <button type="button" onClick={() => setStep('email')} className="press mt-3 inline-flex min-h-11 items-center gap-2 self-start rounded-full bg-bg-muted py-1 pl-1.5 pr-3 hover:bg-[color-mix(in_oklab,var(--bg-muted),var(--text-primary)_6%)]" title="Đổi email">
                <span className="t-caption inline-flex size-8 items-center justify-center rounded-full bg-accent font-semibold text-on-accent" aria-hidden="true">
                  {email.charAt(0).toUpperCase()}
                </span>
                <span className="t-small truncate font-medium">{email}</span>
                <PenLine size={15} className="text-text-secondary" aria-hidden="true" />
                <span className="sr-only">Đổi email</span>
              </button>
              <PasswordField label="Mật khẩu" icon={<Lock />} autoComplete="current-password" autoFocus className="mt-6" value={password} error={errors.password} onChange={(event) => setPassword(event.target.value)} />
              <Link to="/forgot" state={{ email }} className={cn(linkClass, 'self-end')}>
                Quên mật khẩu?
              </Link>
            </>
          )}
          {offline && <OfflineNotice onRetry={() => void (isEmailStep ? continueEmail() : submitPassword())} />}
          <Button type="submit" loading={busy === 'email' || busy === 'password'} disabled={isEmailStep ? !email.trim() : !password} className="mt-6 h-14 w-full">
            {isEmailStep ? 'Tiếp tục' : 'Đăng nhập'}
          </Button>
        </form>
      </AuthFrame>
    )
  }

  return (
    <AuthFrame>
      <div className="flex flex-1 flex-col lg:justify-center">
        {notice}
        <div className="message-in flex flex-1 flex-col items-center justify-center py-8 text-center lg:hidden">
          <span className="relative">
            <span aria-hidden="true" className="live-glow absolute inset-[-40%] rounded-full opacity-60 blur-2xl" />
            <MiraOrb size={112} className="relative" />
          </span>
          <h1 className="mt-7 text-[2.5rem] font-bold leading-none tracking-[-0.03em]">MIRA</h1>
          <p className="t-body mt-3 text-text-secondary">Hiểu bạn trước, giúp bạn sau.</p>
        </div>
        {/* Máy tính đã có bảng giới thiệu bên trái nên chỉ cần tiêu đề. */}
        <h1 className="t-h1 mb-8 hidden lg:block">Đăng nhập vào MIRA</h1>

        <div className="flex flex-col gap-3">
          <button
            type="button"
            onClick={() => void google()}
            disabled={Boolean(busy)}
            className="t-button press inline-flex h-14 w-full items-center justify-center gap-3 rounded-full border border-border-default bg-bg-surface text-text-primary shadow-card hover:bg-bg-muted disabled:opacity-70"
          >
            {busy === 'google' ? <span className="size-5 animate-spin rounded-full border-2 border-text-secondary border-t-transparent" aria-hidden="true" /> : <GoogleMark />}
            {busy === 'google' ? 'Đang kết nối Google…' : 'Tiếp tục với Google'}
          </button>
          <Button onClick={() => setStep('email')} disabled={Boolean(busy)} className="h-14 w-full">
            <Mail size={20} />
            Tiếp tục với email
          </Button>
          {offline && <OfflineNotice onRetry={() => void google()} />}
          <p className="t-small mt-1 text-center text-text-secondary">
            Chưa có tài khoản?{' '}
            <Link to="/register" className="font-semibold text-accent hover:underline">
              Đăng ký
            </Link>
          </p>
          <button type="button" onClick={useDemo} className="t-small press mx-auto inline-flex min-h-11 items-center gap-2 rounded-full px-4 font-medium text-text-secondary hover:bg-bg-muted hover:text-text-primary">
            <FlaskConical size={16} aria-hidden="true" />
            Dùng tài khoản demo
          </button>
          <p className="t-caption text-center text-text-secondary">
            Khi tiếp tục, bạn đồng ý với Điều khoản sử dụng và Chính sách quyền riêng tư của MIRA.
          </p>
        </div>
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
      <Field label="Họ tên" icon={<User />} autoComplete="name" value={form.name} onChange={change('name')} />
      <Field label="Email" type="email" icon={<Mail />} autoComplete="email" placeholder="ten@email.com" value={form.email} error={errors.email} onChange={change('email')} />
      <PasswordField
        icon={<Lock />}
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
      <Field label="Email" type="email" icon={<Mail />} autoComplete="email" placeholder="ten@email.com" value={email} error={errors.email} onChange={(event) => setEmail(event.target.value)} />
      <PasswordField label="Mật khẩu mới" icon={<Lock />} autoComplete="new-password" hint="Ít nhất 8 ký tự." value={password} error={errors.password} onChange={(event) => setPassword(event.target.value)} />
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
