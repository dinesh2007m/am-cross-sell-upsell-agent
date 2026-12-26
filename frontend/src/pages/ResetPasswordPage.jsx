import { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Eye, EyeOff, KeyRound, Loader2, Lock } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AuthAlert } from '../components/AuthAlert';
import { ThemeToggle } from '../components/ThemeToggle';
import { useTheme } from '../context/ThemeContext';
import { confirmPasswordReset } from '../services/authService';

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { isDark } = useTheme();
  const token = (searchParams.get('token') || '').trim();

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (!success) return undefined;
    const timer = window.setTimeout(() => {
      navigate('/login', { replace: true });
    }, 1800);
    return () => window.clearTimeout(timer);
  }, [success, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!token) {
      setError('This reset link is missing a valid token. Please request a new password reset email.');
      return;
    }
    if (newPassword.length < 8) {
      setError('Your new password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const data = await confirmPasswordReset({ token, newPassword });
      setSuccess(
        data?.message || 'Password updated successfully. You can now sign in with your new password.',
      );
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setError(err.message || 'This reset link is invalid, expired, or has already been used.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className={`relative flex min-h-screen w-full items-center justify-center p-4 sm:p-8 ${
        isDark
          ? 'bg-gradient-to-br from-[#130b29] via-[#1c103b] to-[#110a24]'
          : 'bg-gradient-to-br from-[#b49df6] via-[#c2b0f9] to-[#ae95f5]'
      }`}
    >
      <div className="absolute top-5 right-5 z-20">
        <ThemeToggle />
      </div>

      <div className="w-full max-w-[430px] rounded-[28px] bg-gradient-to-br from-[#8458F6] via-[#774BF2] to-[#6B3EE8] p-8 text-white shadow-[0_32px_90px_-24px_rgba(45,19,112,0.48)] sm:p-10">
        <Link
          to="/login"
          className="mb-6 inline-flex items-center gap-1.5 text-xs font-medium text-white/85 transition-colors hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to sign in</span>
        </Link>

        <div className="mb-6">
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-white/20 ring-1 ring-white/30">
            {success ? (
              <CheckCircle2 className="h-5 w-5 text-emerald-200" aria-hidden="true" />
            ) : (
              <KeyRound className="h-5 w-5 text-white" aria-hidden="true" />
            )}
          </div>
          <h1 className="text-[26px] font-semibold tracking-[-0.025em] text-white">
            Set new password
          </h1>
          <p className="mt-1.5 text-[13.5px] text-purple-100/90">
            Choose a strong password for your GrowthPilot AI account.
          </p>
        </div>

        {(error || success) && (
          <div className="mb-5">
            <AuthAlert
              variant={error ? 'error' : 'success'}
              message={error || success}
              onDismiss={() => {
                setError('');
                setSuccess('');
              }}
            />
          </div>
        )}

        {!success ? (
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div>
              <label
                htmlFor="new-password"
                className="mb-1.5 block text-[12.5px] font-medium text-white/95"
              >
                New password
              </label>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-white/75"
                  aria-hidden="true"
                />
                <input
                  id="new-password"
                  type={showPassword ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  disabled={submitting || !token}
                  autoComplete="new-password"
                  placeholder="At least 8 characters"
                  className="h-11 w-full rounded-lg border border-white/20 bg-white/25 pr-11 pl-10 text-[13.5px] text-white placeholder:text-white/75 backdrop-blur-sm outline-none focus:border-white/75 focus:bg-white/30 focus:ring-2 focus:ring-white/25 disabled:opacity-60"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-white/75 hover:text-white"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="confirm-password"
                className="mb-1.5 block text-[12.5px] font-medium text-white/95"
              >
                Confirm new password
              </label>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-white/75"
                  aria-hidden="true"
                />
                <input
                  id="confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  disabled={submitting || !token}
                  autoComplete="new-password"
                  placeholder="Repeat your new password"
                  className="h-11 w-full rounded-lg border border-white/20 bg-white/25 pr-3.5 pl-10 text-[13.5px] text-white placeholder:text-white/75 backdrop-blur-sm outline-none focus:border-white/75 focus:bg-white/30 focus:ring-2 focus:ring-white/25 disabled:opacity-60"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || !token}
              className="mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-full border border-white bg-white px-6 text-[14px] font-semibold text-[#6B3EE8] shadow-md transition hover:bg-purple-50 disabled:opacity-65"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Updating password…</span>
                </>
              ) : (
                <span>Update Password</span>
              )}
            </button>
          </form>
        ) : (
          <div className="space-y-3">
            <p className="text-center text-xs text-purple-100/90">
              Redirecting to Sign In…
            </p>
            <Link
              to="/login"
              className="flex h-11 w-full items-center justify-center rounded-full border border-white bg-white px-6 text-[14px] font-semibold text-[#6B3EE8] shadow-md transition hover:bg-purple-50"
            >
              Go to Sign In
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
