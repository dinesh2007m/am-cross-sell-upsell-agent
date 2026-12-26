/**
 * GrowthPilot AI luminous purple-pink prism emblem + wordmark.
 */
export function BrandLogo({ size = 'md', showTagline = false }) {
  const iconDim = size === 'lg' ? 'h-10 w-10' : 'h-9 w-9';
  const titleSize = size === 'lg' ? 'text-xl' : 'text-[17px]';

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div
        className={`${iconDim} relative flex shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#A855F7] via-[#9333EA] to-[#EC4899] shadow-[0_8px_24px_-6px_rgba(192,38,211,0.6),inset_0_1px_0_rgba(255,255,255,0.48)] ring-1 ring-white/25`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" className="h-[58%] w-[58%]" fill="none">
          <path
            d="M4.5 16.5L10.2 10.8L13.8 14.4L19.5 7.5"
            stroke="#FFFFFF"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M14.5 7.5H19.5V12.5"
            stroke="#FBCFE8"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      <div className="flex flex-col leading-none">
        <span className={`${titleSize} font-semibold tracking-[-0.025em] text-[#1a0b2e] dark:text-white`}>
          GrowthPilot <span className="gp-text-gradient font-bold">AI</span>
        </span>
        {showTagline && (
          <span className="mt-1 text-[11px] font-medium tracking-[0.01em] text-[#6d5885] dark:text-[#a995c2]">
            Intelligent Sales Opportunity Platform
          </span>
        )}
      </div>
    </div>
  );
}
