"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

export type ToastVariant = "success" | "error" | "info" | "warning";

export interface ToastMessage {
  id: string;
  message: string;
  variant: ToastVariant;
}

const DURATION_MS = 4000;

const VARIANT_STYLES: Record<ToastVariant, { bg: string; border: string; color: string; icon: string }> = {
  success: { bg: "#0a1f14", border: "#1D9E7555", color: "#4ade80", icon: "✓" },
  error: { bg: "#1a0505", border: "#b91c1c66", color: "#f87171", icon: "✕" },
  info: { bg: "#060e1e", border: "#3b82f655", color: "#60a5fa", icon: "ℹ" },
  warning: { bg: "#1a1000", border: "#f59e0b55", color: "#fbbf24", icon: "!" },
};

/* ─── Context ─────────────────────────────────────────────────────────── */

interface ToastContextValue {
  toast: (message: string, variant?: ToastVariant) => void;
}

const ToastContext = createContext<ToastContextValue>({
  toast: () => {},
});

export function useToast() {
  return useContext(ToastContext);
}

/* ─── Provider ────────────────────────────────────────────────────────── */

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const timers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
    const timer = timers.current.get(id);
    if (timer != null) { clearTimeout(timer); timers.current.delete(id); }
  }, []);

  const toast = useCallback((message: string, variant: ToastVariant = "info") => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    setToasts((prev) => [...prev.slice(-4), { id, message, variant }]);
    const timer = setTimeout(() => dismiss(id), DURATION_MS);
    timers.current.set(id, timer);
  }, [dismiss]);

  useEffect(() => {
    const map = timers.current;
    return () => {
      map.forEach(clearTimeout);
      map.clear();
    };
  }, []);

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      {/* Portal-like : positionné fixed en bas à droite */}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="fixed flex flex-col gap-2 items-end"
        style={{ bottom: 24, right: 24, zIndex: "var(--z-tutorial)" as unknown as number, pointerEvents: "none" }}
      >
        {toasts.map((t) => (
          <ToastItem key={t.id} toast={t} onDismiss={() => dismiss(t.id)} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

/* ─── Toast item ──────────────────────────────────────────────────────── */

function ToastItem({ toast, onDismiss }: { toast: ToastMessage; onDismiss: () => void }) {
  const [leaving, setLeaving] = useState(false);
  const s = VARIANT_STYLES[toast.variant];

  const handleDismiss = () => {
    setLeaving(true);
    setTimeout(onDismiss, 180);
  };

  return (
    <div
      role="status"
      className={`flex items-start gap-2.5 px-4 py-3 rounded-[10px] border shadow-lg text-[13px] max-w-[340px] ${leaving ? "animate-toast-out" : "animate-toast-in"}`}
      style={{
        background: s.bg,
        borderColor: s.border,
        color: s.color,
        pointerEvents: "all",
        cursor: "pointer",
      }}
      onClick={handleDismiss}
      title="Cliquer pour fermer"
    >
      <span className="text-[14px] font-bold shrink-0 mt-0.5">{s.icon}</span>
      <span className="leading-snug break-words">{toast.message}</span>
    </div>
  );
}
