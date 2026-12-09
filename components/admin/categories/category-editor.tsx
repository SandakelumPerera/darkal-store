'use client';
import { useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft } from 'lucide-react';
import { normalizeCategoryCode } from '@/utils/category-code';
import type { ManagedCategory } from '@/data/category';
import { useAdminCategories } from '@/components/shared/category-provider';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from '@/components/ui/toast';
import { CatalogImageField } from '@/components/admin/catalog-image-field';
import { Field } from '@/components/admin/products/product-form-fields';
import { adminRequest } from '@/components/admin/admin-api';
import { prepareCatalogUpload } from '../prepare-catalog-upload';
import { AdminStatus, PendingLabel } from '@/components/admin/admin-status';
import { Link, useRouter } from '@/utils/i18n/routing';

const schema = z.object({
  nameEn: z.string().trim().min(1).max(150), nameAr: z.string().trim().min(1).max(150),
  code: z.string().refine(value => { try { normalizeCategoryCode(value); return true; } catch { return false; } }),
  sortOrder: z.string().refine(value => value.trim() !== '' && Number.isSafeInteger(Number(value)) && Number(value) >= 0 && Number(value) <= 9999), enabled: z.boolean(),
});
type Values = z.infer<typeof schema>;

function EditorHeader({ editing }: { editing: boolean }) {
  const t = useTranslations('admin.categories');
  return <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
    <h1 className="text-3xl font-semibold">{t(editing ? 'editTitle' : 'add')}</h1>
    <Button variant="outline" nativeButton={false} render={<Link href="/admin/categories" />}>
      <ArrowLeft aria-hidden className="rtl:rotate-180" /> {t('back')}
    </Button>
  </header>;
}

export function EditCategory({ id }: { id: string }) {
  const categories = useAdminCategories();
  const t = useTranslations('admin.categories');
  const category = categories.find(category => category._id === id);
  if (category) return <CategoryEditor key={id} category={category} />;
  return <><EditorHeader editing /><AdminStatus kind="error">{t('notFound')}</AdminStatus></>;
}

export function CategoryEditor({ category }: { category?: ManagedCategory }) {
  const router = useRouter();
  const t = useTranslations('admin.categories');
  function saved() {
    toast.add({ type: 'success', title: t('saved') });
    router.replace('/admin/categories');
    router.refresh();
  }
  return <><EditorHeader editing={Boolean(category)} /><CategoryForm category={category} onSaved={saved} /></>;
}

function CategoryForm({ category, onSaved }: { category?: ManagedCategory; onSaved: () => void }) {
  const t = useTranslations('admin.categories');
  const [image, setImage] = useState<File>();
  const [preparing, setPreparing] = useState(false);
  const [error, setError] = useState('');
  const saving = useRef(false);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: {
    nameEn: category?.name.en ?? '', nameAr: category?.name.ar ?? '', code: category?.code ?? '', sortOrder: String(category?.sortOrder ?? 0), enabled: category?.enabled ?? true,
  } });
  async function submit(values: Values) {
    if (saving.current || preparing) return;
    if (!image && !category?.image) {
      setError('imageRequired');
      return;
    }
    saving.current = true;
    setError('');
    const data = new FormData();
    data.set('category', JSON.stringify({ name: { en: values.nameEn, ar: values.nameAr }, code: values.code,
      sortOrder: Number(values.sortOrder), enabled: values.enabled }));
    if (image) data.set('image', image);
    try {
      await prepareCatalogUpload(data, 'image');
      await adminRequest(category ? `/api/admin/categories/${category._id}` : '/api/admin/categories', { method: category ? 'PUT' : 'POST', body: data });
      onSaved();
    } catch (error) {
      setError(error instanceof Error ? error.message : 'saveFailed');
    } finally {
      saving.current = false;
    }
  }
  return <form onSubmit={(event) => void handleSubmit(submit)(event)} className="flex flex-col gap-4 rounded-2xl border bg-card p-5">
    <fieldset disabled={isSubmitting} className="flex flex-col gap-4">
      {(['nameEn', 'nameAr', 'code', 'sortOrder'] as const).map(name => <Field key={name} label={t(name)} error={errors[name] ? 'common.invalidField' : undefined}>
        <Input {...register(name)} dir={name === 'nameAr' ? 'rtl' : undefined} aria-invalid={Boolean(errors[name])} type={name === 'sortOrder' ? 'number' : 'text'} min={name === 'sortOrder' ? 0 : undefined} max={name === 'sortOrder' ? 9999 : undefined} step={name === 'sortOrder' ? 1 : undefined} maxLength={name.startsWith('name') ? 150 : name === 'code' ? 100 : undefined} required />
      </Field>)}
      <label className="flex items-center gap-2"><input type="checkbox" {...register('enabled')} />{t('enabled')}</label>
      <p className="text-sm text-muted-foreground">{t('codeHelp')}</p>
      <p>{t('image')}</p>
      <CatalogImageField file={image} savedSrc={category?.image} blurDataURL={category?.imageBlurDataURL} invalid={error === 'imageRequired'}
        onChange={(file) => { setImage(file); setError(''); }} onPendingChange={setPreparing} disabled={isSubmitting} />
    </fieldset>
    {error && <p role="alert" className="text-destructive">{t.has(error) ? t(error) : t('saveFailed')}</p>}
    <div className="flex gap-2">
      <Button disabled={isSubmitting || preparing} type="submit">
        {isSubmitting ? <PendingLabel>{t('saving')}</PendingLabel> : t('save')}
      </Button>
      <Button variant="outline" nativeButton={false} disabled={isSubmitting} render={<Link href="/admin/categories" replace />}>{t('cancel')}</Button>
    </div>
  </form>;
}
