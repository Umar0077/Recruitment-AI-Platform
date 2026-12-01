export function validateAdminPassword(password: string): string | null {
  if (password.length < 8) return "Password must be at least 8 characters long.";
  if (password.length > 128) return "Password must be at most 128 characters long.";
  if (!/[A-Z]/.test(password)) return "Password must include at least 1 uppercase letter (A–Z).";
  if (!/\d/.test(password)) return "Password must include at least 1 number (0–9).";
  if (!/[^a-zA-Z0-9]/.test(password)) return "Password must include at least 1 special character.";
  if (/^(.)\1+$/.test(password)) return "Password cannot consist of a single repeated character.";
  return null;
}
