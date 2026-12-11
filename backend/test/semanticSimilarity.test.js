import test from "node:test";
import assert from "node:assert/strict";
import { cosineSimilarity, scoreEmbeddedAffinity } from "../src/utils/semanticSimilarity.js";

test("cosine similarity returns normalized similarity and rejects unrelated vectors", () => {
  assert.equal(cosineSimilarity([1, 0], [1, 0]), 1);
  assert.equal(cosineSimilarity([1, 0], [0, 1]), 0);
});

test("recommendation scoring considers multiple declared interests and names the strongest one", () => {
  const result = scoreEmbeddedAffinity({
    interests: [
      { id: "musica", vector: [0.1, 0.99] },
      { id: "tecnologia", vector: [0.99, 0.1] },
    ],
    item: [1, 0],
  });
  assert.match(result.reasons[0], /Tecnología/);
  assert.ok(result.affinity > 0.28);
});

test("low semantic similarity does not produce a fabricated reason", () => {
  const result = scoreEmbeddedAffinity({
    interests: [{ id: "tecnologia", vector: [1, 0] }],
    item: [0.1, 0.995],
  });
  assert.deepEqual(result.reasons, []);
});
