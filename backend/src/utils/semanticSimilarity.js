import { createHash } from "node:crypto";
import { pipeline } from "@huggingface/transformers";
import RecommendationEmbedding from "../models/RecommendationEmbedding.js";
import { INTEREST_CATALOG, normalizeText, sanitizeInterests } from "./interests.js";

export const EMBEDDING_MODEL = "Xenova/paraphrase-multilingual-MiniLM-L12-v2";
const MODEL_REVISION = "v1";
const MIN_SIMILARITY = 0.28;
let extractorPromise;

const getExtractor = () => {
  if (!extractorPromise) {
    extractorPromise = pipeline("feature-extraction", EMBEDDING_MODEL, { dtype: "q8" });
  }
  return extractorPromise;
};

const contentHash = (text) => createHash("sha256")
  .update(`${MODEL_REVISION}\n${normalizeText(text).slice(0, 5000)}`)
  .digest("hex");

/** Persist vectors by resource key and content hash; changed text is re-embedded once. */
export const getTextEmbeddings = async (records) => {
  const unique = [...new Map(records.filter((record) => record?.key && record?.text?.trim())
    .map((record) => [record.key, { ...record, text: record.text.trim().slice(0, 5000) }])).values()];
  if (!unique.length) return new Map();

  const keys = unique.map(({ key }) => key);
  const cached = await RecommendationEmbedding.find({ key: { $in: keys }, model: EMBEDDING_MODEL })
    .select("key hash vector")
    .lean();
  const cacheByKey = new Map(cached.map((entry) => [entry.key, entry]));
  const missing = unique.filter((record) => cacheByKey.get(record.key)?.hash !== contentHash(record.text));

  if (missing.length) {
    const extractor = await getExtractor();
    const output = await extractor(missing.map(({ text }) => text), { pooling: "mean", normalize: true });
    const vectors = output.tolist().map((row) => Array.isArray(row[0]) ? row[0] : row);
    const writes = missing.map((record, index) => ({
      updateOne: {
        filter: { key: record.key },
        update: { $set: {
          key: record.key,
          model: EMBEDDING_MODEL,
          hash: contentHash(record.text),
          vector: Array.from(vectors[index]),
          embeddedAt: new Date(),
        } },
        upsert: true,
      },
    }));
    await RecommendationEmbedding.bulkWrite(writes, { ordered: false });
    for (let index = 0; index < missing.length; index += 1) {
      cacheByKey.set(missing[index].key, { key: missing[index].key, vector: vectors[index] });
    }
  }

  return new Map(unique.map(({ key }) => [key, cacheByKey.get(key)?.vector || []]));
};

export const cosineSimilarity = (left = [], right = []) => {
  if (left.length !== right.length || !left.length) return 0;
  let dot = 0;
  let leftNorm = 0;
  let rightNorm = 0;
  for (let index = 0; index < left.length; index += 1) {
    dot += left[index] * right[index];
    leftNorm += left[index] * left[index];
    rightNorm += right[index] * right[index];
  }
  return leftNorm && rightNorm ? dot / (Math.sqrt(leftNorm) * Math.sqrt(rightNorm)) : 0;
};

const labelForInterest = (id) => INTEREST_CATALOG.find((interest) => interest.id === id)?.label || id;

export const scoreEmbeddedAffinity = ({ interests = [], profile = [], activity = [], item = [] }) => {
  const choices = [];
  for (const interest of interests) {
    choices.push({
      score: cosineSimilarity(interest.vector, item),
      reason: `Se relaciona con tu interés: ${labelForInterest(interest.id)}`,
      priority: 1.12,
    });
  }
  if (profile.length) choices.push({
    score: cosineSimilarity(profile, item),
    reason: "Se relaciona con tu carrera o descripción de perfil",
    priority: 0.84,
  });
  if (activity.length) choices.push({
    score: cosineSimilarity(activity, item),
    reason: "Se relaciona con tus publicaciones o comentarios",
    priority: 0.7,
  });

  const eligible = choices.filter((choice) => choice.score >= MIN_SIMILARITY);
  const best = eligible.reduce((current, choice) =>
    !current || choice.score * choice.priority > current.score * current.priority ? choice : current, null);
  const relevance = best
    ? best.score * best.priority
    : choices.reduce((highest, choice) => Math.max(highest, choice.score * choice.priority), 0);
  return {
    affinity: relevance,
    reasons: best ? [best.reason] : [],
  };
};

export const buildInterestTexts = (interestIds) => {
  const labels = new Map(INTEREST_CATALOG.map(({ id, label }) => [id, label]));
  return sanitizeInterests(interestIds).map((id) => ({ id, text: labels.get(id) || id }));
};

export const MIN_RECOMMENDATION_AFFINITY = MIN_SIMILARITY;
