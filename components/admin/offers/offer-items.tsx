import { useState } from 'react';
import { parseLocalizedNumber } from '@/utils/digits';
import { useLocale, useTranslations } from 'next-intl';
import { useFieldArray, useFormContext, useWatch } from 'react-hook-form';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { AdminProduct } from '@/data/admin-product';
import { maxBundleLines } from '@/data/bundle-offer';
import type { Locale } from '@/utils/i18n/routing';
import { formatPrice } from '@/utils/money';
import { OfferError, OfferField } from './offer-field';
import type { OfferFormValues } from './offer-form-schema';

const selectClass = 'h-9 w-full min-w-0 rounded-md border border-input bg-background px-2.5 text-sm';

export function OfferItems({ products }: { products: readonly AdminProduct[] }) {
  const t = useTranslations('admin.offers');
  const { control, formState: { errors } } = useFormContext<OfferFormValues>();
  const { fields, append, remove } = useFieldArray({ control, name: 'items' });

  return (
    <fieldset className="min-w-0 space-y-3 rounded-xl border p-4">
      <legend className="px-2 font-semibold">{t('items')}</legend>
      <p className="text-sm text-muted-foreground">{t('itemsHelp')}</p>
      <OfferError code={errors.items?.root?.message ?? errors.items?.message} />
      {fields.map(({ id }, index) => (
        <OfferItem key={id} index={index} products={products} remove={fields.length > 1 ? () => remove(index) : undefined} />
      ))}
      <Button type="button" variant="outline" size="sm" disabled={fields.length >= maxBundleLines}
        onClick={() => append({ productId: '', optionKey: '', quantity: 1 })}>
        <Plus /> {t('addItem')}
      </Button>
    </fieldset>
  );
}

function OfferItem({ index, products, remove }: { index: number; products: readonly AdminProduct[]; remove?: () => void }) {
  const t = useTranslations('admin.offers');
  const locale = useLocale() as Locale;
  const [search, setSearch] = useState('');
  const { control, register, setValue, formState: { errors } } = useFormContext<OfferFormValues>();
  const path = `items.${index}` as const;
  const item = useWatch({ control, name: path });
  const selected = products.find((product) => product._id === item?.productId);
  const options = Object.entries(selected?.available_options ?? {});
  const query = search.trim().toLocaleLowerCase(locale);
  const candidates = products.filter((product) => product._id === item?.productId ||
    (product.availability && product.status !== false && [product.sku, product.name?.en ?? product.description.en,
      product.name?.ar ?? product.description.ar].some((value) => value.toLocaleLowerCase(locale).includes(query))));
  const error = errors.items?.[index];

  return (
    <div className="grid min-w-0 gap-3 rounded-lg border p-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1.5fr)_minmax(5rem,0.6fr)_auto] sm:items-end">
      <div className="min-w-0 space-y-2">
        <Input value={search} onChange={(event) => setSearch(event.target.value)}
          aria-label={t('searchProducts')} placeholder={t('searchProducts')} />
        <OfferField label={t('product')} error={error?.productId?.message}>
          <select required className={selectClass} value={item?.productId ?? ''} aria-invalid={Boolean(error?.productId)}
            {...register(`${path}.productId`, { onChange: () => {
              setValue(`${path}.optionKey`, '', { shouldDirty: true });
            } })}>
            <option value="">{t(candidates.length ? 'chooseProduct' : 'noProducts')}</option>
            {!selected && item?.productId && <option value={item.productId}>{t('productMissing')}</option>}
            {candidates.map((product) => (
              <option key={product._id} value={product._id} disabled={!product.availability || product.status === false}>
                {product.name?.[locale] ?? product.description[locale]} · {product.sku}{!product.availability ? ` (${t('unavailable')})` : ''}
              </option>
            ))}
          </select>
        </OfferField>
      </div>
      <OfferField label={t('option')} error={error?.optionKey?.message}>
        <select required className={selectClass} value={item?.optionKey ?? ''} aria-invalid={Boolean(error?.optionKey)}
          {...register(`${path}.optionKey`)}>
          <option value="">{t('chooseOption')}</option>
          {item?.optionKey && !options.some(([key]) => key === item.optionKey) &&
            <option value={item.optionKey}>{item.optionKey} ({t('unavailable')})</option>}
          {options.map(([key, price]) => <option key={key} value={key}>{key} · {formatPrice(price, locale)}</option>)}
        </select>
      </OfferField>
      <OfferField label={t('quantity')} error={error?.quantity?.message}>
        <Input type="number" required min="1" step="1" inputMode="numeric" aria-invalid={Boolean(error?.quantity)}
          {...register(`${path}.quantity`, { setValueAs: parseLocalizedNumber })} />
      </OfferField>
      <Button type="button" size="icon" variant="ghost" disabled={!remove} aria-label={t('removeItem')} onClick={remove}>
        <Trash2 />
      </Button>
    </div>
  );
}
