'use client';
import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft } from 'lucide-react';
import {
  generateCategoryCode,
  normalizeCategoryCode,
} from '@/utils/category-code';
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
  nameEn: z.string().trim().min(1).max(150),
  nameAr: z.string().trim().min(1).max(150),
  code: z.string().refine((value) => {
    try {
      normalizeCategoryCode(value);
      return true;
    } catch {
      return false;
    }
  }),
  enabled: z.boolean(),
});
type Values = z.infer<typeof schema>;

function EditorHeader({ editing }: { editing: boolean }) {
  const t = useTranslations('admin.categories');
  return (
    <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-3xl font-semibold">
        {t(editing ? 'editTitle' : 'add')}
      </h1>
      <Button
        variant="outline"
        nativeButton={false}
        render={<Link href="/admin/categories" />}
      >
        <ArrowLeft aria-hidden className="rtl:rotate-180" /> {t('back')}
      </Button>
    </header>
  );
}

export function EditCategory({ id }: { id: string }) {
  const t = useTranslations('admin.categories');
  const [category, setCategory] = useState<ManagedCategory>();
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    setLoaded(false);
    adminRequest<{ categories: ManagedCategory[] }>('/api/admin/categories', { cache: 'no-store', signal: controller.signal })
      .then(({ categories }) => setCategory(categories.find(entry => entry._id === id)))
      .catch(() => setCategory(undefined))
      .finally(() => { if (!controller.signal.aborted) setLoaded(true); });
    return () => controller.abort();
  }, [id]);
  if (category) return <CategoryEditor key={id} category={category} />;
  if (!loaded) return <EditorHeader editing />;
  return (
    <>
      <EditorHeader editing />
      <AdminStatus kind="error">{t('notFound')}</AdminStatus>
    </>
  );
}

export function CategoryEditor({ category }: { category?: ManagedCategory }) {
  const router = useRouter();
  const t = useTranslations('admin.categories');
  function saved() {
    toast.add({ type: 'success', title: t('saved') });
    router.replace('/admin/categories');
    router.refresh();
  }
  return (
    <>
      <EditorHeader editing={Boolean(category)} />
      <CategoryForm category={category} onSaved={saved} />
    </>
  );
}

function CategoryForm({
  category,
  onSaved,
}: {
  category?: ManagedCategory;
  onSaved: () => void;
}) {
  const t = useTranslations('admin.categories');
  const categories = useAdminCategories();
  const [image, setImage] = useState<File>();
  const [preparing, setPreparing] = useState(false);
  const [error, setError] = useState('');
  const saving = useRef(false);
  const manualCode = useRef(false);
  const {
    control,
    register,
    handleSubmit,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      nameEn: category?.name.en ?? '',
      nameAr: category?.name.ar ?? '',
      code: category?.code ?? '',
      enabled: category?.enabled ?? true,
    },
  });
  const code = useWatch({ control, name: 'code' });
  const duplicate =
    !category &&
    categories.some(
      (entry) => entry.code === code.normalize('NFKC').trim().toUpperCase(),
    );
  const codeError =
    duplicate || error === 'duplicateCode'
      ? 'duplicateCode'
      : errors.code
        ? 'invalidCode'
        : undefined;
  const englishName = register('nameEn');
  const codeField = register('code');
  async function submit(values: Values) {
    if (saving.current || preparing || duplicate) return;
    if (!image && !category?.image) {
      setError('imageRequired');
      return;
    }
    saving.current = true;
    setError('');
    const data = new FormData();
    data.set(
      'category',
      JSON.stringify({
        name: { en: values.nameEn, ar: values.nameAr },
        code: category ? undefined : values.code,
        enabled: values.enabled,
      }),
    );
    if (image) data.set('image', image);
    try {
      await prepareCatalogUpload(data, 'image');
      await adminRequest(
        category
          ? `/api/admin/categories/${category._id}`
          : '/api/admin/categories',
        { method: category ? 'PUT' : 'POST', body: data },
      );
      reset({ nameEn: '', nameAr: '', code: '', enabled: true });
      setImage(undefined);
      setError('');
      manualCode.current = false;
      onSaved();
    } catch (error) {
      setError(error instanceof Error ? error.message : 'saveFailed');
    } finally {
      saving.current = false;
    }
  }
  return (
    <form
      noValidate
      onSubmit={(event) => void handleSubmit(submit)(event)}
      className="flex min-w-0 flex-col gap-4 rounded-2xl border bg-card p-5"
    >
      <fieldset disabled={isSubmitting} className="flex min-w-0 flex-col gap-4">
        <div className="grid min-w-0 gap-4 md:grid-cols-2">
          <Field
            label={t('nameEn')}
            error={errors.nameEn ? 'common.invalidField' : undefined}
          >
            <Input
              {...englishName}
              dir="ltr"
              maxLength={150}
              required
              placeholder={t('nameEnPlaceholder')}
              aria-invalid={Boolean(errors.nameEn)}
              onChange={(event) => {
                void englishName.onChange(event);
                if (!category && !manualCode.current) {
                  setValue(
                    'code',
                    generateCategoryCode(event.currentTarget.value),
                    { shouldValidate: Boolean(errors.code) },
                  );
                }
              }}
            />
          </Field>
          <Field
            label={t('nameAr')}
            error={errors.nameAr ? 'common.invalidField' : undefined}
          >
            <Input
              {...register('nameAr')}
              dir="rtl"
              maxLength={150}
              required
              placeholder={t('nameArPlaceholder')}
              aria-invalid={Boolean(errors.nameAr)}
            />
          </Field>
        </div>
        <Field
          label={t('code')}
          error={codeError ? `categories.${codeError}` : undefined}
        >
          <Input
            {...codeField}
            dir="ltr"
            maxLength={3}
            required
            readOnly={Boolean(category)}
            placeholder={t('codePlaceholder')}
            aria-invalid={Boolean(codeError)}
            aria-describedby="category-code-help"
            className="uppercase"
            onChange={(event) => {
              manualCode.current = true;
              if (error === 'duplicateCode') setError('');
              void codeField.onChange(event);
            }}
          />
        </Field>
        <label className="flex items-center gap-2">
          <input type="checkbox" {...register('enabled')} />
          {t('enabled')}
        </label>
        <p id="category-code-help" className="text-sm text-muted-foreground">
          {t(category ? 'codeLockedHelp' : 'codeHelp')}
        </p>
        <p>{t('image')}</p>
        <CatalogImageField
          file={image}
          savedSrc={category?.image}
          blurDataURL={category?.imageBlurDataURL}
          invalid={error === 'imageRequired'}
          onChange={(file) => {
            setImage(file);
            setError('');
          }}
          onPendingChange={setPreparing}
          disabled={isSubmitting}
        />
      </fieldset>
      {error && error !== 'duplicateCode' && (
        <p role="alert" className="text-destructive">
          {t.has(error) ? t(error) : t('saveFailed')}
        </p>
      )}
      <div className="flex gap-2">
        <Button disabled={isSubmitting || preparing || duplicate} type="submit">
          {isSubmitting ? (
            <PendingLabel>{t('saving')}</PendingLabel>
          ) : (
            t('save')
          )}
        </Button>
        <Button
          variant="outline"
          nativeButton={false}
          disabled={isSubmitting}
          render={<Link href="/admin/categories" replace />}
        >
          {t('cancel')}
        </Button>
      </div>
    </form>
  );
}
