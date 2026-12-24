import { timingSafeEqual } from "node:crypto";

type Bucket = { until: number; count: number };

const buckets = new Map<string, Bucket>();
const MAX_BUCKETS = 4096;

export function resetRateLimitsForTest() {
  buckets.clear();
}

export function clientIp(req: Request): string {
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return "local";
}

export function checkRateLimit(
  key: string,
  max: number,
  windowMs = 60_000,
): boolean {
  const now = Date.now();
  const bucket = buckets.get(key);
  if (bucket && bucket.until > now) {
    bucket.count += 1;
    return bucket.count > max;
  }
  if (buckets.size >= MAX_BUCKETS) {
    for (const [k, v] of buckets) {
      if (v.until <= now) buckets.delete(k);
    }
    if (buckets.size >= MAX_BUCKETS) return true;
  }
  buckets.set(key, { until: now + windowMs, count: 1 });
  return false;
}

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.get("authorization");
  if (!header) return null;
  const match = /^Bearer\s+(\S+)$/i.exec(header.trim());
  return match ? match[1] : null;
}

export function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

export function isAllowedOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  if (!host) return true;
  try {
    const parsedOrigin = new URL(origin);
    if (parsedOrigin.host === host) return true;
    const configured = process.env.NEXT_PUBLIC_APP_URL;
    if (configured) {
      const parsedConfigured = new URL(configured);
      if (parsedOrigin.origin === parsedConfigured.origin) return true;
    }
    return false;
  } catch {
    return false;
  }
}

export type JsonReadResult =
  | { ok: true; data: unknown }
  | { ok: false; status: 400 | 413 };

export async function readJsonBody(
  req: Request,
  maxBytes: number,
): Promise<JsonReadResult> {
  const declared = Number(req.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes) {
    return { ok: false, status: 413 };
  }
  let text: string;
  try {
    text = await req.text();
  } catch {
    return { ok: false, status: 400 };
  }
  if (Buffer.byteLength(text, "utf8") > maxBytes) {
    return { ok: false, status: 413 };
  }
  try {
    return { ok: true, data: JSON.parse(text) };
  } catch {
    return { ok: false, status: 400 };
  }
}
