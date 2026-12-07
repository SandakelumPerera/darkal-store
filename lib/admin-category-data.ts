import 'server-only';
import { randomUUID } from 'node:crypto';
import Category from '@/models/Category';
import Product from '@/models/Product';
import { normalizeCategoryCode } from '@/utils/category-code';
import { saveProductImages } from '@/lib/product-images';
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
  // Backfill legacy links before a rename, including archived products.
  if (current?.name) await Product.updateMany({ categoryId: { $exists: false }, 'category.en': current.name.en, 'category.ar': current.name.ar }, { $set: { categoryId: current._id } });
  const category = current ?? new Category({ slug: `category-${randomUUID()}` });
  const images = data.getAll('images').filter((item): item is File => item instanceof File && item.size > 0);
  const retained = body.keepImage === true && current?.image ? [current.image] : [];
  if (images.length + retained.length > 1) throw new Error('oneImage');
  const previousImages = current?.image ? [current.image] : [];
  const imageKey = `CATEGORY-${String(category._id).toUpperCase()}`;
  // The existing staged conversion, validation, rollback and cleanup pipeline
  // handles the optional single image, including removing an old upload.
  return saveProductImages({ images, existingImages: retained, sku: imageKey,
    previousSku: current ? imageKey : undefined, previousImages, allowEmpty: true }, async urls => {
    category.set({ name, code, enabled: body.enabled, sortOrder, image: urls[0] ?? '' });
    try { await category.save(); }
    catch (error) {
      if ((error as { code?: number }).code === 11000) throw new Error('duplicateCode');
      throw error;
    }
    return category;
  });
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
  await category.save();
}
