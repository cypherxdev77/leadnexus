/** Cookie de présence (non-HttpOnly) pour le middleware Next.js — le JWT reste en localStorage. */
export const SESSION_PRESENCE_COOKIE = "ln_session";

export function setSessionPresenceCookie(): void {
  if (typeof document === "undefined") return;
  document.cookie = `${SESSION_PRESENCE_COOKIE}=1; path=/; max-age=7200; SameSite=Strict`;
}

export function clearSessionPresenceCookie(): void {
  if (typeof document === "undefined") return;
  document.cookie = `${SESSION_PRESENCE_COOKIE}=; path=/; max-age=0; SameSite=Strict`;
}
