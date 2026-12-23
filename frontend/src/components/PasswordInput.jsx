import { Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';
import { GlassInput } from './glass/GlassInput';

/**
 * Frosted-glass password field with accessible show/hide toggle.
 * Built directly on GlassInput so focus lighting & error styles match the system.
 */
export function PasswordInput({
  id = 'password',
  label = 'Password',
  value,
  onChange,
  disabled = false,
  autoComplete = 'current-password',
  error = '',
  labelAction = null,
}) {
  const [visible, setVisible] = useState(false);

  return (
    <GlassInput
      id={id}
      label={label}
      labelAction={labelAction}
      type={visible ? 'text' : 'password'}
      value={value}
      onChange={onChange}
      disabled={disabled}
      autoComplete={autoComplete}
      required
      error={error}
      placeholder="Enter your password"
      rightSlot={
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          disabled={disabled}
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
          className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-xl text-slate-400 transition-colors hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-blue-500 disabled:cursor-not-allowed disabled:opacity-50 dark:text-slate-500 dark:hover:text-slate-200"
        >
          {visible ? (
            <EyeOff className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Eye className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      }
    />
  );
}
