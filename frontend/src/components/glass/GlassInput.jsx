import { forwardRef } from 'react';

/**
 * Translucent glass input with focus-responsive rim lighting and accessible errors.
 */
export const GlassInput = forwardRef(function GlassInput(
  { id, label, labelAction = null, error = '', className = '', rightSlot = null, ...props },
  ref,
) {
  return (
    <div>
      {(label || labelAction) && (
        <div className="mb-1.5 flex items-center justify-between">
          {label && (
            <label
              htmlFor={id}
              className="block text-[13px] font-medium text-slate-700 dark:text-slate-200"
            >
              {label}
            </label>
          )}
          {labelAction}
        </div>
      )}

      <div className="relative">
        <input
          ref={ref}
          id={id}
          name={props.name || id}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          className={`gp-input h-11 w-full rounded-xl px-3.5 text-sm placeholder:text-slate-400 disabled:cursor-not-allowed disabled:opacity-60 dark:placeholder:text-slate-500 ${
            rightSlot ? 'pr-11' : ''
          } ${error ? 'gp-input-error' : ''} ${className}`}
          {...props}
        />
        {rightSlot}
      </div>

      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-xs text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
});
