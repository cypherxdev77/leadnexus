/**
 * useSilentRefresh — indique visuellement un refresh SWR en cours
 * sans bloquer l'UI.
 *
 * Usage :
 *   const { containerRef } = useSilentRefresh(isValidating);
 *   <div ref={containerRef} style={{ position: "relative" }}>...</div>
 */
"use client";

import { useEffect, useRef } from "react";

export function useSilentRefresh(isValidating: boolean) {
  const containerRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    if (isValidating) {
      if (barRef.current) return;
      const bar = document.createElement("div");
      bar.className = "refresh-bar";
      container.style.position = "relative";
      container.appendChild(bar);
      barRef.current = bar;
    } else {
      if (barRef.current) {
        const bar = barRef.current;
        bar.style.transition = "opacity 0.3s ease";
        bar.style.opacity = "0";
        setTimeout(() => { bar.remove(); }, 320);
        barRef.current = null;
      }
    }
  }, [isValidating]);

  return { containerRef };
}
