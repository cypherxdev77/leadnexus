/** Log minimal en dev uniquement (évite le bruit en prod). */
export function devDebug(scope: string, err: unknown): void {
  if (process.env.NODE_ENV === "development") {
    console.debug(`[LeadNexus][${scope}]`, err);
  }
}
