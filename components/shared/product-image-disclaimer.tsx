import { useTranslations } from 'next-intl';
import { cn } from 'cn';

export function ProductImageDisclaimer({ className = '' }: { className?: string }) {
  const t = useTranslations('ProductImages');
  return <p className={cn('text-xs leading-5 text-muted-foreground', className)}>{t('disclaimer')}</p>;
}
