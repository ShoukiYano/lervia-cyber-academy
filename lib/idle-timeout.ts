export const IDLE_TIMEOUT_MS = 60 * 60 * 1000; // 1 hour
export const LAST_ACTIVITY_KEY = "academy:lastActivity";

export function readLastActivity(): number {
  try {
    const raw = localStorage.getItem(LAST_ACTIVITY_KEY);
    if (!raw) return 0;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch {
    return 0;
  }
}

export function touchActivity(now = Date.now()): void {
  try {
    localStorage.setItem(LAST_ACTIVITY_KEY, String(now));
  } catch {
    // Ignore storage errors
  }
}

export function clearActivity(): void {
  try {
    localStorage.removeItem(LAST_ACTIVITY_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function isIdleExpired(
  lastActivity: number,
  now = Date.now(),
  timeoutMs = IDLE_TIMEOUT_MS,
): boolean {
  if (!lastActivity || lastActivity <= 0) return false;
  return now - lastActivity >= timeoutMs;
}
