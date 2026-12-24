import { all, chapters } from "./course";

export type CsvUserRow = {
  id: string;
  email: string;
  displayName: string;
  role: string;
  cleared: number;
  xp: number;
  lastSignInAt: string | null;
};

export type ChapterWeakness = {
  chapter: number;
  title: string;
  lessonCount: number;
  completionRate: number;
  clearedSlots: number;
  totalSlots: number;
};

export type AlertKind =
  | "FLAG_REUSE"
  | "BRUTE_FORCE"
  | "SPEED_ANOMALY"
  | "RATE_LIMIT";

export type AlertSeverity = "low" | "medium" | "high";

export function escapeCsvCell(value: string | number | null | undefined): string {
  let text = value === null || value === undefined ? "" : String(value);
  // Prevent CSV Formula Injection in Excel / Google Sheets
  if (/^[=+\-@\t\r]/.test(text)) {
    text = "'" + text;
  }
  if (/[",\r\n]/.test(text)) {
    return `"${text.replaceAll('"', '""')}"`;
  }
  return text;
}

export function buildProgressCsv(rows: CsvUserRow[]): string {
  const header = [
    "user_id",
    "email",
    "display_name",
    "role",
    "cleared_count",
    "total_xp",
    "last_sign_in_at",
  ];
  const lines = [
    header.join(","),
    ...rows.map((r) =>
      [
        r.id,
        r.email,
        r.displayName,
        r.role,
        r.cleared,
        r.xp,
        r.lastSignInAt || "",
      ]
        .map(escapeCsvCell)
        .join(","),
    ),
  ];
  // UTF-8 BOM for Excel Japanese compatibility
  return "\uFEFF" + lines.join("\r\n");
}

export function analyzeWeakChapters(
  studentIds: string[],
  awards: { owner: string; lesson: number }[],
): ChapterWeakness[] {
  const totalStudents = studentIds.length;
  const studentSet = new Set(studentIds);
  const perUserLessons = new Map<string, Set<number>>();
  for (const a of awards) {
    if (!studentSet.has(a.owner)) continue;
    let set = perUserLessons.get(a.owner);
    if (!set) {
      set = new Set<number>();
      perUserLessons.set(a.owner, set);
    }
    set.add(a.lesson);
  }

  const results: ChapterWeakness[] = [];
  for (let ch = 0; ch < chapters.length; ch++) {
    const lessonIds = all.flatMap((m, idx) => (m.chapter === ch ? [idx] : []));
    if (lessonIds.length === 0) continue;
    const totalSlots = totalStudents * lessonIds.length;
    let clearedSlots = 0;
    for (const uid of studentIds) {
      const done = perUserLessons.get(uid);
      if (!done) continue;
      for (const lid of lessonIds) {
        if (done.has(lid)) clearedSlots += 1;
      }
    }
    const completionRate =
      totalSlots > 0 ? Math.round((clearedSlots * 100) / totalSlots) : 0;
    results.push({
      chapter: ch,
      title: chapters[ch],
      lessonCount: lessonIds.length,
      completionRate,
      clearedSlots,
      totalSlots,
    });
  }
  return results.sort((a, b) => a.completionRate - b.completionRate);
}

export function parseDeviceLabel(userAgent: string): string {
  const ua = userAgent || "";
  const os = /Windows/i.test(ua)
    ? "Windows"
    : /Macintosh|Mac OS X/i.test(ua)
      ? "macOS"
      : /Android/i.test(ua)
        ? "Android"
        : /iPhone|iPad|iOS/i.test(ua)
          ? "iOS"
          : /Linux/i.test(ua)
            ? "Linux"
            : "Unknown OS";

  const browser = /Edg\//i.test(ua)
    ? "Edge"
    : /Chrome\//i.test(ua)
      ? "Chrome"
      : /Firefox\//i.test(ua)
        ? "Firefox"
        : /Safari\//i.test(ua)
          ? "Safari"
          : "Browser";

  return `${os} / ${browser}`;
}

export function isSuspiciousCtfSpeed(elapsedMs: number): boolean {
  return Number.isFinite(elapsedMs) && elapsedMs >= 0 && elapsedMs < 5000;
}

export function isValidHttpsUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}
