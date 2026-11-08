import { useTranslations } from 'next-intl';
import { ArrowUpRight } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Link } from '@/utils/i18n/routing';

export function Hero() {
  const t = useTranslations('Hero');

  return (
    <section className="relative overflow-hidden">
      <h1>hero section</h1>
    </section>
  );
}
