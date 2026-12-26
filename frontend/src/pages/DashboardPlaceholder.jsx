import {
  Activity,
  Building2,
  CheckCircle2,
  Layers,
  LogOut,
  Mail,
  Settings,
} from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BrandLogo } from '../components/BrandLogo';
import {
  AmbientBackground,
  AnimatedSection,
  GlassButton,
  GlassCard,
  GlassPanel,
  LiquidSculpture,
} from '../components/glass';
import { ThemeToggle } from '../components/ThemeToggle';
import { useAuth } from '../context/AuthContext';

/**
 * Planned workspace modules shown with honest status indicators (no fake data).
 * Individual module screens will be connected as FastAPI endpoints come online.
 */
const WORKSPACE_MODULES = [
  {
    icon: Layers,
    title: 'Opportunity Queue',
    description: 'Prioritised cross-sell and upsell candidates awaiting Account Manager review.',
    span: 'md:col-span-2',
    status: 'Planned',
  },
  {
    icon: Building2,
    title: 'Account Details',
    description: 'Entitlements, usage signals, product gaps, and plain-language AI explanations.',
    span: 'md:col-span-1',
    status: 'Planned',
  },
  {
    icon: Mail,
    title: 'Outreach Draft Preview',
    description: 'Editable outreach drafts with explicit Approve, Edit, and Discard controls.',
    span: 'md:col-span-1',
    status: 'Planned',
  },
  {
    icon: Activity,
    title: 'Opportunity Tracking',
    description: 'Lifecycle history and outcome visibility across approved recommendations.',
    span: 'md:col-span-1',
    status: 'Planned',
  },
  {
    icon: Settings,
    title: 'Profile & Settings',
    description: 'Account Manager workspace preferences, session details, and access info.',
    span: 'md:col-span-1',
    status: 'Planned',
  },
];

export function DashboardPlaceholder() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-clip">
      <AmbientBackground showParticles={false} />

      {/* Frosted Glass Top Navigation */}
      <header className="relative z-10 border-b border-white/40 bg-white/45 backdrop-blur-xl dark:border-white/[0.08] dark:bg-[#050816]/45">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <BrandLogo size="sm" />
          <div className="flex items-center gap-3">
            <ThemeToggle />
            <GlassButton
              variant="glass"
              type="button"
              onClick={handleLogout}
              disabled={isLoggingOut}
              className="h-9 px-3.5 text-xs"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isLoggingOut ? 'Signing out…' : 'Sign Out'}</span>
            </GlassButton>
          </div>
        </div>
      </header>

      {/* Main Authenticated Shell */}
      <main className="relative z-10 mx-auto w-full max-w-6xl flex-1 px-6 py-10 sm:py-12">
        <AnimatedSection className="relative">
          {/* Subtle liquid sculpture floating behind the workspace hero panel */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-28 -right-24 z-0 h-[420px] w-[420px] opacity-75"
          >
            <LiquidSculpture />
          </div>

          <GlassPanel tilt padding="p-7 sm:p-9" className="relative z-10">
            <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
              <div className="flex items-start gap-4">
                {user?.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.name || 'User avatar'}
                    referrerPolicy="no-referrer"
                    className="h-14 w-14 shrink-0 rounded-2xl border border-white/60 object-cover shadow-md"
                  />
                ) : (
                  <div
                    aria-hidden="true"
                    className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#8458F6] to-[#EC4899] text-xl font-bold text-white shadow-md"
                  >
                    {(user?.name || user?.email || 'A').charAt(0).toUpperCase()}
                  </div>
                )}

                <div>
                  <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/35 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-800 dark:text-emerald-200">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Authenticated · Session Verified</span>
                  </div>
                  <h1 className="mt-3 text-3xl font-semibold tracking-[-0.03em] text-slate-900 dark:text-white">
                    Welcome, {user?.name || 'Account Manager'}
                  </h1>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                    {user?.email}
                    {user?.role ? ` · ${user.role}` : ''}
                    {user?.authProvider ? ` · Sign-in: ${user.authProvider}` : ''}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-white/60 bg-white/45 px-5 py-3.5 text-xs text-slate-600 backdrop-blur-md dark:border-white/10 dark:bg-white/[0.05] dark:text-slate-300">
                <p className="font-medium text-slate-800 dark:text-slate-100">Auth Test Dashboard</p>
                <p className="mt-0.5">HttpOnly session active · Business modules pending</p>
              </div>
            </div>
          </GlassPanel>
        </AnimatedSection>

        <AnimatedSection delay={100} className="mt-8">
          <h2 className="mb-4 text-xs font-semibold tracking-[0.1em] text-slate-500 uppercase dark:text-slate-400">
            Upcoming Workspace Modules
          </h2>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {WORKSPACE_MODULES.map(({ icon: Icon, title, description, span, status }) => (
              <GlassCard key={title} interactive padding="p-6" className={span}>
                <div className="flex items-start justify-between gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/75 bg-white/55 text-purple-700 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] dark:border-white/15 dark:bg-white/[0.08] dark:text-pink-300">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="rounded-full border border-slate-900/10 bg-white/50 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:border-white/12 dark:bg-white/[0.06] dark:text-slate-300">
                    {status}
                  </span>
                </div>

                <h3 className="mt-5 text-base font-semibold tracking-[-0.015em] text-slate-900 dark:text-white">
                  {title}
                </h3>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-slate-600 dark:text-slate-300/85">
                  {description}
                </p>
              </GlassCard>
            ))}
          </div>
        </AnimatedSection>
      </main>
    </div>
  );
}
