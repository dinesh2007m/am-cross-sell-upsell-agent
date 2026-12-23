import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Loader2,
  MailCheck,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AuthAlert } from '../components/AuthAlert';
import { BrandLogo } from '../components/BrandLogo';
import {
  AmbientBackground,
  AnimatedSection,
  GlassButton,
  GlassCard,
  GlassInput,
  GlassPanel,
} from '../components/glass';
import { GoogleSignInButton } from '../components/GoogleSignInButton';
import { PasswordInput } from '../components/PasswordInput';
import { ThemeToggle } from '../components/ThemeToggle';
import { AUTH_ERROR_CODES } from '../config/authConfig';
import { useAuth } from '../context/AuthContext';
import { requestPasswordReset } from '../services/authService';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Optional self-hosted muted looping MP4 ambient video URL (empty by default).
const AMBIENT_VIDEO_URL = (import.meta.env.VITE_LOGIN_BG_VIDEO_URL || '').trim();

const CORE_CAPABILITIES = [
  { icon: TrendingUp, label: 'Intelligent Opportunity Discovery' },
  { icon: Sparkles, label: 'Explainable AI Recommendations' },
  { icon: ShieldCheck, label: 'Human-Approved Outreach' },
];

const WORKFLOW_STAGES = ['Observe', 'Reason', 'Decide', 'Act'];

/**
 * Abstract floating 3D glass cluster illustrating opportunity intelligence
 * without inventing fake customer names or revenue metrics.
 */
function OpportunityGlassCluster() {
  return (
    <div className="gp-perspective relative mt-9 h-[178px] w-full max-w-[460px] select-none" aria-hidden="true">
      {/* Subtle luminous backing sphere peeking behind the floating cluster */}
      <div
        className="pointer-events-none absolute -top-6 left-12 h-32 w-32 rounded-full opacity-65 blur-[2px] dark:opacity-70"
        style={{
          background:
            'radial-gradient(circle at 32% 30%, rgba(103,232,249,0.85), rgba(59,130,246,0.65) 55%, rgba(124,58,237,0.18) 100%)',
        }}
      />
      <div
        className="pointer-events-none absolute right-6 -bottom-4 h-24 w-24 rounded-full opacity-55 blur-[2px] dark:opacity-60"
        style={{
          background:
            'radial-gradient(circle at 34% 28%, rgba(221,214,254,0.9), rgba(124,58,237,0.65) 56%, transparent 100%)',
        }}
      />

      {/* Back glass card — Abstract signal bars */}
      <GlassCard
        tilt
        padding="p-5"
        className="gp-animate-bob-slow absolute top-0 left-0 w-[280px]"
      >
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold tracking-[0.06em] text-slate-600 uppercase dark:text-blue-200/85">
            Signal Intelligence
          </span>
          <span className="h-2 w-2 rounded-full bg-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.9)]" />
        </div>

        {/* Abstract growth silhouette (non-numeric visual metaphor) */}
        <div className="mt-4 flex h-12 items-end gap-2">
          {[36, 52, 44, 68, 58, 82, 96].map((h, i) => (
            <div
              key={i}
              className="flex-1 rounded-t-md bg-gradient-to-t from-blue-600/75 via-cyan-400/70 to-violet-400/65 dark:from-blue-500/70 dark:via-cyan-400/65 dark:to-violet-300/65"
              style={{ height: `${h}%`, opacity: 0.45 + i * 0.08 }}
            />
          ))}
        </div>
      </GlassCard>

      {/* Front floating glass card — Observe -> Reason -> Decide -> Act */}
      <GlassCard
        tilt
        padding="px-5 py-4"
        className="gp-animate-bob-alt absolute right-0 bottom-0 w-[300px]"
      >
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold tracking-[0.06em] text-slate-600 uppercase dark:text-slate-300">
            Decision Workflow
          </span>
          <Sparkles className="h-3.5 w-3.5 text-blue-600 dark:text-cyan-300" />
        </div>

        <div className="mt-3 flex items-center gap-1.5">
          {WORKFLOW_STAGES.map((stage, idx) => (
            <div key={stage} className="flex items-center gap-1.5">
              <span className="rounded-lg border border-white/60 bg-white/50 px-2.5 py-1 text-[11px] font-medium text-slate-800 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] dark:border-white/15 dark:bg-white/[0.08] dark:text-slate-100">
                {stage}
              </span>
              {idx < WORKFLOW_STAGES.length - 1 && (
                <span className="h-px w-2 bg-blue-500/45 dark:bg-cyan-300/45" />
              )}
            </div>
          ))}
        </div>
      </GlassCard>
    </div>
  );
}

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    isAuthenticated,
    isAuthenticating,
    error,
    notice,
    signInWithGoogle,
    signInWithEmail,
    clearFeedback,
    setAuthError,
    setAuthNotice,
  } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [mode, setMode] = useState('login'); // 'login' | 'forgot'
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
    if (!trimmed) return 'Please enter your work email address.';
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
        'If an authorized Account Manager account matches that email, password reset instructions have been sent.',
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
    <div className="relative flex min-h-screen flex-col overflow-x-clip">
      <AmbientBackground videoSrc={AMBIENT_VIDEO_URL} />

      {/* Clean header */}
      <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between px-6 pt-6 pb-2 sm:px-8 sm:pt-8">
        <BrandLogo size="md" />
        <ThemeToggle />
      </header>

      {/* Main composition */}
      <main className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 items-center px-6 py-8 sm:px-8 sm:py-10">
        <div className="grid w-full grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-14">
          {/* LEFT: Hero storytelling + floating glass elements */}
          <AnimatedSection className="hidden lg:col-span-6 lg:block">
            <h1 className="max-w-lg text-[46px] leading-[1.08] font-semibold tracking-[-0.035em] text-slate-900 dark:text-white">
              Turn account signals into{' '}
              <span className="gp-text-gradient">revenue opportunities.</span>
            </h1>

            <p className="mt-5 max-w-[440px] text-[15.5px] leading-[1.66] text-slate-600 dark:text-slate-300/90">
              GrowthPilot AI helps Account Managers discover cross-sell and upsell potential,
              explain AI recommendations, and approve customer outreach.
            </p>

            <ul className="mt-7 space-y-3">
              {CORE_CAPABILITIES.map(({ icon: Icon, label }) => (
                <li
                  key={label}
                  className="flex items-center gap-3 text-[14px] font-medium text-slate-800 dark:text-slate-200"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/75 bg-white/60 text-blue-600 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_6px_16px_-8px_rgba(37,99,235,0.3)] backdrop-blur-md dark:border-white/15 dark:bg-white/[0.08] dark:text-cyan-300 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span>{label}</span>
                </li>
              ))}
            </ul>

            <OpportunityGlassCluster />
          </AnimatedSection>

          {/* RIGHT: Optical frosted-glass authentication panel */}
          <AnimatedSection delay={80} className="relative mx-auto w-full max-w-[432px] lg:col-span-6 lg:mr-0 lg:ml-auto">
            {/* Sculpted luminous spheres peeking directly behind the login glass edge */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-12 -right-10 h-44 w-44 rounded-full opacity-85 dark:opacity-80"
              style={{
                background:
                  'radial-gradient(circle at 34% 30%, #93c5fd 0%, #3b82f6 44%, #7c3aed 82%, transparent 100%)',
                filter: 'blur(6px)',
              }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-10 -left-10 h-36 w-36 rounded-full opacity-80 dark:opacity-75"
              style={{
                background:
                  'radial-gradient(circle at 36% 32%, #a5f3fc 0%, #06b6d4 48%, #3b82f6 84%, transparent 100%)',
                filter: 'blur(6px)',
              }}
            />

            <GlassPanel className="relative z-10">
              {mode === 'login' ? (
                <>
                  <div className="mb-7">
                    <h2 className="text-[24px] font-semibold tracking-[-0.028em] text-slate-900 dark:text-white">
                      Sign in
                    </h2>
                    <p className="mt-1 text-[13.5px] text-slate-600 dark:text-slate-300/80">
                      Continue to your GrowthPilot AI workspace.
                    </p>
                  </div>

                  {(error || notice) && (
                    <div className="mb-5">
                      {error ? (
                        <AuthAlert
                          variant="error"
                          message={error.message}
                          onDismiss={clearFeedback}
                        />
                      ) : (
                        <AuthAlert
                          variant={notice.type || 'info'}
                          message={notice.message}
                          onDismiss={clearFeedback}
                        />
                      )}
                    </div>
                  )}

                  <form onSubmit={handleLoginSubmit} noValidate className="space-y-4">
                    <GlassInput
                      id="email"
                      label="Email address"
                      type="email"
                      value={email}
                      onChange={handleEmailChange}
                      disabled={isBusy}
                      autoComplete="email"
                      required
                      error={fieldErrors.email}
                      placeholder="name@company.com"
                    />

                    <PasswordInput
                      id="password"
                      label="Password"
                      value={password}
                      onChange={handlePasswordChange}
                      disabled={isBusy}
                      error={fieldErrors.password}
                      labelAction={
                        <button
                          type="button"
                          onClick={() => switchMode('forgot')}
                          disabled={isBusy}
                          className="text-xs font-medium text-blue-600 transition-colors hover:text-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 disabled:opacity-50 dark:text-cyan-300 dark:hover:text-cyan-200"
                        >
                          Forgot password?
                        </button>
                      }
                    />

                    <div className="pt-0.5">
                      <label className="group inline-flex cursor-pointer items-center gap-2.5 select-none">
                        <span className="relative flex h-4 w-4 items-center justify-center">
                          <input
                            type="checkbox"
                            checked={rememberMe}
                            onChange={(e) => setRememberMe(e.target.checked)}
                            disabled={isBusy}
                            className="peer h-4 w-4 cursor-pointer appearance-none rounded border border-slate-400/50 bg-white/60 backdrop-blur-sm transition-all checked:border-blue-600 checked:bg-blue-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 disabled:opacity-60 dark:border-white/25 dark:bg-white/10 dark:checked:border-blue-500 dark:checked:bg-blue-500"
                          />
                          <Check
                            className="pointer-events-none absolute h-3 w-3 text-white opacity-0 transition-opacity peer-checked:opacity-100"
                            strokeWidth={3}
                            aria-hidden="true"
                          />
                        </span>
                        <span className="text-[13px] text-slate-700 transition-colors group-hover:text-slate-950 dark:text-slate-300 dark:group-hover:text-white">
                          Remember me
                        </span>
                      </label>
                    </div>

                    <GlassButton
                      type="submit"
                      variant="primary"
                      disabled={isBusy}
                      className="mt-2 h-11 w-full text-sm font-semibold"
                    >
                      {isAuthenticating ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                          <span>Signing in…</span>
                        </>
                      ) : (
                        <span>Sign In</span>
                      )}
                    </GlassButton>
                  </form>

                  <div className="my-6 flex items-center gap-3" role="separator" aria-label="or">
                    <span className="h-px flex-1 bg-slate-900/10 dark:bg-white/12" />
                    <span className="text-[11px] font-semibold tracking-[0.09em] text-slate-500 uppercase dark:text-slate-400">
                      OR
                    </span>
                    <span className="h-px flex-1 bg-slate-900/10 dark:bg-white/12" />
                  </div>

                  <GoogleSignInButton
                    disabled={isBusy}
                    onCredential={handleGoogleCredential}
                    onError={(code, message) => setAuthError(code, message)}
                  />
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className="mb-5 inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 transition-colors hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Back to sign in</span>
                  </button>

                  <div className="mb-6">
                    <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl border border-white/70 bg-blue-500/15 text-blue-600 dark:border-white/15 dark:bg-blue-400/15 dark:text-cyan-300">
                      <MailCheck className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <h2 className="text-[22px] font-semibold tracking-[-0.025em] text-slate-900 dark:text-white">
                      Reset password
                    </h2>
                    <p className="mt-1 text-[13.5px] text-slate-600 dark:text-slate-300/80">
                      Enter your work email to request a reset link.
                    </p>
                  </div>

                  {(error || notice) && (
                    <div className="mb-5">
                      {error ? (
                        <AuthAlert variant="error" message={error.message} onDismiss={clearFeedback} />
                      ) : (
                        <AuthAlert
                          variant={notice.type || 'info'}
                          message={notice.message}
                          onDismiss={clearFeedback}
                        />
                      )}
                    </div>
                  )}

                  <form onSubmit={handleForgotSubmit} noValidate className="space-y-4">
                    <GlassInput
                      id="reset-email"
                      label="Email address"
                      type="email"
                      value={email}
                      onChange={handleEmailChange}
                      disabled={isBusy}
                      autoComplete="email"
                      required
                      error={fieldErrors.email}
                      placeholder="name@company.com"
                    />

                    <GlassButton
                      type="submit"
                      variant="primary"
                      disabled={isBusy}
                      className="h-11 w-full text-sm font-semibold"
                    >
                      {isResetSubmitting ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                          <span>Sending…</span>
                        </>
                      ) : (
                        <span>Request reset link</span>
                      )}
                    </GlassButton>
                  </form>
                </>
              )}
            </GlassPanel>
          </AnimatedSection>
        </div>
      </main>

      {/* Subtle footer */}
      <footer className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-center px-6 py-5 text-xs text-slate-500 sm:justify-start sm:px-8 dark:text-slate-400/80">
        <span>© {new Date().getFullYear()} GrowthPilot AI</span>
      </footer>
    </div>
  );
}
