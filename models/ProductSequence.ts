import 'server-only';
import mongoose, { Schema, type Model } from 'mongoose';

type Sequence = { _id: string; value: number };
const schema = new Schema<Sequence>({ _id: String, value: { type: Number, required: true } });
export default (mongoose.models.ProductSequence as Model<Sequence> | undefined) ?? mongoose.model<Sequence>('ProductSequence', schema);
