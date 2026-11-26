"use client";

import { M } from "@/lib/member-theme";

export default function MemberLeadsPaginationFooter({
  page,
  maxPage,
  pageInput,
  setPageInput,
  setPage,
  goToPage,
}: {
  page: number;
  maxPage: number;
  pageInput: string;
  setPageInput: (s: string) => void;
  setPage: (p: number) => void;
  goToPage: () => void;
}) {
  return (
    <div
      className="flex flex-wrap items-center justify-between gap-3 px-3 py-2.5 border-t text-[12px]"
      style={{ borderColor: M.borderSubtle, background: M.surface }}
    >
      <span style={{ color: M.textMuted }}>
        Page {Math.min(page, maxPage)} / {maxPage}
      </span>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => setPage(page - 1)}
          className="rounded-md px-2.5 py-1 font-semibold disabled:opacity-40 border"
          style={{ borderColor: M.borderDefault, color: M.textSecondary }}
        >
          Précédent
        </button>
        <button
          type="button"
          disabled={page >= maxPage}
          onClick={() => setPage(page + 1)}
          className="rounded-md px-2.5 py-1 font-semibold disabled:opacity-40 border"
          style={{ borderColor: M.borderDefault, color: M.textSecondary }}
        >
          Suivant
        </button>
        <span className="hidden sm:inline w-px h-5 self-center shrink-0" style={{ background: M.borderDefault }} aria-hidden />
        <label className="flex flex-wrap items-center gap-1.5">
          <span className="whitespace-nowrap" style={{ color: M.textMuted }}>
            Aller à la page
          </span>
          <input
            type="number"
            min={1}
            max={maxPage}
            inputMode="numeric"
            aria-label="Numéro de page"
            value={pageInput}
            onChange={(e) => setPageInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                goToPage();
              }
            }}
            disabled={maxPage <= 1}
            className="w-14 rounded-md border px-2 py-1 text-center font-mono tabular-nums text-[12px] outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
            style={{
              background: M.surface,
              borderColor: M.borderDefault,
              color: M.textPrimary,
            }}
          />
          <span style={{ color: M.textMuted }}>/ {maxPage}</span>
        </label>
        <button
          type="button"
          disabled={maxPage <= 1}
          onClick={goToPage}
          className="rounded-md px-2.5 py-1 font-semibold disabled:opacity-40 border"
          style={{ borderColor: M.acc + "66", color: M.acc }}
        >
          OK
        </button>
      </div>
    </div>
  );
}
