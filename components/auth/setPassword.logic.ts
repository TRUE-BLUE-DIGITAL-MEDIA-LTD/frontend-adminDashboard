export const MIN_PASSWORD = 8;
export const MAX_PASSWORD = 128;

/** Returns an error message, or null when the pair is acceptable. */
export function validateNewPassword(
  password: string,
  confirm: string,
): string | null {
  if (password.length < MIN_PASSWORD) return "Use at least 8 characters";
  if (password.length > MAX_PASSWORD) return "Use at most 128 characters";
  if (password !== confirm) return "Passwords do not match";
  return null;
}
