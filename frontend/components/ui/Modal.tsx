"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { M } from "@/lib/member-theme";

type ModalSize = "sm" | "md" | "lg" | "xl";

const SIZE_CLASS: Record<ModalSize, string> = {
  sm: "max-w-sm",
  md: "max-w-lg",
  lg: "max-w-2xl",
  xl: "max-w-4xl",
};

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: ReactNode;
  size?: ModalSize;
  layer?: "modal" | "top";
  children: ReactNode;
  /** Désactive le fermer en cliquant le backdrop */
  noBackdropClose?: boolean;
}

export function Modal({ isOpen, onClose, title, size = "md", layer = "modal", children, noBackdropClose = false }: ModalProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const titleId = useRef(`modal-title-${Math.random().toString(36).slice(2)}`);

  useEffect(() => {
    if (!isOpen) return;

    import("animejs").then(({ animate, cubicBezier }) => {
      if (backdropRef.current) {
        animate(backdropRef.current, { opacity: [0, 1], duration: 200, easing: "outCubic" });
      }
      if (panelRef.current) {
        animate(panelRef.current, {
          opacity: [0, 1],
          translateY: [18, 0],
          scale: [0.95, 1],
          easing: cubicBezier(0.22, 1, 0.36, 1),
          duration: 420,
        });
      }
    });

    const prev = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    if (panel) {
      const first = panel.querySelector<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      );
      first?.focus();
    }
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      prev?.focus();
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const zStyle =
    layer === "top"
      ? { zIndex: "var(--z-modal-top)" as unknown as number }
      : { zIndex: "var(--z-modal)" as unknown as number };

  return (
    <div
      ref={backdropRef}
      className="fixed inset-0 flex items-center justify-center p-4 overflow-y-auto"
      style={{
        background: "rgba(0,0,0,0.72)",
        backdropFilter: "blur(4px)",
        WebkitBackdropFilter: "blur(4px)",
        ...zStyle,
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby={title ? titleId.current : undefined}
      onClick={noBackdropClose ? undefined : onClose}
    >
      <div
        ref={panelRef}
        className={`w-full ${SIZE_CLASS[size]} my-8 flex flex-col gap-0`}
        style={{
          background: "#1a1917",
          border: "1px solid rgba(255,255,255,0.07)",
          borderRadius: 18,
          boxShadow: "0 24px 80px rgba(0,0,0,0.55), 0 0 0 1px rgba(255,255,255,0.04) inset",
          overflow: "hidden",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {title != null && (
          <>
            <div className="flex items-center justify-between gap-3 px-5 pt-4 pb-3">
              <h2
                id={titleId.current}
                className="font-syne font-bold text-[15px] leading-snug tracking-[-0.01em]"
                style={{ color: M.textPrimary }}
              >
                {title}
              </h2>
              <button
                type="button"
                onClick={onClose}
                className="shrink-0 w-7 h-7 flex items-center justify-center rounded-lg text-base leading-none transition-all duration-150"
                style={{
                  color: M.textMuted,
                  background: "transparent",
                  border: `1px solid ${M.borderSubtle}`,
                }}
                onMouseEnter={(e) => {
                  (e.currentTarget as HTMLButtonElement).style.color = M.acc;
                  (e.currentTarget as HTMLButtonElement).style.borderColor = M.acc + "66";
                }}
                onMouseLeave={(e) => {
                  (e.currentTarget as HTMLButtonElement).style.color = M.textMuted;
                  (e.currentTarget as HTMLButtonElement).style.borderColor = M.borderSubtle;
                }}
                aria-label="Fermer"
              >
                ✕
              </button>
            </div>
            <div className="sep-line mx-5" />
          </>
        )}
        <div className="p-5 flex flex-col gap-4">
          {children}
        </div>
      </div>
    </div>
  );
}

interface ConfirmDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "danger" | "primary";
  busy?: boolean;
}

export function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = "Confirmer",
  cancelLabel = "Annuler",
  variant = "danger",
  busy = false,
}: ConfirmDialogProps) {
  const confirmStyle: React.CSSProperties =
    variant === "danger"
      ? { background: "linear-gradient(135deg, #b91c1c, #991b1b)", color: "#fff", border: "1px solid #b91c1c66" }
      : { background: `linear-gradient(135deg, ${M.acc}, #f5c76e)`, color: M.onAcc, border: "none" };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} size="sm">
      {description && (
        <p className="text-[13px] leading-relaxed -mt-1" style={{ color: M.textSecondary }}>
          {description}
        </p>
      )}
      <div className="flex flex-wrap gap-2 justify-end pt-1">
        <button
          type="button"
          disabled={busy}
          onClick={onClose}
          className="btn-ripple rounded-xl px-4 py-2 text-[13px] font-semibold disabled:opacity-50 transition-all duration-150 hover:opacity-80"
          style={{ color: M.textMuted, background: M.elevated, border: `1px solid ${M.borderSubtle}` }}
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={onConfirm}
          className="btn-ripple rounded-xl px-4 py-2 text-[13px] font-semibold disabled:opacity-50 transition-all duration-150 hover:opacity-90"
          style={confirmStyle}
        >
          {busy ? (
            <span className="flex items-center gap-1.5">
              <span className="animate-spin-slow inline-block w-3 h-3 rounded-full border-2 border-current border-t-transparent" />
              Traitement…
            </span>
          ) : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
