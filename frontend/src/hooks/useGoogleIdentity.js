import { useCallback, useEffect, useRef, useState } from 'react';
import { authConfig, isGoogleOAuthConfigured } from '../config/authConfig';

/**
 * Dynamically loads the official Google Identity Services (GIS) client library
 * once and initializes it only when VITE_GOOGLE_CLIENT_ID is configured.
 *
 * Important:
 * - Do NOT set `script.crossOrigin = 'anonymous'` on `gsi/client`. Google serves
 *   the script with `Cross-Origin-Resource-Policy: cross-origin` and without
 *   `Access-Control-Allow-Origin`, so CORS-mode script tags are blocked by browsers.
 * - Never logs the returned ID token (`response.credential`).
 * - Immediately forwards the credential to the backend verification callback.
 */

const GIS_LOAD_TIMEOUT_MS = 12000;
let gsiScriptPromise = null;

function loadGoogleIdentityScript({ forceReload = false } = {}) {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Browser window is unavailable.'));
  }

  if (window.google?.accounts?.id) {
    return Promise.resolve(window.google);
  }

  if (forceReload) {
    const staleScript = document.querySelector(`script[src="${authConfig.googleGsiScriptUrl}"]`);
    if (staleScript) {
      staleScript.remove();
    }
    gsiScriptPromise = null;
  }

  if (gsiScriptPromise) {
    return gsiScriptPromise;
  }

  gsiScriptPromise = new Promise((resolve, reject) => {
    let settled = false;
    let timeoutId = null;

    const cleanup = () => {
      if (timeoutId) {
        window.clearTimeout(timeoutId);
        timeoutId = null;
      }
    };

    const fail = (message, scriptEl) => {
      if (settled) return;
      settled = true;
      cleanup();
      gsiScriptPromise = null;
      if (scriptEl && scriptEl.parentNode) {
        scriptEl.remove();
      }
      reject(new Error(message));
    };

    const succeed = () => {
      if (settled) return;
      if (window.google?.accounts?.id) {
        settled = true;
        cleanup();
        resolve(window.google);
      } else {
        fail('Google Identity Services loaded without initializing.', script);
      }
    };

    let script = document.querySelector(`script[src="${authConfig.googleGsiScriptUrl}"]`);

    if (script) {
      if (window.google?.accounts?.id) {
        succeed();
        return;
      }
      script.addEventListener('load', succeed, { once: true });
      script.addEventListener('error', () => fail('Failed to load Google Identity Services.', script), {
        once: true,
      });
    } else {
      script = document.createElement('script');
      script.src = authConfig.googleGsiScriptUrl;
      script.async = true;
      script.defer = true;
      // Intentionally omit `crossOrigin` so browser uses standard no-cors script loading.
      script.addEventListener('load', succeed, { once: true });
      script.addEventListener('error', () => fail('Failed to load Google Identity Services.', script), {
        once: true,
      });
      document.head.appendChild(script);
    }

    timeoutId = window.setTimeout(() => {
      fail('Timed out while loading Google Identity Services.', script);
    }, GIS_LOAD_TIMEOUT_MS);
  });

  return gsiScriptPromise;
}

export function useGoogleIdentity({
  wrapperRef,
  containerRef,
  isDark,
  disabled,
  onCredential,
  onError,
}) {
  const [sdkState, setSdkState] = useState(
    isGoogleOAuthConfigured ? 'loading' : 'unconfigured',
  );
  const [retryCount, setRetryCount] = useState(0);
  const [loadErrorMessage, setLoadErrorMessage] = useState('');
  const callbackRef = useRef(onCredential);
  const errorRef = useRef(onError);
  const initializedRef = useRef(false);
  const lastWidthRef = useRef(0);

  useEffect(() => {
    callbackRef.current = onCredential;
    errorRef.current = onError;
  }, [onCredential, onError]);

  const retry = useCallback(() => {
    if (!isGoogleOAuthConfigured) return;
    setLoadErrorMessage('');
    setSdkState('loading');
    setRetryCount((prev) => prev + 1);
  }, []);

  useEffect(() => {
    if (!isGoogleOAuthConfigured) {
      setSdkState('unconfigured');
      return undefined;
    }

    let isCancelled = false;
    const isRetryAttempt = retryCount > 0;

    const getTargetWidth = () => {
      const wrapperWidth =
        wrapperRef?.current?.clientWidth || containerRef.current?.clientWidth || 368;
      // Google Identity Services supports button widths between 200px and 400px
      return Math.min(Math.max(Math.floor(wrapperWidth), 200), 400);
    };

    const renderGoogleButton = (force = false) => {
      const container = containerRef.current;
      if (!container || !window.google?.accounts?.id || isCancelled) {
        return;
      }

      const width = getTargetWidth();
      if (!force && lastWidthRef.current === width && container.childElementCount > 0) {
        return;
      }

      lastWidthRef.current = width;
      container.innerHTML = '';

      window.google.accounts.id.renderButton(container, {
        type: 'standard',
        theme: isDark ? 'filled_black' : 'outline',
        size: 'large',
        text: 'continue_with',
        shape: 'rectangular',
        logo_alignment: 'left',
        width,
      });
    };

    loadGoogleIdentityScript({ forceReload: isRetryAttempt })
      .then((google) => {
        if (isCancelled) return;

        if (!initializedRef.current) {
          google.accounts.id.initialize({
            client_id: authConfig.googleClientId,
            callback: (response) => {
              if (!response?.credential) {
                errorRef.current?.('Google did not return a sign-in credential. Please try again.');
                return;
              }
              // Forward token directly to backend verification; never log or persist it.
              callbackRef.current?.(response.credential);
            },
            auto_select: false,
            cancel_on_tap_outside: true,
            context: 'signin',
            ux_mode: 'popup',
          });
          initializedRef.current = true;
        }

        renderGoogleButton(true);
        setLoadErrorMessage('');
        setSdkState('ready');
      })
      .catch((err) => {
        if (!isCancelled) {
          setLoadErrorMessage(
            err?.message ||
              'Unable to load Google Identity Services. Check your network connection or content blocker.',
          );
          setSdkState('error');
        }
      });

    let resizeObserver = null;
    if (typeof ResizeObserver !== 'undefined' && wrapperRef?.current) {
      resizeObserver = new ResizeObserver(() => {
        if (!disabled && window.google?.accounts?.id && initializedRef.current) {
          renderGoogleButton(false);
        }
      });
      resizeObserver.observe(wrapperRef.current);
    }

    return () => {
      isCancelled = true;
      resizeObserver?.disconnect();
    };
  }, [wrapperRef, containerRef, isDark, disabled, retryCount]);

  return {
    sdkState,
    isConfigured: isGoogleOAuthConfigured,
    loadErrorMessage,
    retry,
  };
}
