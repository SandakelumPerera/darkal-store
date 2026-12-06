import 'server-only';
import type { OrderSnapshot } from '@/lib/order-snapshot-validation';
import type { OrderEmailLocale } from '@/lib/email/order-locale';
import { formatPrice } from '@/utils/money';
import { getSiteConfig } from '@/config/site';
import type { ReceiptPromotion } from '@/lib/discount-receipt-promotion';

type EmailOrder = { reference: string; snapshot: OrderSnapshot };
export type OrderEmailStatus = 'CONFIRMED' | 'SHIPPED' | 'COMPLETED' | 'CANCELLED';
type StatusEvent = OrderEmailStatus | { orderStatus: string; fulfillmentStatus: string };

const copy = {
  en: {
    placed: 'Thank you for your order', greeting: 'Hello', reference: 'Order reference',
    intro: 'We have received your order. Our team will confirm it shortly.',
    product: 'Product', bundle: 'Bundle', option: 'Option', quantity: 'Quantity', lineTotal: 'Line total',
    subtotal: 'Subtotal', discount: 'Discount', deliveryFee: 'Delivery fee', total: 'Total (cash on delivery)',
    delivery: 'Delivery address', pickup: 'Pickup location', view: 'View your order',
    access: 'Open this link in the browser you used at checkout to view your order.',
    promotion: 'For your next order', promotionCode: 'Code', promotionExpiry: 'Valid until',
    promotionMinimum: 'Minimum order subtotal',
    building: 'Building', apartment: 'Apartment',
    CONFIRMED: 'Your order is confirmed', SHIPPED: 'Your order has shipped',
    COMPLETED: 'Your order is completed', CANCELLED: 'Your order has been cancelled',
    statusText: {
      CONFIRMED: 'Our team has confirmed your order.',
      SHIPPED: 'Your order is on its way to you.',
      COMPLETED: 'Your order is complete. Thank you for choosing {storeName}.',
      CANCELLED: 'Your order has been cancelled. Please contact our team if you have any questions.',
    },
  },
  ar: {
    placed: 'شكراً لطلبك', greeting: 'مرحباً', reference: 'رقم الطلب',
    intro: 'استلمنا طلبك وسيقوم فريقنا بتأكيده قريباً.',
    product: 'المنتج', bundle: 'باقة', option: 'الخيار', quantity: 'الكمية', lineTotal: 'إجمالي الصنف',
    subtotal: 'المجموع الفرعي', discount: 'الخصم', deliveryFee: 'رسوم التوصيل', total: 'الإجمالي (الدفع عند الاستلام)',
    delivery: 'عنوان التوصيل', pickup: 'موقع الاستلام', view: 'عرض طلبك',
    access: 'افتح الرابط في المتصفح الذي استخدمته عند إتمام الشراء لعرض طلبك.',
    promotion: 'لطلبك القادم', promotionCode: 'الرمز', promotionExpiry: 'صالح حتى',
    promotionMinimum: 'الحد الأدنى لمجموع الطلب قبل التوصيل',
    building: 'المبنى', apartment: 'الشقة',
    CONFIRMED: 'تم تأكيد طلبك', SHIPPED: 'تم شحن طلبك',
    COMPLETED: 'تم إكمال طلبك', CANCELLED: 'تم إلغاء طلبك',
    statusText: {
      CONFIRMED: 'قام فريقنا بتأكيد طلبك.',
      SHIPPED: 'طلبك في طريقه إليك.',
      COMPLETED: 'اكتمل طلبك. شكراً لاختيارك {storeName}.',
      CANCELLED: 'تم إلغاء طلبك. يرجى التواصل مع فريقنا إذا كانت لديك أي استفسارات.',
    },
  },
} as const;

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[character]!);

function orderEmail(order: EmailOrder, locale: OrderEmailLocale, title: string, intro: string,
  promotion?: ReceiptPromotion | null) {
  const t = copy[locale];
  const storeName = getSiteConfig().name;
  intro = intro.replace('{storeName}', storeName);
  const { snapshot, reference } = order;
  const { quotation, customer, deliveryAddress } = snapshot;
  const origin = new URL(process.env.APP_ORIGIN ?? '');
  if (!['https:', 'http:'].includes(origin.protocol) || origin.username || origin.password) {
    throw new Error('A valid APP_ORIGIN is required for order email links.');
  }
  const url = new URL(`/${locale}/orders/${encodeURIComponent(reference)}`, origin.origin).href;
  const money = (amount: number) => formatPrice(amount, locale);
  const items = quotation.items.map((line) => ({
    name: line.presentation?.name?.[locale] || t[line.type === 'bundle' ? 'bundle' : 'product'],
    option: line.type === 'product' ? line.optionKey : line.options.map((option) =>
      `${option.name?.[locale] || t.product} · ${option.optionKey} × ${option.quantity}`).join('; '),
    quantity: String(line.quantity), total: money(line.lineTotalFils),
  }));
  const subtotal = quotation.originalMerchandiseTotalFils ?? quotation.merchandiseSubtotalFils;
  const discount = subtotal - quotation.finalMerchandiseTotalFils;
  const totals = [
    [t.subtotal, money(subtotal)],
    ...(discount > 0 ? [[t.discount, `−${money(discount)}`]] : []),
    [t.deliveryFee, money(quotation.fulfillment.deliveryFeeFils)],
    [t.total, money(quotation.finalPayableTotalFils)],
  ];
  const fulfillment = quotation.fulfillment;
  const fulfillmentTitle = fulfillment.method === 'DELIVERY' ? t.delivery : t.pickup;
  const location = fulfillment.method === 'DELIVERY'
    ? [fulfillment.city.name[locale], deliveryAddress?.streetAddress,
      deliveryAddress && `${t.building}: ${deliveryAddress.building}`,
      deliveryAddress?.apartment && `${t.apartment}: ${deliveryAddress.apartment}`, deliveryAddress?.landmark]
    : [fulfillment.pickupLocation.name[locale], fulfillment.pickupLocation.address[locale],
      fulfillment.pickupLocation.instructions[locale]];
  const locationText = location.filter(Boolean).join('\n');
  const greeting = `${t.greeting} ${customer.firstName} ${customer.lastName}`;
  const promotionExpiry = promotion?.expiresAt && new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Amman',
  }).format(promotion.expiresAt);
  const promotionText = promotion ? [t.promotion, `${t.promotionCode}: ${promotion.code}`,
    promotion.description[locale],
    ...(promotionExpiry ? [`${t.promotionExpiry}: ${promotionExpiry}`] : []),
    ...(promotion.minimumSubtotalFils > 0 ? [`${t.promotionMinimum}: ${money(promotion.minimumSubtotalFils)}`] : []),
  ] : [];
  const promotionHtml = promotion ? `<section style="margin-top:24px;padding:18px;border:1px solid #eee;border-radius:10px"><h2 style="font-size:18px">${escapeHtml(t.promotion)}</h2><p>${escapeHtml(t.promotionCode)}: <bdi><strong>${escapeHtml(promotion.code)}</strong></bdi></p><p>${escapeHtml(promotion.description[locale])}</p>${promotionExpiry ? `<p>${escapeHtml(t.promotionExpiry)}: ${escapeHtml(promotionExpiry)}</p>` : ''}${promotion.minimumSubtotalFils > 0 ? `<p>${escapeHtml(t.promotionMinimum)}: ${escapeHtml(money(promotion.minimumSubtotalFils))}</p>` : ''}</section>` : '';
  const text = [
    storeName, title, greeting, intro, `${t.reference}: ${reference}`, '',
    ...items.map((item) => `${item.name} | ${t.option}: ${item.option} | ${t.quantity}: ${item.quantity} | ${t.lineTotal}: ${item.total}`),
    '', ...totals.map(([label, amount]) => `${label}: ${amount}`),
    '', `${fulfillmentTitle}:`, locationText, ...(promotionText.length ? ['', ...promotionText] : []),
    '', `${t.view}: ${url}`, t.access,
  ].join('\n');
  const html = `<!doctype html><html lang="${locale}" dir="${locale === 'ar' ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
<body style="margin:0;background:#faf9f6;color:#242024;font-family:Arial,sans-serif"><div style="max-width:640px;margin:24px auto;background:#fff;padding:28px;border-radius:12px">
<p style="color:#6b1d42;font-size:20px;font-weight:bold">${escapeHtml(storeName)}</p><h1 style="font-size:24px">${escapeHtml(title)}</h1>
<p>${escapeHtml(greeting)}</p><p>${escapeHtml(intro)}</p><p>${escapeHtml(t.reference)}: <bdi>${escapeHtml(reference)}</bdi></p>
<table style="width:100%;border-collapse:collapse;text-align:${locale === 'ar' ? 'right' : 'left'}"><thead><tr>${[t.product, t.option, t.quantity, t.lineTotal].map((label) => `<th scope="col" style="padding:12px 6px;border-bottom:2px solid #eee">${escapeHtml(label)}</th>`).join('')}</tr></thead>
<tbody>${items.map((item) => `<tr>${[item.name, item.option, item.quantity, item.total].map((value) => `<td style="padding:12px 6px;border-bottom:1px solid #eee;overflow-wrap:anywhere">${escapeHtml(value)}</td>`).join('')}</tr>`).join('')}</tbody></table>
<table style="width:100%;margin-top:20px">${totals.map(([label, amount]) => `<tr><th scope="row" style="padding:6px;text-align:${locale === 'ar' ? 'right' : 'left'}">${escapeHtml(label)}</th><td style="padding:6px"><bdi>${escapeHtml(amount)}</bdi></td></tr>`).join('')}</table>
<h2 style="font-size:18px">${escapeHtml(fulfillmentTitle)}</h2><p style="white-space:pre-line">${escapeHtml(locationText)}</p>
${promotionHtml}
<p style="margin-top:28px"><a style="display:inline-block;background:#6b1d42;color:white;text-decoration:none;padding:12px 20px;border-radius:8px" href="${escapeHtml(url)}">${escapeHtml(t.view)}</a></p>
<p style="font-size:13px;color:#666">${escapeHtml(t.access)}</p></div></body></html>`;
  return { subject: `${title} | ${reference} | ${storeName}`, html, text };
}

export function orderPlacedEmail(order: EmailOrder, locale: OrderEmailLocale, promotion?: ReceiptPromotion | null) {
  return orderEmail(order, locale, copy[locale].placed, copy[locale].intro, promotion);
}

export function orderStatusEmail(order: EmailOrder, statusEvent: StatusEvent, locale: OrderEmailLocale) {
  const status = typeof statusEvent === 'string' ? statusEvent
    : statusEvent.orderStatus === 'SHIPPED'
      || (statusEvent.orderStatus === 'CONFIRMED' && statusEvent.fulfillmentStatus === 'OUT_FOR_DELIVERY')
      ? 'SHIPPED' : statusEvent.orderStatus;
  if (!['CONFIRMED', 'SHIPPED', 'COMPLETED', 'CANCELLED'].includes(status)) {
    throw new Error('Unsupported order email status.');
  }
  const key = status as OrderEmailStatus;
  const t = copy[locale];
  const storeName = getSiteConfig().name;
  const title = t[key];
  const message = t.statusText[key].replace('{storeName}', storeName);
  const reference = order.reference;
  const origin = new URL(process.env.APP_ORIGIN ?? '');
  if (!['https:', 'http:'].includes(origin.protocol) || origin.username || origin.password) {
    throw new Error('A valid APP_ORIGIN is required for order email links.');
  }
  const url = new URL(`/${locale}/orders/${encodeURIComponent(reference)}`, origin.origin).href;
  const text = [storeName, title, message, `${t.reference}: ${reference}`, `${t.view}: ${url}`, t.access].join('\n');
  const html = `<!doctype html><html lang="${locale}" dir="${locale === 'ar' ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head><body style="margin:0;background:#faf9f6;color:#242024;font-family:Arial,sans-serif"><div style="max-width:640px;margin:24px auto;background:#fff;padding:28px;border-radius:12px"><p style="color:#6b1d42;font-size:20px;font-weight:bold">${escapeHtml(storeName)}</p><h1>${escapeHtml(title)}</h1><p>${escapeHtml(message)}</p><p>${escapeHtml(t.reference)}: <bdi>${escapeHtml(reference)}</bdi></p><p><a href="${escapeHtml(url)}">${escapeHtml(t.view)}</a></p><p style="font-size:13px;color:#666">${escapeHtml(t.access)}</p></div></body></html>`;
  return { subject: `${title} | ${reference} | ${storeName}`, html, text };
}
