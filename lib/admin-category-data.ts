import 'server-only';
import { randomUUID } from 'node:crypto';
import Category from '@/models/Category';
import Product from '@/models/Product';
import { generateCategoryCode, normalizeCategoryCode } from '@/utils/category-code';
import { saveCatalogImage } from '@/lib/catalog-image-storage';
import { CatalogImageError } from '@/lib/image-processing';
import { categoryInputSchema } from '@/lib/category-validation';
import { withCategoryWrite } from '@/lib/category-write';

export class CategoryReferencedError extends Error {
  readonly productCount: number;

  constructor(productCount: number) {
    super('referenced');
    this.productCount = productCount;
  }
}

export async function saveAdminCategory(data: FormData, id?: string) {
  const current = id ? await Category.findById(id) : null;
  if (id && (!current || current.deleted)) throw new Error('notFound');
  const parsed = categoryInputSchema.safeParse(JSON.parse(String(data.get('category') ?? '{}')));
  if (!parsed.success) throw new Error('invalidRequest');
  const body = parsed.data;
  const { name, enabled } = body;
  const suppliedCode = body.code?.trim();
  const code = suppliedCode ? normalizeCategoryCode(suppliedCode)
    : current?.code ?? normalizeCategoryCode(generateCategoryCode(name.en));
  if (current && current.code !== code) throw new Error('codeImmutable');
  if (!current) {
    await Category.init();
    if (await Category.exists({ code })) throw new Error('duplicateCode');
  }
  const images = [...data.getAll('image'), ...data.getAll('images')];
  if (!images.every((item) => item instanceof File)) throw new CatalogImageError('imageInvalid');
  if (images.length > 1) throw new Error('oneImage');
  const category = current ?? new Category({ slug: `category-${randomUUID()}`, code });
  try {
    return await saveCatalogImage(images[0] as File | undefined, current?.image, async (image) => {
      category.set({ name, enabled, image });
      return category.save();
    });
  } catch (error) {
    if ((error as { code?: number }).code === 11000) throw new Error('duplicateCode');
    throw error;
  }
}

export async function deleteAdminCategory(id: string) {
  await withCategoryWrite(id, async () => {
    const category = await Category.findById(id);
    if (!category || category.deleted) throw new Error('notFound');
    // Category references include archived products.
    const productCount = await Product.countDocuments({ categoryId: category._id });
    if (productCount) throw new CategoryReferencedError(productCount);
    category.set({ deleted: true, enabled: false });
    await category.save({ validateModifiedOnly: true });
  });
}
