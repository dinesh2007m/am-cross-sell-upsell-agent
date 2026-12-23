import { AlertCircle, CheckCircle2, Info, TriangleAlert, X } from 'lucide-react';

const VARIANT_STYLES = {
  error: {
    container:
      'border-red-300/70 bg-red-500/[0.09] text-red-900 dark:border-red-400/30 dark:bg-red-500/[0.14] dark:text-red-100',
    icon: AlertCircle,
    iconColor: 'text-red-600 dark:text-red-300',
    role: 'alert',
  },
  warning: {
    container:
      'border-amber-300/75 bg-amber-500/[0.1] text-amber-900 dark:border-amber-400/30 dark:bg-amber-500/[0.14] dark:text-amber-100',
    icon: TriangleAlert,
    iconColor: 'text-amber-600 dark:text-amber-300',
    role: 'alert',
  },
  success: {
    container:
      'border-emerald-300/75 bg-emerald-500/[0.1] text-emerald-900 dark:border-emerald-400/30 dark:bg-emerald-500/[0.14] dark:text-emerald-100',
    icon: CheckCircle2,
    iconColor: 'text-emerald-600 dark:text-emerald-300',
    role: 'status',
  },
  info: {
    container:
      'border-blue-300/75 bg-blue-500/[0.09] text-blue-950 dark:border-blue-400/30 dark:bg-blue-500/[0.14] dark:text-blue-100',
    icon: Info,
    iconColor: 'text-blue-600 dark:text-blue-300',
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
