export const orderStatuses = ['PENDING', 'CONFIRMED', 'SHIPPED', 'COMPLETED', 'CANCELLED'] as const;
export const paymentStatuses = ['UNPAID', 'PAID'] as const;
export const fulfillmentStatuses = ['UNFULFILLED', 'READY', 'OUT_FOR_DELIVERY', 'FULFILLED', 'CANCELLED'] as const;
export { maxAdditionalNotesLength as maxOrderNotesLength } from '@/data/form-limits';
export const orderReferencePattern = /^CS-\d{8}-[A-F0-9]{12}$/;

// A deliberately small, transparent blocklist, not email deliverability verification.
export const disposableEmailDomains = new Set([
  'mailinator.com', 'mailinator.net', '10minutemail.com', '10minutemail.net',
  'guerrillamail.com', 'guerrillamail.net', 'guerrillamail.org', 'grr.la',
  'tempmail.com', 'temp-mail.org', 'throwawaymail.com', 'yopmail.com', 'yopmail.fr',
  'trashmail.com', 'getnada.com', 'dispostable.com', 'maildrop.cc',
]);
