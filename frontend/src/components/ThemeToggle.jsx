import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

/**
 * Animated frosted-glass pill toggle between Light (default) and Dark themes.
 */
export function ThemeToggle({ className = '' }) {
  const { isDark, toggleTheme } = useTheme();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      role="switch"
      aria-checked={isDark}
      aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      className={`gp-btn-glass relative inline-flex h-10 items-center gap-1 rounded-full p-1 text-xs font-medium select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 ${className}`}
    >
      {/* Sliding frosted highlight thumb */}
      <span
        aria-hidden="true"
        className={`absolute top-1 left-1 h-8 w-8 rounded-full transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isDark
            ? 'translate-x-9 bg-gradient-to-br from-blue-500/80 to-violet-600/80 shadow-[0_4px_14px_rgba(99,102,241,0.45),inset_0_1px_0_rgba(255,255,255,0.35)]'
            : 'translate-x-0 bg-gradient-to-br from-white to-blue-50 shadow-[0_4px_12px_rgba(30,58,138,0.16),inset_0_1px_0_rgba(255,255,255,1)]'
        }`}
      />
      <span
        className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
          !isDark ? 'text-amber-500' : 'text-slate-400'
        }`}
      >
        <Sun className="h-4 w-4" aria-hidden="true" />
      </span>
      <span
        className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
          isDark ? 'text-white' : 'text-slate-400'
        }`}
      >
        <Moon className="h-4 w-4" aria-hidden="true" />
      </span>
    </button>
  );
}
