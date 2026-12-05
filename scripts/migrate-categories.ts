// Run with the same alias loader as repository scripts; no option keys, codes,
// historical snapshots, orders or image files are rewritten.
import { createHash } from 'node:crypto';
import mongoose from 'mongoose';
import connectDB from '@/lib/mongodb';
import Category from '@/models/Category';
import Product from '@/models/Product';
import { adminCategories } from '@/scripts/category-migration-seed';

try {
  await connectDB();
  // Abort on duplicate historical SKUs before modifying any product data.
  await Product.init();
  await Category.init();
  for (const [index, seed] of adminCategories.entries()) {
    await Category.updateOne({ slug: seed.slug }, { $setOnInsert: {
      name: seed.name, code: seed.code, enabled: true, sortOrder: index, image: '', deleted: false,
    } }, { upsert: true, runValidators: true });
  }
  let migrated = 0;
  for await (const product of Product.find({ categoryId: { $exists: false } }).cursor()) {
    const name = { en: product.category.en, ar: product.category.ar };
    let category = await Category.findOne({ 'name.en': name.en, 'name.ar': name.ar });
    if (!category) {
      const hash = createHash('sha256').update(JSON.stringify(name)).digest('hex').slice(0, 12);
      // Unrecognized historical categories remain associated but do not appear
      // in navigation until an administrator reviews/enables them.
      category = await Category.findOneAndUpdate({ slug: `legacy-${hash}` }, { $setOnInsert: {
        name, code: `X${hash.toUpperCase()}`, enabled: false, sortOrder: 0, image: '', deleted: false,
      } }, { upsert: true, new: true, runValidators: true });
    }
    await Product.updateOne({ _id: product._id, categoryId: { $exists: false } }, { $set: { categoryId: category!._id } });
    migrated++;
  }
  console.log(`Category migration complete: ${migrated} product associations added. Existing codes and options preserved.`);
} finally {
  await mongoose.disconnect();
}
