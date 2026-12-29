import { createHash, randomBytes } from "node:crypto";

export const createEmailVerificationToken = () => {
  const token = randomBytes(32).toString("hex");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
  return { token, tokenHash, expiresAt };
};

export const hashEmailVerificationToken = (token) =>
  createHash("sha256").update(String(token || "")).digest("hex");
