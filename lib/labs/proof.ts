import {
  randomBytes,
  createCipheriv,
  createDecipheriv,
  createHash,
  randomUUID,
} from "node:crypto";
import type { Session } from "./model";
const key = createHash("sha256")
  .update(
    process.env.LAB_SESSION_SECRET ||
      process.env.SUPABASE_SECRET_KEY ||
      randomUUID(),
  )
  .digest();
export function seal(s: Session) {
  const iv = randomBytes(12),
    cipher = createCipheriv("aes-256-gcm", key, iv);
  const body = Buffer.concat([
    cipher.update(JSON.stringify(s)),
    cipher.final(),
  ]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64url");
}
export function read(proof: string): Session {
  const buf = Buffer.from(proof, "base64url"),
    cipher = createDecipheriv("aes-256-gcm", key, buf.subarray(0, 12));
  cipher.setAuthTag(buf.subarray(12, 28));
  return JSON.parse(
    Buffer.concat([cipher.update(buf.subarray(28)), cipher.final()]).toString(),
  );
}
