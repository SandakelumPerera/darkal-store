import { useLocale, useTranslations } from 'next-intl';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { calculateOptionPrice, parseOptionPriceInput, validPercentage } from '@/utils/option-pricing';
import { formatPrice } from '@/utils/money';
import { Field } from './product-form-fields';
import type { PriceOption, UpdateOption } from './product-form-types';

type Props = {
  options: PriceOption[];
  updateOption: UpdateOption;
  addOption: () => void;
  removeOption: (id: number) => void;
};

export function ProductOptions({ options, updateOption, addOption, removeOption }: Props) {
  const t = useTranslations('admin');
  const locale = useLocale();
  return (
    <fieldset className="space-y-3 rounded-xl border p-4">
      <legend className="px-2 font-semibold">
        {t('quantitiesAndPrices')}
      </legend>
      {options.map((option) => (
        <div
          key={option.id}
          className="grid grid-cols-[1fr_1fr_auto] gap-2"
        >
          <Input
            required
            placeholder={t('quantityPlaceholder')}
            value={option.quantity}
            onChange={(event) =>
              updateOption(option.id, 'quantity', event.target.value)
            }
          />
          <Input
            required
            type="number"
            min="0"
            step="0.001"
            placeholder={t('pricePlaceholder')}
            value={option.price}
            onChange={(event) =>
              updateOption(option.id, 'price', event.target.value)
            }
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            disabled={options.length === 1}
            aria-label={t('removeOption')}
            onClick={() => removeOption(option.id)}
          >
            <Trash2 />
          </Button>
          <div className="col-span-full space-y-2 text-sm">
            <label className="inline-flex items-center gap-2">
              <input type="checkbox" checked={option.enabled} onChange={(e) => updateOption(option.id, 'enabled', e.target.checked)} />
              {t('enableDiscount')}
            </label>
            {option.enabled && (
              <div className="grid gap-3 rounded-lg bg-muted/40 p-3 sm:grid-cols-2">
                <Field label={t('discountPercentage')}>
                  <Input type="number" min={1} max={99} step={1} required value={option.percentage}
                    onChange={(e) => updateOption(option.id, 'percentage', e.target.value)} />
                  {!validPercentage(Number(option.percentage)) && <span className="text-destructive">{t('invalidPercentage')}</span>}
                </Field>
                <div className="space-y-2">
                  <label className="inline-flex items-center gap-2">
                    <input type="checkbox" checked={option.indefinite} onChange={(e) => updateOption(option.id, 'indefinite', e.target.checked)} />
                    {t('noExpiration')}
                  </label>
                  {!option.indefinite && <Field label={t('expiresAt')}>
                    <Input type="datetime-local" required step="any" value={option.expiry} onChange={(e) => updateOption(option.id, 'expiry', e.target.value)} />
                    {!Number.isFinite(Date.parse(option.expiry)) && <span className="text-destructive">{t('invalidExpiry')}</span>}
                  </Field>}
                </div>
                <PricePreview option={option} locale={locale} />
              </div>
            )}
          </div>
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={addOption}
      >
        <Plus /> {t('addOption')}
      </Button>
    </fieldset>
  );
}

function PricePreview({ option, locale }: { option: PriceOption; locale: string }) {
  const t = useTranslations('admin');
  const original = parseOptionPriceInput(option.price);
  if (!option.price || original === undefined) return null;
  const price = calculateOptionPrice(original, {
    isActive: option.enabled, percentage: Number(option.percentage),
    expiresAt: option.indefinite ? null : new Date(option.expiry),
  });
  return <p aria-live="polite" className="sm:col-span-2">
    {t('sellingPrice')} {price.hasDiscount && <del className="text-muted-foreground">{formatPrice(original, locale)}</del>}{' '}
    <strong>{formatPrice(price.finalPrice, locale)}</strong>
  </p>;
}
