import { useRef } from 'react';
import { Loader2, RefreshCw } from 'lucide-react';
import { AUTH_ERROR_CODES } from '../config/authConfig';
import { useGoogleIdentity } from '../hooks/useGoogleIdentity';
import { useTheme } from '../context/ThemeContext';

/**
 * Official Google multi-color "G" mark per Google Identity branding guidelines.
 */
function GoogleMark() {
  return (
    <svg className="h-[18px] w-[18px] shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
      />
    </svg>
  );
}

/**
 * Renders the official Google Identity Services (GIS) "Continue with Google"
 * button when `VITE_GOOGLE_CLIENT_ID` is configured.
 *
 * Handles loading, safe retry if script loading fails (e.g., offline or
 * content blocker), and clear configuration guidance when unconfigured.
 * Never simulates or fakes authentication.
 */
export function GoogleSignInButton({ disabled = false, onCredential, onError }) {
  const { isDark } = useTheme();
  const wrapperRef = useRef(null);
  const buttonContainerRef = useRef(null);

  const { sdkState, isConfigured, loadErrorMessage, retry } = useGoogleIdentity({
    wrapperRef,
    containerRef: buttonContainerRef,
    isDark,
    disabled,
    onCredential,
    onError: (message) => onError?.(AUTH_ERROR_CODES.INVALID_GOOGLE_CREDENTIAL, message),
  });

  const handleUnconfiguredClick = () => {
    onError?.(
      AUTH_ERROR_CODES.OAUTH_NOT_CONFIGURED,
      'Google Sign-In is not configured yet. Set VITE_GOOGLE_CLIENT_ID in frontend/.env.local and restart the dev server.',
    );
  };

  return (
    <div ref={wrapperRef} className="w-full space-y-2">
      {/* Live GIS mount target (rendered when VITE_GOOGLE_CLIENT_ID is valid) */}
      <div
        className={`relative flex min-h-[44px] w-full items-center justify-center ${
          isConfigured && sdkState === 'ready' ? '' : 'hidden'
        }`}
      >
        <div
          ref={buttonContainerRef}
          className={`flex w-full justify-center overflow-hidden rounded-[6px] transition-opacity ${
            disabled ? 'pointer-events-none opacity-55' : ''
          }`}
        />
      </div>

      {/* Loading state while Google Identity Services initializes */}
      {isConfigured && sdkState === 'loading' && (
        <button
          type="button"
          disabled
          className="flex h-11 w-full items-center justify-center gap-2.5 rounded-xl border border-slate-300/80 bg-white/80 px-4 text-sm font-medium text-slate-600 transition-colors dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300"
        >
          <Loader2 className="h-4 w-4 animate-spin text-[#2563EB] dark:text-blue-400" aria-hidden="true" />
          <span>Loading Google Sign-In…</span>
        </button>
      )}

      {/* Unconfigured state: branded button that explains setup */}
      {!isConfigured && (
        <button
          type="button"
          onClick={handleUnconfiguredClick}
          disabled={disabled}
          className="flex h-11 w-full items-center justify-center gap-3 rounded-xl border border-slate-300/90 bg-white px-4 text-sm font-medium text-[#1F1F1F] shadow-xs transition-all hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 dark:border-white/12 dark:bg-white/[0.05] dark:text-slate-100 dark:hover:border-white/20 dark:hover:bg-white/[0.09]"
        >
          <GoogleMark />
          <span>Continue with Google</span>
        </button>
      )}

      {/* Load error state with real retry action */}
      {isConfigured && sdkState === 'error' && (
        <div className="space-y-2">
          <button
            type="button"
            onClick={retry}
            disabled={disabled}
            className="flex h-11 w-full items-center justify-center gap-2.5 rounded-xl border border-amber-300/80 bg-amber-50/70 px-4 text-sm font-medium text-amber-900 transition-all hover:border-amber-400 hover:bg-amber-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200 dark:hover:bg-amber-500/15"
          >
            <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Retry Google Sign-In</span>
          </button>
          <p className="text-center text-[11.5px] leading-snug text-slate-500 dark:text-slate-400">
            {loadErrorMessage || 'Could not reach accounts.google.com.'} Check your connection or
            browser blocker and retry.
          </p>
        </div>
      )}
    </div>
  );
}
