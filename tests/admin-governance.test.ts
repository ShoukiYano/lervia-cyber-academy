import { describe, it, expect } from "vitest";
import {
  analyzeWeakChapters,
  buildProgressCsv,
  escapeCsvCell,
  isSuspiciousCtfSpeed,
  isValidHttpsUrl,
  parseDeviceLabel,
} from "../lib/admin-governance";

describe("admin-governance", () => {
  it("escapes CSV cells and neutralizes formula injection", () => {
    expect(escapeCsvCell("=CMD|' /C calc'!A0")).toBe("'=CMD|' /C calc'!A0");
    expect(escapeCsvCell("+SUM(A1:A2)")).toBe("'+SUM(A1:A2)");
    expect(escapeCsvCell("-1+1")).toBe("'-1+1");
    expect(escapeCsvCell("@mention")).toBe("'@mention");
    expect(escapeCsvCell('a,"b"')).toBe('"a,""b"""');
  });

  it("builds UTF-8 BOM CSV with user progress rows", () => {
    const csv = buildProgressCsv([
      {
        id: "u1",
        email: "alice@example.com",
        displayName: "Alice",
        role: "student",
        cleared: 5,
        xp: 500,
        lastSignInAt: "2026-12-25T00:00:00Z",
      },
    ]);
    expect(csv.startsWith("\uFEFFuser_id,email,display_name")).toBe(true);
    expect(csv).toContain("u1,alice@example.com,Alice,student,5,500");
  });

  it("analyzes weakest chapters sorted ascending by completion rate", () => {
    const result = analyzeWeakChapters(
      ["u1", "u2"],
      [
        { owner: "u1", lesson: 0 },
        { owner: "u2", lesson: 0 },
      ],
    );
    expect(result.length).toBeGreaterThan(0);
    for (let i = 1; i < result.length; i++) {
      expect(result[i].completionRate).toBeGreaterThanOrEqual(
        result[i - 1].completionRate,
      );
    }
    const ch0 = result.find((c) => c.chapter === 0);
    expect(ch0?.clearedSlots).toBe(2);
  });

  it("parses readable device labels from User-Agent", () => {
    expect(
      parseDeviceLabel(
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130.0.0.0 Safari/537.36",
      ),
    ).toBe("Windows / Chrome");
    expect(
      parseDeviceLabel(
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/17.0 Safari/605.1.15",
      ),
    ).toBe("macOS / Safari");
    expect(
      parseDeviceLabel(
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0.0.0 Edg/130.0.0.0",
      ),
    ).toBe("Windows / Edge");
  });

  it("detects suspiciously fast CTF solves and validates HTTPS URLs", () => {
    expect(isSuspiciousCtfSpeed(1200)).toBe(true);
    expect(isSuspiciousCtfSpeed(4999)).toBe(true);
    expect(isSuspiciousCtfSpeed(5000)).toBe(false);
    expect(isSuspiciousCtfSpeed(30000)).toBe(false);

    expect(isValidHttpsUrl("https://idp.example.com/saml")).toBe(true);
    expect(isValidHttpsUrl("http://idp.example.com/saml")).toBe(false);
    expect(isValidHttpsUrl("javascript:alert(1)")).toBe(false);
  });
});
