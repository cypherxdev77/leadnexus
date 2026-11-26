/**
 * animate.ts — helpers anime.js v4 pour LeadNexus premium UI
 *
 * Tous les helpers sont "safe" : ils vérifient que les éléments existent
 * avant d'appeler animate. Utilisable partout sans SSR crash (client only).
 */
import { animate, stagger, cubicBezier } from "animejs";

const easeSprint = cubicBezier(0.22, 1, 0.36, 1);

/** Entrée d'une liste d'éléments en cascade (stagger) */
export function staggerIn(
  targets: string | Element | Element[] | NodeList,
  opts?: { delay?: number; duration?: number; fromY?: number; fromScale?: number }
) {
  const { delay = 60, duration = 520, fromY = 16, fromScale = 0.97 } = opts ?? {};
  return animate(targets, {
    opacity: [0, 1],
    translateY: [fromY, 0],
    scale: [fromScale, 1],
    easing: easeSprint,
    duration,
    delay: stagger(delay),
  });
}

/** Entrée d'un seul élément (card, modal panel…) */
export function popIn(
  targets: string | Element | Element[],
  opts?: { duration?: number; fromY?: number }
) {
  const { duration = 440, fromY = 12 } = opts ?? {};
  return animate(targets, {
    opacity: [0, 1],
    translateY: [fromY, 0],
    scale: [0.96, 1],
    easing: easeSprint,
    duration,
  });
}

/** Compteur animé (stat card) */
export function countUp(
  el: HTMLElement | null,
  to: number,
  opts?: { duration?: number; prefix?: string; suffix?: string; decimals?: number }
) {
  if (!el) return;
  const { duration = 900, prefix = "", suffix = "", decimals = 0 } = opts ?? {};
  const obj = { val: 0 };
  animate(obj, {
    val: to,
    easing: "outExpo",
    duration,
    onUpdate() {
      el.textContent = prefix + obj.val.toFixed(decimals) + suffix;
    },
  });
}

/** Slide-in depuis la droite (panel détail) */
export function slideInRight(targets: string | Element | Element[]) {
  return animate(targets, {
    opacity: [0, 1],
    translateX: [32, 0],
    easing: easeSprint,
    duration: 380,
  });
}

/** Slide-out vers la droite */
export function slideOutRight(targets: string | Element | Element[]) {
  return animate(targets, {
    opacity: [1, 0],
    translateX: [0, 32],
    easing: "inCubic",
    duration: 240,
  });
}

/** Fade simple */
export function fadeIn(targets: string | Element | Element[], duration = 280) {
  return animate(targets, { opacity: [0, 1], easing: "outCubic", duration });
}

/** Shimmer skeleton → efface en fondu quand loaded */
export function removeSkeleton(el: HTMLElement | null) {
  if (!el) return;
  animate(el, {
    opacity: [1, 0],
    duration: 200,
    easing: "outCubic",
    onComplete() { el.remove(); },
  });
}

/** Pulse once (highlight row updated silently) */
export function highlightRow(el: HTMLElement | null, color = "rgba(239,159,39,0.12)") {
  if (!el) return;
  animate(el, {
    backgroundColor: [color, "transparent"],
    easing: "outExpo",
    duration: 1200,
  });
}

/** Indicateur de refresh silencieux (barre en haut) — ajoute/retire dynamiquement */
export function silentRefreshBar(container: HTMLElement | null) {
  if (!container) return () => {};
  const bar = document.createElement("div");
  bar.style.cssText = `
    position:absolute; top:0; left:0; right:0; height:2px;
    background: linear-gradient(90deg, transparent, #EF9F27, #EF9F27cc, transparent);
    background-size: 200% 100%;
    border-radius: 0 0 2px 2px;
    pointer-events: none;
    z-index: 9;
  `;
  container.style.position = "relative";
  container.appendChild(bar);
  const anim = animate(bar, {
    backgroundPosition: ["0% 0%", "200% 0%"],
    easing: "linear",
    duration: 900,
    loop: true,
  });
  return () => {
    anim.pause();
    animate(bar, { opacity: [1, 0], duration: 300, onComplete() { bar.remove(); } });
  };
}
