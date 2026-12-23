/**
 * Phones only: a computer has no GPS, so its browser guesses a position that can
 * be far off. Tablets count as computers. The server enforces the same rule: keep
 * in step with `rota/attendance/phone-only.guard.ts` in server-dashboard.
 */
export function isPhone(
  userAgent: string = typeof navigator === "undefined" ? "" : navigator.userAgent,
): boolean {
  return /iPhone|iPod|Android.*Mobile/i.test(userAgent);
}
