// Run with the same alias loader as repository scripts; no option keys, codes,
// historical snapshots, orders or image files are rewritten.
import mongoose from 'mongoose';
import connectDB from '@/lib/mongodb';
import Category from '@/models/Category';
import Product from '@/models/Product';

try {
  await connectDB();
  // Abort on duplicate historical SKUs before modifying any product data.
  await Product.init();
  await Category.init();
  let migrated = 0;
  let skipped = 0;
  for await (const product of Product.find({ categoryId: { $exists: false } }).cursor()) {
    const name = { en: product.category.en, ar: product.category.ar };
    const category = await Category.findOne({
      'name.en': name.en, 'name.ar': name.ar, 'image.key': { $exists: true }, deleted: { $ne: true },
    });
    if (!category) {
      skipped++;
      continue;
    }
    await Product.updateOne({ _id: product._id, categoryId: { $exists: false } }, { $set: { categoryId: category._id } });
    migrated++;
  }
  console.log(`Category migration complete. ${migrated} products linked, ${skipped} awaiting a category with an uploaded image.`);
} finally {
  await mongoose.disconnect();
}
