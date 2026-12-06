import 'server-only';
import type { OrderSnapshot } from '@/lib/order-snapshot-validation';
import { formatPrice } from '@/utils/money';

export type WhatsAppEvent = 'RECEIVED' | 'ACCEPTED' | 'SHIPPED' | 'CANCELLED';
export class WhatsAppProviderError extends Error {
  readonly status: number;
  constructor(status: number) {
    super(`WhatsApp provider rejected message (HTTP ${status}).`);
    this.status = status;
  }
}
export function itemizedBill(reference: string, snapshot: OrderSnapshot, locale: 'en' | 'ar') {
  const q = snapshot.quotation;
  const rows = q.items.map(line => {
    const name = line.presentation?.name?.[locale] || (line.type === 'bundle' ? 'Bundle' : 'Product');
    const options = line.type === 'product' ? line.optionKey : line.options.map(option => `${option.name?.[locale] || option.productId} ${option.optionKey} × ${option.quantity}`).join(', ');
    const adjustment = line.discount ? ` · ${line.discount.type === 'bundle' ? 'Bundle' : 'Option'} discount ${formatPrice(line.discount.amountFils, locale)}` : '';
    return `${name} (${options}) × ${line.quantity} · ${formatPrice(line.effectiveUnitPriceFils, locale)}/unit: ${formatPrice(line.lineTotalFils, locale)}${adjustment}`;
  });
  return [
    `Darkal Store · ${reference}`, ...rows,
    `${locale === 'ar' ? 'المجموع' : 'Subtotal'}: ${formatPrice(q.merchandiseSubtotalFils, locale)}`,
    `${locale === 'ar' ? 'الخصم' : 'Discount'}: ${formatPrice(q.discountAmountFils, locale)}`,
    ...(q.appliedDiscountCode ? [`${locale === 'ar' ? 'رمز الخصم' : 'Discount code'} ${q.appliedDiscountCode.code}: ${formatPrice(q.appliedDiscountCode.discountAmountFils, locale)}`] : []),
    ...(q.fulfillment.method === 'PICKUP'
      ? [`${locale === 'ar' ? 'استلام من المتجر' : 'Store pickup'}: ${q.fulfillment.pickupLocation.name[locale]} · ${q.fulfillment.pickupLocation.address[locale]}`]
      : [`${locale === 'ar' ? 'عنوان التوصيل' : 'Delivery address'}: ${[
        q.fulfillment.city.name[locale], snapshot.deliveryAddress?.streetAddress,
        snapshot.deliveryAddress?.building, snapshot.deliveryAddress?.apartment,
        snapshot.deliveryAddress?.landmark,
      ].filter(Boolean).join(', ')}`]),
    `${locale === 'ar' ? 'التوصيل' : 'Delivery'}: ${formatPrice(q.fulfillment.deliveryFeeFils, locale)}`,
    `${locale === 'ar' ? 'الإجمالي عند الاستلام' : 'Total, cash on delivery'}: ${formatPrice(q.finalPayableTotalFils, locale)}`,
    locale === 'ar' ? 'اذكر رقم الطلب عند التواصل معنا.' : 'Please quote your order number when contacting us.',
  ].join('\n');
}

export function buildWhatsAppTemplate(to: string, event: WhatsAppEvent, reference: string,
  snapshot: OrderSnapshot, locale: 'en' | 'ar', recipientType: 'admin' | 'customer') {
  const key = `WHATSAPP_TEMPLATE_${recipientType.toUpperCase()}_${event}`;
  const name = process.env[key]?.trim();
  if (!name || !/^[a-z0-9_]+$/.test(name)) throw new Error(`${key} must name an approved utility template.`);
  const bill = itemizedBill(reference, snapshot, locale);
  const adminDetails = `${snapshot.customer.firstName} ${snapshot.customer.lastName} · ${snapshot.customer.mobile}${snapshot.customer.email ? ` · ${snapshot.customer.email}` : ''}\n/${locale}/admin/orders/${encodeURIComponent(reference)}`;
  const fullBill = recipientType === 'admin' ? `${adminDetails}\n${bill}` : bill;
  if (recipientType === 'admin' && fullBill.length > 900) throw new Error('Admin WhatsApp bill exceeds the approved template variable limit; use the full admin email.');
  const body = event === 'ACCEPTED' || recipientType === 'admin'
    ? fullBill.length <= 900 ? fullBill : `${reference} · ${formatPrice(snapshot.quotation.finalPayableTotalFils, locale)}. ${process.env.APP_ORIGIN}/${locale}/orders/${reference}`
    : reference;
  return { messaging_product: 'whatsapp', to: to.replace(/^\+/, ''), type: 'template',
    template: { name, language: { code: locale === 'ar' ? 'ar' : 'en_US' },
      components: [{ type: 'body', parameters: [{ type: 'text', text: reference }, { type: 'text', text: body }] }] } };
}

export async function sendWhatsApp(payload: ReturnType<typeof buildWhatsAppTemplate>) {
  const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  const sender = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  if (!token || !sender || !/^\d+$/.test(sender)) throw new Error('Set WHATSAPP_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID.');
  const senderNumber = process.env.WHATSAPP_SENDER_NUMBER?.trim().replace(/^\+/, '');
  if (senderNumber && senderNumber === payload.to) throw new Error('WhatsApp sender cannot be its own recipient.');
  const response = await fetch(`https://graph.facebook.com/v27.0/${sender}/messages`, {
    method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload), signal: AbortSignal.timeout(5000), cache: 'no-store',
  });
  if (!response.ok) throw new WhatsAppProviderError(response.status);
  const result = await response.json() as { messages?: { id?: string }[] };
  if (!result.messages?.[0]?.id) throw new Error('WhatsApp provider did not return a message ID.');
  return result.messages[0].id;
}
