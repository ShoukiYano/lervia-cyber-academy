import { describe, it, expect, beforeEach } from "vitest";
import {
  DISPLAY_NAME_MAX,
  evaluatePassword,
  mapAuthError,
  PASSWORD_MAX,
  sanitizeDisplayName,
  validateEmail,
  validatePassword,
} from "../lib/auth-validation";
import {
  IDLE_TIMEOUT_MS,
  isIdleExpired,
} from "../lib/idle-timeout";
import {
  checkRateLimit,
  clientIp,
  extractBearerToken,
  isAllowedOrigin,
  readJsonBody,
  resetRateLimitsForTest,
  safeEqual,
} from "../lib/server-security";

describe("auth-validation", () => {
  it("sanitizes display names and rejects whitespace-only or control chars", () => {
    expect(sanitizeDisplayName("  青空  ")).toBe("青空");
    expect(sanitizeDisplayName("　 \t ")).toBe("");
    expect(sanitizeDisplayName("bad\u0000name")).toBe("");
    expect(sanitizeDisplayName("a".repeat(DISPLAY_NAME_MAX))).toHaveLength(
      DISPLAY_NAME_MAX,
    );
    expect(sanitizeDisplayName("a".repeat(DISPLAY_NAME_MAX + 1))).toBe("");
  });

  it("validates emails", () => {
    expect(validateEmail("user@example.com")).toBeNull();
    expect(validateEmail("invalid-email")).not.toBeNull();
    expect(validateEmail("")).not.toBeNull();
    expect(validateEmail("a".repeat(250) + "@b.co")).not.toBeNull();
  });

  it("enforces password policy and confirmation", () => {
    expect(validatePassword("short1")).not.toBeNull();
    expect(validatePassword("abcdefgh")).not.toBeNull();
    expect(validatePassword("12345678")).not.toBeNull();
    expect(validatePassword(" test1234 ")).not.toBeNull();
    expect(validatePassword("a1".repeat(PASSWORD_MAX))).not.toBeNull();
    expect(validatePassword("test-only-123", "different-123")).not.toBeNull();
    expect(validatePassword("test-only-123", "test-only-123")).toBeNull();
  });

  it("scores password strength accurately", () => {
    expect(evaluatePassword("").score).toBe(0);
    expect(evaluatePassword("abcdefg").score).toBe(1);
    expect(evaluatePassword("password1").score).toBe(2);
    expect(evaluatePassword("Str0ng!Pass#2026").score).toBe(3);
  });

  it("maps auth errors to localized, enumeration-safe Japanese messages", () => {
    expect(
      mapAuthError("login", { message: "Invalid login credentials" }),
    ).toContain("正しくありません");
    expect(
      mapAuthError("signup", { message: "User already registered" }),
    ).not.toContain("already");
    expect(
      mapAuthError("reset", { message: "User not found" }),
    ).toContain("登録済みの場合");
    expect(
      mapAuthError("login", { message: "Too many requests", status: 429 }),
    ).toContain("集中");
    expect(
      mapAuthError("login", { message: "User is banned" }),
    ).toContain("承認待ち");
  });
});

describe("server-security", () => {
  beforeEach(() => {
    resetRateLimitsForTest();
  });

  it("extracts Bearer tokens strictly", () => {
    const okReq = new Request("http://localhost/api/test", {
      headers: { Authorization: "Bearer tok_123.abc" },
    });
    expect(extractBearerToken(okReq)).toBe("tok_123.abc");

    const badReq = new Request("http://localhost/api/test", {
      headers: { Authorization: "Basic dXNlcjpwYXNz" },
    });
    expect(extractBearerToken(badReq)).toBeNull();

    const emptyReq = new Request("http://localhost/api/test");
    expect(extractBearerToken(emptyReq)).toBeNull();
  });

  it("compares strings in constant time", () => {
    expect(safeEqual("STUDY{abc123}", "STUDY{abc123}")).toBe(true);
    expect(safeEqual("STUDY{abc123}", "STUDY{abc124}")).toBe(false);
    expect(safeEqual("short", "longer-string")).toBe(false);
  });

  it("enforces rate limits per key", () => {
    expect(checkRateLimit("k1", 2, 60_000)).toBe(false);
    expect(checkRateLimit("k1", 2, 60_000)).toBe(false);
    expect(checkRateLimit("k1", 2, 60_000)).toBe(true);
    expect(checkRateLimit("k2", 2, 60_000)).toBe(false);
  });

  it("extracts client IP from proxy headers", () => {
    const req1 = new Request("http://localhost/api/test", {
      headers: { "x-real-ip": "203.0.113.10" },
    });
    expect(clientIp(req1)).toBe("203.0.113.10");

    const req2 = new Request("http://localhost/api/test", {
      headers: { "x-forwarded-for": "198.51.100.7, 10.0.0.1" },
    });
    expect(clientIp(req2)).toBe("198.51.100.7");
  });

  it("validates Origin against Host", () => {
    const same = new Request("http://127.0.0.1:3300/api/test", {
      headers: { host: "127.0.0.1:3300", origin: "http://127.0.0.1:3300" },
    });
    expect(isAllowedOrigin(same)).toBe(true);

    const cross = new Request("http://127.0.0.1:3300/api/test", {
      headers: { host: "127.0.0.1:3300", origin: "https://evil.invalid" },
    });
    expect(isAllowedOrigin(cross)).toBe(false);
  });

  it("enforces JSON body byte size limit even without content-length", async () => {
    const valid = new Request("http://localhost/api/test", {
      method: "POST",
      body: JSON.stringify({ ok: true }),
    });
    const r1 = await readJsonBody(valid, 1024);
    expect(r1).toEqual({ ok: true, data: { ok: true } });

    const oversized = new Request("http://localhost/api/test", {
      method: "POST",
      body: JSON.stringify({ data: "x".repeat(200) }),
    });
    const r2 = await readJsonBody(oversized, 64);
    expect(r2).toEqual({ ok: false, status: 413 });

    const invalidJson = new Request("http://localhost/api/test", {
      method: "POST",
      body: "{bad json",
    });
    const r3 = await readJsonBody(invalidJson, 1024);
    expect(r3).toEqual({ ok: false, status: 400 });
  });

  it("detects 1-hour idle session timeout accurately", () => {
    const now = 1_700_000_000_000;
    expect(IDLE_TIMEOUT_MS).toBe(3_600_000);
    expect(isIdleExpired(0, now)).toBe(false);
    expect(isIdleExpired(now - 3_599_999, now)).toBe(false);
    expect(isIdleExpired(now - 3_600_000, now)).toBe(true);
    expect(isIdleExpired(now - 7_200_000, now)).toBe(true);
  });
});
