'use client';

import { useId } from 'react';
import { normalizeInputDigits } from '@/utils/input-digits';
import { MessageSquareText } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { maxCartNoteLength } from '@/lib/cart-notes';
import { cartStore } from '@/lib/cart-store';
import { useCart } from './use-cart';

export function CartItemNotes({
  lineKey,
  name,
}: {
  lineKey: string;
  name: string;
}) {
  const t = useTranslations('Cart');
  const id = useId();
  const note = useCart((state) => state.notes[lineKey] ?? '');
  return (
    <details className="group col-span-full border-t pt-3">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-lg text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
        <span>{t(note ? 'editNotes' : 'addNotes')}</span>
        <MessageSquareText
          aria-hidden="true"
          className="size-5 shrink-0 text-brand-readable"
        />
      </summary>
      <div className="space-y-2 pb-1 pt-2">
        <label htmlFor={id} className="sr-only">
          {t('notesFor', { name })}
        </label>
        <textarea
          onInputCapture={normalizeInputDigits}
          id={id}
          rows={3}
          maxLength={maxCartNoteLength}
          value={note}
          placeholder={t('notesPlaceholder')}
          aria-describedby={`${id}-count`}
          onChange={(event) =>
            cartStore.getState().setNote(lineKey, event.target.value)
          }
          className="w-full resize-y rounded-xl border border-input bg-background p-3 text-base outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50"
        />
        <p
          id={`${id}-count`}
          className="text-end text-xs tabular-nums text-muted-foreground"
        >
          {t('notesCount', { count: note.length, max: maxCartNoteLength })}
        </p>
      </div>
    </details>
  );
}
