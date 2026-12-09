import { CatalogImage } from '@/components/shared/catalog-image';
import { useLocale, useTranslations } from 'next-intl';
import type { QuotedLine } from '@/data/cart-quotation';
import { formatPrice } from '@/utils/money';

export function SummaryLine({ line }: { line: QuotedLine }) {
  const locale = useLocale();
  const language = locale === 'ar' ? 'ar' : 'en';
  const t = useTranslations('Checkout');
  const name =
    line.presentation?.name?.[language] ??
    t(line.type === 'bundle' ? 'bundle' : 'product');
  return (
    <li className="grid min-w-0 grid-cols-[3.5rem_minmax(0,1fr)] gap-3 py-4">
      <div className="relative size-14 overflow-hidden rounded-xl bg-muted">
        <CatalogImage
          src={line.presentation?.image}
          alt={name}
          sizes="56px"
          className="object-cover"
        />
      </div>
      <div className="min-w-0 space-y-1.5">
        <div className="flex items-start justify-between gap-2">
          <p className="break-words font-medium">{name}</p>
          <span className="shrink-0 text-sm text-muted-foreground">
            {t('quantity', { count: line.quantity })}
          </span>
        </div>
        {line.type === 'product' ? (
          <p className="text-sm text-muted-foreground">{line.optionKey}</p>
        ) : (
          <div className="text-sm text-muted-foreground">
            <p className="font-medium">{t('bundleContents')}</p>
            <ul>
              {line.options.map((option, index) => (
                <li key={index} className="break-words">
                  {option.name?.[language] ?? t('product')} · {option.optionKey}{' '}
                  × {option.quantity}
                </li>
              ))}
            </ul>
          </div>
        )}
        <p className="flex flex-wrap items-baseline gap-2 text-sm tabular-nums">
          <strong>{formatPrice(line.lineTotalFils, locale)}</strong>
          {line.originalLineTotalFils !== undefined &&
            line.originalLineTotalFils > line.lineTotalFils && (
              <del className="text-muted-foreground">
                {formatPrice(line.originalLineTotalFils, locale)}
              </del>
            )}
        </p>
      </div>
    </li>
  );
}
