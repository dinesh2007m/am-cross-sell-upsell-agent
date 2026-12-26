import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  MailCheck,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  User,
} from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AuthAlert } from '../components/AuthAlert';
import { GoogleSignInButton } from '../components/GoogleSignInButton';
import { RocketScene } from '../components/rocket/RocketScene';
import { ThemeToggle } from '../components/ThemeToggle';
import { AUTH_ERROR_CODES } from '../config/authConfig';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { requestPasswordReset } from '../services/authService';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const GROWTHPILOT_FEATURES = [
  {
    icon: TrendingUp,
    title: 'Intelligent Opportunity Discovery',
    description:
      'Automatically identify potential cross-selling and upselling opportunities from customer and account information.',
  },
  {
    icon: Sparkles,
    title: 'Explainable AI Recommendations',
    description:
      'Show why an opportunity is recommended, with clear supporting insights and reasoning.',
  },
  {
    icon: ShieldCheck,
    title: 'Human-Approved Outreach',
    description:
      'Allow account managers to review and approve suggested customer outreach before it is sent.',
  },
];

/**
 * Crisp white GrowthPilot AI brand wordmark tailored for the curved purple panel.
 */
function GrowthPilotWhiteLogo() {
  return (
    <div className="inline-flex items-center gap-3 select-none">
      <div
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/20 ring-1 ring-white/35 backdrop-blur-sm"
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" className="h-[60%] w-[60%]" fill="none">
          <path
            d="M4.5 16.5L10.2 10.8L13.8 14.4L19.5 7.5"
            stroke="#FFFFFF"
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M14.5 7.5H19.5V12.5"
            stroke="#FBCFE8"
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      <div className="flex flex-col leading-none">
        <span className="text-[24px] font-bold tracking-[-0.03em] text-white">
          GrowthPilot
        </span>
        <span className="mt-0.5 text-[12px] font-semibold tracking-[0.18em] text-purple-100/90 uppercase">
          AI
        </span>
      </div>
    </div>
  );
}

/**
 * Double-layered organic curved purple boundary matching the reference video's
 * smooth sweeping arc between the left login panel and right 3D rocket scene.
 */
function CurvedPurpleBackdrop() {
  return (
    <svg
      viewBox="0 0 640 760"
      preserveAspectRatio="none"
      aria-hidden="true"
      className="gp-animate-panel-sweep pointer-events-none absolute inset-0 hidden h-full w-[112%] lg:block"
    >
      <defs>
        <linearGradient id="gp-curve-outer" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#B8A2FA" stopOpacity="0.65" />
          <stop offset="100%" stopColor="#A588F7" stopOpacity="0.82" />
        </linearGradient>
        <linearGradient id="gp-curve-main" x1="0%" y1="0%" x2="90%" y2="100%">
          <stop offset="0%" stopColor="#8458F6" />
          <stop offset="55%" stopColor="#774BF2" />
          <stop offset="100%" stopColor="#6B3EE8" />
        </linearGradient>
      </defs>

      {/* Outer translucent lavender sweeping ribbon */}
      <path
        d="M0,0 L492,0 C596,170 618,540 502,760 L0,760 Z"
        fill="url(#gp-curve-outer)"
      />
      {/* Primary vivid purple curved login panel */}
      <path
        d="M0,0 L446,0 C548,175 568,535 452,760 L0,760 Z"
        fill="url(#gp-curve-main)"
      />
    </svg>
  );
}

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { isDark } = useTheme();
  const {
    isAuthenticated,
    isAuthenticating,
    error,
    notice,
    signInWithGoogle,
    signInWithEmail,
    registerWithEmail,
    clearFeedback,
    setAuthError,
    setAuthNotice,
  } = useAuth();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [mode, setMode] = useState('login'); // 'login' | 'register' | 'forgot'
  const [isResetSubmitting, setIsResetSubmitting] = useState(false);

  const rawFrom = location.state?.from?.pathname;
  const redirectTarget =
    typeof rawFrom === 'string' &&
    rawFrom.startsWith('/') &&
    !rawFrom.startsWith('//') &&
    rawFrom !== '/login'
      ? rawFrom
      : '/dashboard';

  useEffect(() => {
    if (isAuthenticated) {
      navigate(redirectTarget, { replace: true });
    }
  }, [isAuthenticated, navigate, redirectTarget]);

  const validateEmail = (value) => {
    const trimmed = value.trim();
    if (!trimmed) return 'Please enter your email address.';
    if (!EMAIL_PATTERN.test(trimmed)) return 'Please enter a valid email address.';
    return '';
  };

  const handleEmailChange = (e) => {
    setEmail(e.target.value);
    if (fieldErrors.email) {
      setFieldErrors((prev) => ({ ...prev, email: '' }));
    }
  };

  const handlePasswordChange = (e) => {
    setPassword(e.target.value);
    if (fieldErrors.password) {
      setFieldErrors((prev) => ({ ...prev, password: '' }));
    }
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    clearFeedback();

    const emailError = validateEmail(email);
    const passwordError = !password ? 'Please enter your password.' : '';

    if (emailError || passwordError) {
      setFieldErrors({ email: emailError, password: passwordError });
      return;
    }

    setFieldErrors({});
    const result = await signInWithEmail({ email, password, rememberMe });

    if (result.ok) {
      setPassword('');
      navigate(redirectTarget, { replace: true });
    } else {
      setPassword('');
    }
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    clearFeedback();

    const nameError = name.trim().length < 2 ? 'Please enter your full name.' : '';
    const emailError = validateEmail(email);
    const passwordError =
      password.length < 8 ? 'Password must be at least 8 characters long.' : '';

    if (nameError || emailError || passwordError) {
      setFieldErrors({ name: nameError, email: emailError, password: passwordError });
      return;
    }

    setFieldErrors({});
    const result = await registerWithEmail({ name, email, password });

    if (result.ok) {
      setPassword('');
      navigate(redirectTarget, { replace: true });
    } else {
      setPassword('');
    }
  };

  const handleGoogleCredential = async (credential) => {
    clearFeedback();
    setFieldErrors({});
    const result = await signInWithGoogle(credential);
    if (result.ok) {
      navigate(redirectTarget, { replace: true });
    }
  };

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    clearFeedback();

    const emailError = validateEmail(email);
    if (emailError) {
      setFieldErrors({ email: emailError });
      return;
    }

    setFieldErrors({});
    setIsResetSubmitting(true);
    try {
      await requestPasswordReset(email);
      setAuthNotice(
        'success',
        'If an authorized account matches that email, password reset instructions have been sent.',
      );
    } catch (err) {
      setAuthError(
        err.code || AUTH_ERROR_CODES.BACKEND_UNAVAILABLE,
        err.message || 'Password reset is currently unavailable. Please contact your administrator.',
      );
    } finally {
      setIsResetSubmitting(false);
    }
  };

  const switchMode = (nextMode) => {
    clearFeedback();
    setFieldErrors({});
    setMode(nextMode);
  };

  const isBusy = isAuthenticating || isResetSubmitting;

  return (
    <div
      className={`relative flex min-h-screen w-full items-center justify-center overflow-x-clip p-0 transition-colors duration-300 sm:p-5 lg:p-8 ${
        isDark
          ? 'bg-gradient-to-br from-[#130b29] via-[#1c103b] to-[#110a24]'
          : 'bg-gradient-to-br from-[#b49df6] via-[#c2b0f9] to-[#ae95f5]'
      }`}
    >
      {/* Main rounded split card matching reference video composition */}
      <div
        className={`relative grid min-h-screen w-full max-w-[1180px] grid-cols-1 overflow-hidden shadow-[0_32px_90px_-24px_rgba(45,19,112,0.42)] transition-colors duration-300 sm:min-h-[670px] sm:rounded-[28px] lg:grid-cols-12 ${
          isDark ? 'bg-[#160f2b]' : 'bg-[#f4f3f6]'
        }`}
      >
        {/* RIGHT: Dedicated 3D Rocket Animation Stage + 3 GrowthPilot AI Feature Points */}
        <section
          aria-label="GrowthPilot AI Overview and Animation"
          className={`relative order-2 flex flex-col justify-between overflow-hidden lg:order-2 lg:col-span-6 lg:min-h-[690px] ${
            isDark
              ? 'bg-gradient-to-br from-[#181031] via-[#1f133d] to-[#140c29]'
              : 'bg-gradient-to-br from-[#f8f7fb] via-[#f4f3f6] to-[#eeeaf7]'
          }`}
        >
          {/* Theme switch tucked cleanly in top-right corner */}
          <div className="absolute top-4 right-4 z-30 sm:top-5 sm:right-5">
            <ThemeToggle />
          </div>

          {/* Dedicated clipped rocket animation stage (strictly above features — zero overlap) */}
          <div className="relative z-0 h-[310px] w-full shrink-0 overflow-hidden sm:h-[360px] lg:h-[395px] lg:pl-8">
            <RocketScene isDark={isDark} />
          </div>

          {/* Restored 3 GrowthPilot AI Feature Points (always visible on desktop, tablet & mobile) */}
          <div
            className={`relative z-10 border-t px-6 py-6 sm:px-8 lg:pl-14 lg:pr-8 ${
              isDark
                ? 'border-white/10 bg-[#140c29]/85'
                : 'border-purple-900/[0.08] bg-white/80'
            }`}
          >
            <ul className="space-y-3.5">
              {GROWTHPILOT_FEATURES.map(({ icon: Icon, title, description }) => (
                <li key={title} className="flex items-start gap-3">
                  <span
                    className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                      isDark
                        ? 'bg-purple-500/20 text-purple-200 ring-1 ring-purple-400/30'
                        : 'bg-purple-100 text-[#6B3EE8] ring-1 ring-purple-200/80'
                    }`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <h2
                      className={`text-[13.5px] leading-snug font-semibold ${
                        isDark ? 'text-white' : 'text-[#1f1238]'
                      }`}
                    >
                      {title}
                    </h2>
                    <p
                      className={`mt-0.5 text-[12px] leading-relaxed ${
                        isDark ? 'text-purple-100/75' : 'text-[#5b4d70]'
                      }`}
                    >
                      {description}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* LEFT: Organic curved purple authentication section */}
        <section
          className="relative z-20 order-1 flex flex-col justify-center bg-gradient-to-br from-[#8458F6] via-[#774BF2] to-[#6B3EE8] px-7 py-10 text-white sm:px-12 sm:py-12 lg:order-1 lg:col-span-6 lg:bg-none lg:px-14 lg:py-12"
        >
          {/* Sweeping double-layer curved purple SVG boundary on desktop */}
          <CurvedPurpleBackdrop />

          {/* Content container kept comfortably left of the curve */}
          <div className="gp-animate-enter relative z-10 mx-auto w-full max-w-[360px] lg:mx-0 lg:max-w-[350px]">
            {/* GrowthPilot AI Logo */}
            <div className="mb-10 sm:mb-12">
              <GrowthPilotWhiteLogo />
            </div>

            {mode === 'login' ? (
              <>
                <div className="mb-6">
                  <h1 className="text-[30px] leading-tight font-semibold tracking-[-0.025em] text-white">
                    Sign in
                  </h1>
                  <p className="mt-1.5 text-[14px] text-purple-100/90">
                    Sign in to your account
                  </p>
                </div>

                {/* Error / Notice banner */}
                {(error || notice) && (
                  <div className="mb-4">
                    <AuthAlert
                      variant={error ? 'error' : notice.type || 'info'}
                      message={error ? error.message : notice.message}
                      onDismiss={clearFeedback}
                    />
                  </div>
                )}

                <form onSubmit={handleLoginSubmit} noValidate className="space-y-4">
                  {/* Email field */}
                  <div>
                    <label
                      htmlFor="email"
                      className="mb-1.5 block text-[12.5px] font-medium text-white/95"
                    >
                      Email
                    </label>
                    <div className="relative">
                      <Mail
                        className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-white/75"
                        aria-hidden="true"
                      />
                      <input
                        id="email"
                        name="email"
                        type="email"
                        value={email}
                        onChange={handleEmailChange}
                        disabled={isBusy}
                        autoComplete="email"
                        required
                        aria-invalid={Boolean(fieldErrors.email)}
                        aria-describedby={fieldErrors.email ? 'email-error' : undefined}
                        placeholder="Enter Your Email Address"
                        className={`h-11 w-full rounded-lg border bg-white/25 pr-3.5 pl-10 text-[13.5px] text-white placeholder:text-white/75 backdrop-blur-sm transition-all outline-none focus:border-white/75 focus:bg-white/30 focus:ring-2 focus:ring-white/25 disabled:cursor-not-allowed disabled:opacity-60 ${
                          fieldErrors.email
                            ? 'border-rose-300 ring-2 ring-rose-300/40'
                            : 'border-white/20 hover:bg-white/[0.28]'
                        }`}
                      />
                    </div>
                    {fieldErrors.email && (
                      <p id="email-error" className="mt-1.5 text-xs text-rose-100">
                        {fieldErrors.email}
                      </p>
                    )}
                  </div>

                  {/* Password field */}
                  <div>
                    <label
                      htmlFor="password"
                      className="mb-1.5 block text-[12.5px] font-medium text-white/95"
                    >
                      Password
                    </label>
                    <div className="relative">
                      <Lock
                        className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-white/75"
                        aria-hidden="true"
                      />
                      <input
                        id="password"
                        name="password"
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={handlePasswordChange}
                        disabled={isBusy}
                        autoComplete="current-password"
                        required
                        aria-invalid={Boolean(fieldErrors.password)}
                        aria-describedby={fieldErrors.password ? 'password-error' : undefined}
                        placeholder="Enter Your Password"
                        className={`h-11 w-full rounded-lg border bg-white/25 pr-11 pl-10 text-[13.5px] text-white placeholder:text-white/75 backdrop-blur-sm transition-all outline-none focus:border-white/75 focus:bg-white/30 focus:ring-2 focus:ring-white/25 disabled:cursor-not-allowed disabled:opacity-60 ${
                          fieldErrors.password
                            ? 'border-rose-300 ring-2 ring-rose-300/40'
                            : 'border-white/20 hover:bg-white/[0.28]'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        disabled={isBusy}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        aria-pressed={showPassword}
                        className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-lg text-white/75 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-white disabled:opacity-50"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                    {fieldErrors.password && (
                      <p id="password-error" className="mt-1.5 text-xs text-rose-100">
                        {fieldErrors.password}
                      </p>
                    )}
                  </div>

                  {/* Remember me + Forgot Password row */}
                  <div className="flex items-center justify-between pt-1">
                    <label className="group inline-flex cursor-pointer items-center gap-2 select-none">
                      <span className="relative flex h-4 w-4 items-center justify-center">
                        <input
                          type="checkbox"
                          checked={rememberMe}
                          onChange={(e) => setRememberMe(e.target.checked)}
                          disabled={isBusy}
                          className="peer h-4 w-4 cursor-pointer appearance-none rounded-[4px] border border-white/60 bg-white/15 transition-all checked:border-white checked:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:opacity-60"
                        />
                        <Check
                          className="pointer-events-none absolute h-3 w-3 text-[#6B3EE8] opacity-0 transition-opacity peer-checked:opacity-100"
                          strokeWidth={3.5}
                          aria-hidden="true"
                        />
                      </span>
                      <span className="text-[12.5px] font-medium text-white/90 group-hover:text-white">
                        Remember me
                      </span>
                    </label>

                    <button
                      type="button"
                      onClick={() => switchMode('forgot')}
                      disabled={isBusy}
                      className="text-[12.5px] font-medium text-white/90 transition-colors hover:text-white hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:opacity-50"
                    >
                      Forgot Password?
                    </button>
                  </div>

                  {/* Login pill button matching reference video */}
                  <button
                    type="submit"
                    disabled={isBusy}
                    className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-full border border-white/65 bg-white/10 px-6 text-[14px] font-semibold text-white transition-all duration-200 hover:border-white hover:bg-white hover:text-[#6B3EE8] hover:shadow-[0_12px_28px_-10px_rgba(30,10,80,0.45)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-65"
                  >
                    {isAuthenticating ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        <span>Signing in…</span>
                      </>
                    ) : (
                      <span>Login</span>
                    )}
                  </button>
                </form>

                {/* Divider */}
                <div className="my-5 flex items-center gap-3" role="separator" aria-label="or">
                  <span className="h-px flex-1 bg-white/25" />
                  <span className="text-[11px] font-semibold tracking-[0.08em] text-white/75 uppercase">
                    OR
                  </span>
                  <span className="h-px flex-1 bg-white/25" />
                </div>

                {/* Official Google Identity Services button */}
                <GoogleSignInButton
                  disabled={isBusy}
                  onCredential={handleGoogleCredential}
                  onError={(code, message) => setAuthError(code, message)}
                />

                <p className="mt-5 text-center text-[12.5px] text-white/85">
                  New to GrowthPilot AI?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('register')}
                    disabled={isBusy}
                    className="font-semibold text-white underline-offset-2 hover:underline"
                  >
                    Create an account
                  </button>
                </p>
              </>
            ) : mode === 'register' ? (
              <>
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-white/85 transition-colors hover:text-white"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Back to sign in</span>
                </button>

                <div className="mb-5">
                  <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.025em] text-white">
                    Create account
                  </h1>
                  <p className="mt-1 text-[13.5px] text-purple-100/90">
                    Register with your email and password
                  </p>
                </div>

                {(error || notice) && (
                  <div className="mb-4">
                    <AuthAlert
                      variant={error ? 'error' : notice.type || 'info'}
                      message={error ? error.message : notice.message}
                      onDismiss={clearFeedback}
                    />
                  </div>
                )}

                <form onSubmit={handleRegisterSubmit} noValidate className="space-y-3.5">
                  <div>
                    <label
                      htmlFor="register-name"
                      className="mb-1.5 block text-[12.5px] font-medium text-white/95"
                    >
                      Full name
                    </label>
                    <div className="relative">
                      <User
                        className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-white/75"
                        aria-hidden="true"
                      />
                      <input
                        id="register-name"
                        name="name"
                        type="text"
                        value={name}
                        onChange={(e) => {
                          setName(e.target.value);
                          if (fieldErrors.name) setFieldErrors((prev) => ({ ...prev, name: '' }));
                        }}
                        disabled={isBusy}
                        autoComplete="name"
                        required
                        placeholder="Enter Your Full Name"
                        className={`h-11 w-full rounded-lg border bg-white/25 pr-3.5 pl-10 text-[13.5px] text-white placeholder:text-white/75 backdrop-blur-sm transition-all outline-none focus:border-white/75 focus:bg-white/30 focus:ring-2 focus:ring-white/25 disabled:opacity-60 ${
                          fieldErrors.name ? 'border-rose-300' : 'border-white/20 hover:bg-white/[0.28]'
                        }`}
                      />
                    </div>
                    {fieldErrors.name && (
                      <p className="mt-1 text-xs text-rose-100">{fieldErrors.name}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="register-email"
                      className="mb-1.5 block text-[12.5px] font-medium text-white/95"
                    >
                      Email
                    </label>
                    <div className="relative">
                      <Mail
                        className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-white/75"
                        aria-hidden="true"
                      />
                      <input
                        id="register-email"
                        name="email"
                        type="email"
                        value={email}
                        onChange={handleEmailChange}
                        disabled={isBusy}
                        autoComplete="email"
                        required
                        placeholder="Enter Your Email Address"
                        className={`h-11 w-full rounded-lg border bg-white/25 pr-3.5 pl-10 text-[13.5px] text-white placeholder:text-white/75 backdrop-blur-sm transition-all outline-none focus:border-white/75 focus:bg-white/30 focus:ring-2 focus:ring-white/25 disabled:opacity-60 ${
                          fieldErrors.email ? 'border-rose-300' : 'border-white/20 hover:bg-white/[0.28]'
                        }`}
                      />
                    </div>
                    {fieldErrors.email && (
                      <p className="mt-1 text-xs text-rose-100">{fieldErrors.email}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="register-password"
                      className="mb-1.5 block text-[12.5px] font-medium text-white/95"
                    >
                      Password
                    </label>
                    <div className="relative">
                      <Lock
                        className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-white/75"
                        aria-hidden="true"
                      />
                      <input
                        id="register-password"
                        name="password"
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={handlePasswordChange}
                        disabled={isBusy}
                        autoComplete="new-password"
                        required
                        placeholder="At least 8 characters"
                        className={`h-11 w-full rounded-lg border bg-white/25 pr-11 pl-10 text-[13.5px] text-white placeholder:text-white/75 backdrop-blur-sm transition-all outline-none focus:border-white/75 focus:bg-white/30 focus:ring-2 focus:ring-white/25 disabled:opacity-60 ${
                          fieldErrors.password ? 'border-rose-300' : 'border-white/20 hover:bg-white/[0.28]'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-lg text-white/75 hover:text-white"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                    {fieldErrors.password && (
                      <p className="mt-1 text-xs text-rose-100">{fieldErrors.password}</p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={isBusy}
                    className="mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-full border border-white bg-white px-6 text-[14px] font-semibold text-[#6B3EE8] shadow-md transition-all hover:bg-purple-50 disabled:opacity-65"
                  >
                    {isAuthenticating ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        <span>Creating account…</span>
                      </>
                    ) : (
                      <span>Create Account</span>
                    )}
                  </button>
                </form>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="mb-5 inline-flex items-center gap-1.5 text-xs font-medium text-white/85 transition-colors hover:text-white"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Back to sign in</span>
                </button>

                <div className="mb-6">
                  <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-white/20 text-white ring-1 ring-white/30">
                    <MailCheck className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h1 className="text-[26px] font-semibold tracking-[-0.025em] text-white">
                    Reset password
                  </h1>
                  <p className="mt-1.5 text-[13.5px] text-purple-100/90">
                    Enter your email address to request a password reset link.
                  </p>
                </div>

                {(error || notice) && (
                  <div className="mb-4">
                    <AuthAlert
                      variant={error ? 'error' : notice.type || 'info'}
                      message={error ? error.message : notice.message}
                      onDismiss={clearFeedback}
                    />
                  </div>
                )}

                <form onSubmit={handleForgotSubmit} noValidate className="space-y-4">
                  <div>
                    <label
                      htmlFor="reset-email"
                      className="mb-1.5 block text-[12.5px] font-medium text-white/95"
                    >
                      Email address
                    </label>
                    <div className="relative">
                      <Mail
                        className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-white/75"
                        aria-hidden="true"
                      />
                      <input
                        id="reset-email"
                        name="reset-email"
                        type="email"
                        value={email}
                        onChange={handleEmailChange}
                        disabled={isBusy}
                        autoComplete="email"
                        required
                        placeholder="Enter Your Email Address"
                        className="h-11 w-full rounded-lg border border-white/20 bg-white/25 pr-3.5 pl-10 text-[13.5px] text-white placeholder:text-white/75 backdrop-blur-sm transition-all outline-none hover:bg-white/[0.28] focus:border-white/75 focus:bg-white/30 focus:ring-2 focus:ring-white/25 disabled:opacity-60"
                      />
                    </div>
                    {fieldErrors.email && (
                      <p className="mt-1.5 text-xs text-rose-100">{fieldErrors.email}</p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={isBusy}
                    className="flex h-11 w-full items-center justify-center gap-2 rounded-full border border-white bg-white px-6 text-[14px] font-semibold text-[#6B3EE8] shadow-md transition-all hover:bg-purple-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:opacity-65"
                  >
                    {isResetSubmitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        <span>Sending…</span>
                      </>
                    ) : (
                      <span>Request reset link</span>
                    )}
                  </button>
                </form>
              </>
            )}

            <p className="mt-8 text-[11.5px] text-white/60">
              © {new Date().getFullYear()} GrowthPilot AI
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
