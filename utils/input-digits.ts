import { normalizeDigits } from '@/utils/digits';

/** Normalize before form handlers read the value, preserving the editing caret. */
export function normalizeInputDigits(event: { currentTarget: HTMLInputElement | HTMLTextAreaElement }) {
  const input = event.currentTarget;
  const normalized = normalizeDigits(input.value);
  if (normalized === input.value) return;
  const { selectionStart, selectionEnd } = input;
  input.value = normalized;
  if (selectionStart !== null && selectionEnd !== null) {
    input.setSelectionRange(selectionStart, selectionEnd);
  }
}
