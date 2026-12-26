import { AlertCircle, CheckCircle2, Info, TriangleAlert, X } from 'lucide-react';

const VARIANT_STYLES = {
  error: {
    container:
      'border-rose-200/70 bg-rose-500/25 text-white',
    icon: AlertCircle,
    iconColor: 'text-rose-200',
    role: 'alert',
  },
  warning: {
    container:
      'border-amber-200/75 bg-amber-500/25 text-white',
    icon: TriangleAlert,
    iconColor: 'text-amber-200',
    role: 'alert',
  },
  success: {
    container:
      'border-emerald-200/75 bg-emerald-500/25 text-white',
    icon: CheckCircle2,
    iconColor: 'text-emerald-200',
    role: 'status',
  },
  info: {
    container:
      'border-white/40 bg-white/20 text-white',
    icon: Info,
    iconColor: 'text-white',
    role: 'status',
  },
};

/**
 * Translucent glass banner for authentication status & error feedback.
 */
export function AuthAlert({ variant = 'info', message, onDismiss }) {
  if (!message) return null;

  const style = VARIANT_STYLES[variant] || VARIANT_STYLES.info;
  const Icon = style.icon;

  return (
    <div
      role={style.role}
      aria-live={style.role === 'alert' ? 'assertive' : 'polite'}
      className={`animate-alert-in flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-[13px] leading-relaxed backdrop-blur-md ${style.container}`}
    >
      <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${style.iconColor}`} aria-hidden="true" />
      <p className="flex-1">{message}</p>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss message"
          className="mt-0.5 shrink-0 rounded p-0.5 opacity-60 transition hover:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-current"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
