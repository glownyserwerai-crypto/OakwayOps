import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Delete, ShieldCheck } from 'lucide-react';
import { AccessSession, authenticatePin } from '../../config/access';

interface PinAccessGateProps {
  onAuthenticated: (session: AccessSession) => void;
}

const KEYPAD_DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;

export const PinAccessGate: React.FC<PinAccessGateProps> = ({ onAuthenticated }) => {
  const [digits, setDigits] = useState<string>('');
  const [errorVisible, setErrorVisible] = useState(false);
  const [shaking, setShaking] = useState(false);
  const [busy, setBusy] = useState(false);
  const digitsRef = useRef<string>('');
  const timerRef = useRef<number | null>(null);

  const clearPendingTimers = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => clearPendingTimers, [clearPendingTimers]);

  const submitPin = useCallback(
    (candidate: string) => {
      setBusy(true);
      clearPendingTimers();

      // Brief 110ms beat so the 4th dot visibly fills before unlocking or rejecting
      timerRef.current = window.setTimeout(() => {
        const session = authenticatePin(candidate);
        if (session) {
          digitsRef.current = '';
          setErrorVisible(false);
          setShaking(false);
          setBusy(false);
          onAuthenticated(session);
          return;
        }

        setErrorVisible(true);
        setShaking(true);
        timerRef.current = window.setTimeout(() => {
          digitsRef.current = '';
          setDigits('');
          setShaking(false);
          setBusy(false);
        }, 420);
      }, 110);
    },
    [clearPendingTimers, onAuthenticated]
  );

  const handleDigitPress = useCallback(
    (digit: string) => {
      if (busy || digitsRef.current.length >= 4) return;
      const next = digitsRef.current + digit;
      digitsRef.current = next;
      setErrorVisible(false);
      setDigits(next);
      if (next.length === 4) {
        submitPin(next);
      }
    },
    [busy, submitPin]
  );

  const handleBackspace = useCallback(() => {
    if (busy || digitsRef.current.length === 0) return;
    const next = digitsRef.current.slice(0, -1);
    digitsRef.current = next;
    setErrorVisible(false);
    setDigits(next);
  }, [busy]);

  const handleClear = useCallback(() => {
    if (busy) return;
    digitsRef.current = '';
    setErrorVisible(false);
    setDigits('');
  }, [busy]);

  // Support physical keyboard number entry on desktop
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (/^[0-9]$/.test(event.key)) {
        event.preventDefault();
        handleDigitPress(event.key);
      } else if (event.key === 'Backspace') {
        event.preventDefault();
        handleBackspace();
      } else if (event.key === 'Escape') {
        event.preventDefault();
        handleClear();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleDigitPress, handleBackspace, handleClear]);

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-slate-950 px-5 py-8 text-slate-100 pt-safe pb-safe">
      <div className="w-full max-w-[340px]">
        {/* Brand & Header */}
        <div className="flex flex-col items-center text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-slate-800 bg-slate-900 shadow-lg">
            <img
              src="/icon.svg"
              alt="Oakway OpsHub"
              className="h-11 w-11 rounded-xl"
            />
          </div>

          <div className="mt-5 font-mono text-[11px] font-semibold tracking-[0.2em] text-amber-400 uppercase">
            OAKWAY STORAGE | POINTER GROUP
          </div>
          <h1 className="mt-1.5 font-display text-xl font-bold tracking-tight text-slate-50">
            OpsHub Secure Access
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            Enter your 4-digit authorised personnel PIN
          </p>
        </div>

        {/* 4-Dot PIN Indicator */}
        <div className="mt-7 flex flex-col items-center">
          <div
            role="status"
            aria-label={`PIN entry: ${digits.length} of 4 digits entered`}
            className={`flex items-center gap-4 ${shaking ? 'animate-pin-shake' : ''}`}
          >
            {[0, 1, 2, 3].map((idx) => {
              const filled = idx < digits.length;
              return (
                <span
                  key={idx}
                  aria-hidden="true"
                  className={`h-3.5 w-3.5 rounded-full border transition-all duration-150 ${
                    errorVisible
                      ? 'border-rose-400 bg-rose-500/80'
                      : filled
                      ? 'scale-110 border-sky-400 bg-sky-400 shadow-[0_0_12px_rgba(56,189,248,0.45)]'
                      : 'border-slate-700 bg-slate-900'
                  }`}
                />
              );
            })}
          </div>

          <div className="mt-3 flex h-5 items-center justify-center" aria-live="polite">
            {errorVisible ? (
              <span className="text-xs font-medium text-rose-400">Unauthorised PIN</span>
            ) : (
              <span className="flex items-center gap-1.5 text-[11px] text-slate-500">
                <ShieldCheck className="h-3.5 w-3.5 text-slate-600" />
                <span>Role-routed executive &amp; field access</span>
              </span>
            )}
          </div>
        </div>

        {/* Mobile-First Custom Numeric Keypad */}
        <div
          role="group"
          aria-label="Numeric PIN keypad"
          className="mt-6 grid grid-cols-3 gap-3"
        >
          {KEYPAD_DIGITS.map((digit) => (
            <button
              key={digit}
              type="button"
              disabled={busy}
              onClick={() => handleDigitPress(digit)}
              aria-label={`Digit ${digit}`}
              className="flex min-h-[60px] items-center justify-center rounded-2xl border border-slate-800 bg-slate-900 font-mono text-2xl font-semibold tabular-nums text-slate-100 transition-colors hover:border-slate-700 hover:bg-slate-800/90 active:scale-[0.97] active:border-sky-500/50 active:bg-slate-800 disabled:opacity-60"
            >
              {digit}
            </button>
          ))}

          {/* Bottom Row: Clear, 0, Backspace */}
          <button
            type="button"
            disabled={busy || digits.length === 0}
            onClick={handleClear}
            aria-label="Clear PIN"
            className="flex min-h-[60px] items-center justify-center rounded-2xl border border-slate-800/80 bg-slate-950 text-xs font-semibold tracking-wide text-slate-400 uppercase transition-colors hover:border-slate-700 hover:text-slate-200 active:scale-[0.97] disabled:opacity-35"
          >
            Clear
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => handleDigitPress('0')}
            aria-label="Digit 0"
            className="flex min-h-[60px] items-center justify-center rounded-2xl border border-slate-800 bg-slate-900 font-mono text-2xl font-semibold tabular-nums text-slate-100 transition-colors hover:border-slate-700 hover:bg-slate-800/90 active:scale-[0.97] active:border-sky-500/50 active:bg-slate-800 disabled:opacity-60"
          >
            0
          </button>

          <button
            type="button"
            disabled={busy || digits.length === 0}
            onClick={handleBackspace}
            aria-label="Delete last digit"
            className="flex min-h-[60px] items-center justify-center rounded-2xl border border-slate-800/80 bg-slate-950 text-slate-300 transition-colors hover:border-slate-700 hover:text-white active:scale-[0.97] disabled:opacity-35"
          >
            <Delete className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-7 text-center text-[11px] text-slate-600">
          Authorised internal engineering &amp; director portal
        </p>
      </div>
    </div>
  );
};
