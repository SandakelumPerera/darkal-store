'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';

const MINIMUM_LOADING_MS = 1500;
type LoadingContextValue = { isLoading: boolean; startLoading: () => () => void };
const LoadingContext = createContext<LoadingContextValue | null>(null);

export function useLoading() {
  const context = useContext(LoadingContext);
  if (!context) throw new Error('useLoading must be used within LoadingProvider');
  return context;
}

export function LoadingProvider({ children }: { children: ReactNode }) {
  const t = useTranslations('Loading');
  const [isLoading, setIsLoading] = useState(true);
  const pending = useRef(new Set<symbol>());
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  const booting = useRef(true);

  // Each operation gets its own completion callback, so overlapping loads cannot
  // hide the screen prematurely. Call the callback in a finally block.
  const startLoading = useCallback(() => {
    const token = Symbol('loading');
    const started = Date.now();
    pending.current.add(token);
    setIsLoading(true);
    let finished = false;
    return () => {
      if (finished) return;
      finished = true;
      const timer = setTimeout(() => {
        timers.current.delete(timer);
        pending.current.delete(token);
        if (!booting.current && pending.current.size === 0) setIsLoading(false);
      }, Math.max(0, MINIMUM_LOADING_MS - (Date.now() - started)));
      timers.current.add(timer);
    };
  }, []);

  useEffect(() => {
    const activeTimers = timers.current;
    const activeOperations = pending.current;
    const timer = setTimeout(() => {
      booting.current = false;
      if (pending.current.size === 0) setIsLoading(false);
    }, MINIMUM_LOADING_MS);
    return () => {
      clearTimeout(timer);
      activeTimers.forEach(clearTimeout);
      activeTimers.clear();
      activeOperations.clear();
    };
  }, []);

  useEffect(() => {
    if (!isLoading) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previous; };
  }, [isLoading]);

  return (
    <LoadingContext.Provider value={{ isLoading, startLoading }}>
      <div inert={isLoading} aria-busy={isLoading}>{children}</div>
      {isLoading && (
        <div role="status" aria-live="polite" aria-label={t('label')} className="fixed inset-0 z-[100] flex min-h-dvh flex-col items-center justify-center gap-8 bg-[#f5eee4] px-6 text-[#6b1d42]">
          <svg viewBox="0 0 120 120" aria-hidden="true" className="size-24 animate-[spin_18s_linear_infinite] motion-reduce:animate-none">
            <defs><linearGradient id="anise-petal" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#e4c8a5" /><stop offset="1" stopColor="#b58760" /></linearGradient></defs>
            {Array.from({ length: 8 }, (_, index) => (
              <g key={index} transform={`rotate(${index * 45} 60 60)`}>
                <path d="M60 60 C40 44 44 19 60 13 C76 19 80 44 60 60Z" fill="url(#anise-petal)" stroke="#b58c69" strokeWidth="0.6" />
                <ellipse cx="60" cy="36" rx="4" ry="10" fill="#92613e" opacity="0.65" />
              </g>
            ))}
            <circle cx="60" cy="60" r="7" fill="#956540" />
          </svg>
          <div className="space-y-3 text-center">
            <p className="font-serif text-2xl italic tracking-[0.18em] rtl:tracking-normal">{t('brand')}</p>
            <p className="text-xs tracking-widest text-[#88664f] rtl:tracking-normal">{t('categories')}</p>
          </div>
          <div aria-hidden="true" className="h-px w-36 overflow-hidden bg-[#dac7b4]">
            <div className="h-full w-1/2 origin-left animate-[loading-sweep_1.5s_ease-in-out_infinite] bg-[#a27043] motion-reduce:animate-none" />
          </div>
          <span className="sr-only">{t('label')}</span>
        </div>
      )}
    </LoadingContext.Provider>
  );
}

// Next.js route loading boundaries use the same screen and minimum duration.
export function RouteLoading() {
  const { startLoading } = useLoading();
  useEffect(() => startLoading(), [startLoading]);
  return null;
}
