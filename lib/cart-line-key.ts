import type { CartQuotationRequest } from '@/data/cart-quotation';

export const cartLineKey = (item: CartQuotationRequest['items'][number]) => item.type === 'product'
  ? JSON.stringify(['product', item.productId, item.optionKey]) : JSON.stringify(['bundle', item.offerId]);
