import mongoose from "mongoose";

const recommendationEmbeddingSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true, index: true },
  model: { type: String, required: true },
  hash: { type: String, required: true },
  vector: { type: [Number], required: true },
  embeddedAt: { type: Date, default: Date.now },
}, { versionKey: false });

export default mongoose.model("RecommendationEmbedding", recommendationEmbeddingSchema);
