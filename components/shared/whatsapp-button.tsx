'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';

export function WhatsAppButton({ number }: { number: string }) {
  const t = useTranslations('WhatsApp');
  const digits = number.replace(/\D/g, '');

  if (!digits) return null;

  return (
    <Link
      href={`https://wa.me/${digits}?text=${encodeURIComponent(t('message'))}`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={t('aria-label')}
      className="fixed end-4 bottom-[calc(max(1rem,env(safe-area-inset-bottom))+5rem)] z-40 size-14 rounded-full shadow-lg transition-transform duration-200 hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring motion-reduce:transform-none motion-reduce:transition-none sm:end-6 sm:bottom-24"
    >
      <svg
        width="56"
        height="56"
        viewBox="0 0 32 32"
        fill="none"
        aria-hidden="true"
      >
        <circle cx="16" cy="16" r="16" fill="#25D366" />
        <path
          fill="white"
          d="M24.1 7.9a11.4 11.4 0 0 0-18 13.7L4.5 27.5l6-1.6A11.4 11.4 0 0 0 24.1 7.9ZM16 25.4a9.4 9.4 0 0 1-4.8-1.3l-.3-.2-3.6 1 1-3.5-.2-.4A9.4 9.4 0 1 1 16 25.4Zm5.2-7c-.3-.1-1.7-.8-2-.9-.2-.1-.4-.1-.6.2l-.9 1c-.2.2-.3.2-.6.1a7.7 7.7 0 0 1-2.3-1.4 8.6 8.6 0 0 1-1.6-2c-.2-.3 0-.4.1-.6l.4-.5.3-.5c.1-.2 0-.4 0-.5l-.9-2c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.5 0-.7.3-.3.3-1 1-1 2.4s1 2.7 1.2 2.9c.1.2 2 3 4.8 4.2.7.3 1.2.5 1.6.6.7.2 1.3.2 1.8.1.5-.1 1.7-.7 1.9-1.4.2-.7.2-1.3.2-1.4-.1-.1-.3-.2-.6-.3Z"
        />
      </svg>
    </Link>
  );
}
