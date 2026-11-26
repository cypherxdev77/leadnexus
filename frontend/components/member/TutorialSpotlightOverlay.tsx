"use client";

import { useEffect } from "react";

type Props = {
  /**
   * `frame` / `cl-frame` = assombrissement plein écran du frame, sans cible précise.
   * Tout autre identifiant : on cherche `[data-tutorial-target="${targetId}"]` et on lui ajoute
   * la classe `tutorial-active-target` (anneau orange + z-index élevé).
   * Le composant DOIT être rendu DANS le frame (position absolute inset-0).
   */
  targetId: string | null;
  scrollRootRef: React.RefObject<HTMLElement | null>;
  rootRef?: React.RefObject<HTMLElement | null>;
};

/**
 * Superpose une couche sombre absolue (dans le frame) et met en valeur l'élément cible
 * en lui ajoutant `tutorial-active-target` (z-92, anneau lumineux — défini dans globals.css).
 * Pas de getBoundingClientRect, pas de `position: fixed` : aucune dépendance aux transforms de layout.
 */
export default function TutorialSpotlightOverlay({ targetId, scrollRootRef, rootRef }: Props) {
  useEffect(() => {
    if (!targetId || targetId === "frame" || targetId === "cl-frame") return;

    const sel = `[data-tutorial-target="${targetId}"]`;
    const root = rootRef?.current ?? document;
    const el = root.querySelector(sel) as HTMLElement | null;

    if (!el) return;

    /* Amener l'élément dans la zone visible du scrollRoot */
    if (scrollRootRef.current) {
      el.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
    }

    el.classList.add("tutorial-active-target");

    return () => {
      el.classList.remove("tutorial-active-target");
    };
  }, [targetId, scrollRootRef, rootRef]);

  /**
   * Overlay sombre absolu : assombrit visuellement le frame.
   * pointer-events-none = ne bloque pas les clics ; c'est la mise en valeur orange
   * (tutorial-active-target, z-92) et le texte du panneau qui guident l'utilisateur.
   */
  return (
    <div
      className="absolute inset-0 z-[90] pointer-events-none"
      style={{ background: "rgba(6,6,5,0.82)" }}
      aria-hidden
    />
  );
}
