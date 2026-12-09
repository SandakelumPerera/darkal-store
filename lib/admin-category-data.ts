import 'server-only';
import { randomUUID } from 'node:crypto';
import Category from '@/models/Category';
import Product from '@/models/Product';
import { normalizeCategoryCode } from '@/utils/category-code';
import { saveCatalogImage } from '@/lib/catalog-image-storage';
import { CatalogImageError } from '@/lib/image-processing';
import { categoryInputSchema } from '@/lib/category-validation';

export async function saveAdminCategory(data: FormData, id?: string) {
  const current = id ? await Category.findById(id) : null;
  if (id && (!current || current.deleted)) throw new Error('notFound');
  const parsed = categoryInputSchema.safeParse(JSON.parse(String(data.get('category') ?? '{}')));
  if (!parsed.success) throw new Error('invalidRequest');
  const body = parsed.data;
  const code = normalizeCategoryCode(String(body.code ?? ''));
  const name = { en: String(body.name?.en ?? '').trim(), ar: String(body.name?.ar ?? '').trim() };
  if (!name.en || !name.ar || name.en.length > 150 || name.ar.length > 150) throw new Error('invalidName');
  if (typeof body.enabled !== 'boolean') throw new Error('invalidStatus');
  const sortOrder = Number(body.sortOrder ?? 0);
  if (!Number.isSafeInteger(sortOrder) || sortOrder < 0 || sortOrder > 9999) throw new Error('invalidOrder');
  await Category.init();
  if (await Category.exists({ code, ...(id ? { _id: { $ne: id } } : {}) })) throw new Error('duplicateCode');
  const images = [...data.getAll('image'), ...data.getAll('images')];
  if (!images.every((item) => item instanceof File)) throw new CatalogImageError('imageInvalid');
  if (images.length > 1) throw new Error('oneImage');
  const category = current ?? new Category({ slug: `category-${randomUUID()}` });
  try {
    return await saveCatalogImage(images[0] as File | undefined, current?.image, async (image) => {
      // Backfill legacy links before a rename, including archived products.
      if (current?.name) await Product.updateMany({ categoryId: { $exists: false }, 'category.en': current.name.en, 'category.ar': current.name.ar }, { $set: { categoryId: current._id } });
      category.set({ name, code, enabled: body.enabled, sortOrder, image });
      return category.save();
    });
  } catch (error) {
    if ((error as { code?: number }).code === 11000) throw new Error('duplicateCode');
    throw error;
  }
}

export async function deleteAdminCategory(id: string) {
  const category = await Category.findById(id);
  if (!category || category.deleted) throw new Error('notFound');
  // Include archived products and unmigrated legacy associations.
  if (await Product.exists({ $or: [{ categoryId: id }, { categoryId: { $exists: false },
    'category.en': category.name?.en, 'category.ar': category.name?.ar }] })) throw new Error('referenced');
  // A tombstone also protects associations against an in-flight product create.
  // Its code/slug remain reserved; images are retained for recovery.
  category.set({ deleted: true, enabled: false });
  await category.save({ validateModifiedOnly: true });
}
