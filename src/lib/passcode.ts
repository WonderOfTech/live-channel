const KEY = "lyc.passcode";

export function getPasscode(): string | null {
  try { return localStorage.getItem(KEY); } catch { return null; }
}
export function setPasscode(p: string): void {
  try { localStorage.setItem(KEY, p); } catch { /* storage unavailable */ }
}
export function clearPasscode(): void {
  try { localStorage.removeItem(KEY); } catch { /* storage unavailable */ }
}
