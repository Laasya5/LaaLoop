import { createHmac, createHash, randomBytes, timingSafeEqual } from "node:crypto";

export function randomToken(bytes = 32) {
  return randomBytes(bytes).toString("base64url");
}

export function sha256(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

export function hmacToken(value: string) {
  const secret = process.env.FRIENDS_ACCESS_SECRET;
  if (!secret) throw new Error("FRIENDS_ACCESS_SECRET is not configured.");
  return createHmac("sha256", secret).update(value).digest("hex");
}

export function safeTokenEqual(left: string, right: string) {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer);
}
