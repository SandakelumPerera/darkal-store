import 'server-only';

import { CartQuotationError, maxCartBodyBytes } from '@/lib/cart-validation';

export async function readCartQuotationJson(
  request: Request,
): Promise<unknown> {
  const tooLarge = () =>
    new CartQuotationError(
      'requestTooLarge',
      'Cart request is too large.',
      [],
      413,
    );
  const length = request.headers.get('content-length');
  if (length && Number(length) > maxCartBodyBytes) throw tooLarge();
  const reader = request.body?.getReader();
  if (!reader)
    throw new CartQuotationError(
      'invalidRequest',
      'A JSON request body is required.',
      [],
      400,
    );
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let bytes = 0;
  let text = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxCartBodyBytes) throw tooLarge();
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
    return JSON.parse(text);
  } catch (error) {
    await reader.cancel().catch(() => {});
    if (error instanceof CartQuotationError) throw error;
    throw new CartQuotationError(
      'invalidRequest',
      'Provide valid UTF-8 JSON.',
      [],
      400,
    );
  } finally {
    reader.releaseLock();
  }
}
