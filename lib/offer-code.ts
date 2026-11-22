import 'server-only';

import mongoose, { Schema, type Model } from 'mongoose';

type Counter = { _id: string; value: number };
const counterSchema = new Schema<Counter>({
  _id: { type: String, required: true },
  value: { type: Number, required: true },
}, { versionKey: false });

export const OfferCounter = (mongoose.models.OfferCounter as Model<Counter> | undefined) ??
  mongoose.model<Counter>('OfferCounter', counterSchema);

export function isDuplicateKey(error: unknown) {
  return error instanceof Error && 'code' in error && error.code === 11000;
}

export async function allocateOfferCode() {
  const filter = { _id: 'bundle-offer' };
  const increment = { $inc: { value: 1 } };
  let counter;
  try {
    counter = await OfferCounter.findOneAndUpdate(filter, increment, { upsert: true, returnDocument: 'after' });
  } catch (error) {
    // Concurrent first upserts can contend for the singleton MongoDB _id.
    if (!isDuplicateKey(error)) throw error;
    counter = await OfferCounter.findOneAndUpdate(filter, increment, { returnDocument: 'after' });
  }
  if (!counter || !Number.isSafeInteger(counter.value) || counter.value < 1) {
    throw new Error('The bundle offer sequence is invalid.');
  }
  return `OFF-${String(counter.value).padStart(4, '0')}`;
}
