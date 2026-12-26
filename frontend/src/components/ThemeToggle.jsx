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
      className={`gp-btn-glass relative inline-flex h-10 items-center gap-1 rounded-full p-1 text-xs font-medium select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fuchsia-500 ${className}`}
    >
      <span
        aria-hidden="true"
        className={`absolute top-1 left-1 h-8 w-8 rounded-full transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isDark
            ? 'translate-x-9 bg-gradient-to-br from-violet-500 to-fuchsia-500 shadow-[0_4px_16px_rgba(217,70,239,0.52),inset_0_1px_0_rgba(255,255,255,0.4)]'
            : 'translate-x-0 bg-gradient-to-br from-white to-purple-50 shadow-[0_4px_12px_rgba(88,28,135,0.18),inset_0_1px_0_rgba(255,255,255,1)]'
        }`}
      />
      <span
        className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
          !isDark ? 'text-amber-500' : 'text-purple-200/50'
        }`}
      >
        <Sun className="h-4 w-4" aria-hidden="true" />
      </span>
      <span
        className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
          isDark ? 'text-white' : 'text-purple-900/40'
        }`}
      >
        <Moon className="h-4 w-4" aria-hidden="true" />
      </span>
    </button>
  );
}
