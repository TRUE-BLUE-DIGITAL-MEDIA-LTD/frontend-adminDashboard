export const SET_PASSWORD_TOKEN_KEY = "oxyclick.setPasswordToken";

function tabStorage(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

/** Token kept for this tab after the invite query is stripped from the URL. */
export function readSetPasswordToken(): string | undefined {
  try {
    return tabStorage()?.getItem(SET_PASSWORD_TOKEN_KEY) || undefined;
  } catch {
    return undefined;
  }
}

export function writeSetPasswordToken(token: string): void {
  try {
    tabStorage()?.setItem(SET_PASSWORD_TOKEN_KEY, token);
  } catch {
    // Storage can be blocked; the in-memory token still works until reload.
  }
}

export function clearSetPasswordToken(): void {
  try {
    tabStorage()?.removeItem(SET_PASSWORD_TOKEN_KEY);
  } catch {
    // ignore
  }
}
