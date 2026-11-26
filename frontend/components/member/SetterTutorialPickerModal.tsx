"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { T } from "@/lib/theme";
import {
  SETTER_TUTORIALS,
  SETTER_TUTORIAL_IDS,
  SETTER_TUTORIAL_LAB_PATH,
  type SetterTutorialId,
} from "@/lib/member-tutorial-setter";

type Props = {
  open: boolean;
  onClose: () => void;
};

export default function SetterTutorialPickerModal({ open, onClose }: Props) {
  const router = useRouter();

  if (!open) return null;

  const handlePick = (id: SetterTutorialId) => {
    router.push(SETTER_TUTORIALS[id].startUrl);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center p-4 overflow-y-auto"
      style={{ background: "rgba(0,0,0,0.65)" }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="setter-tutorial-picker-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-xl border p-5 flex flex-col gap-4 shadow-xl my-auto"
        style={{ background: T.bg2, borderColor: T.b1 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-between items-start gap-2">
          <h2 id="setter-tutorial-picker-title" className="font-syne font-bold text-base m-0 pr-2" style={{ color: T.t1 }}>
            Choisir un didacticiel
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-md p-1 text-lg leading-none opacity-70 hover:opacity-100"
            style={{ color: T.t3 }}
            aria-label="Fermer"
          >
            ×
          </button>
        </div>
        <p className="text-[12px] m-0 leading-relaxed" style={{ color: T.t3 }}>
          Thèmes : navigation, base centrale (Disponible, Classer), colonnes perso, fiche détail — sur l’espace{" "}
          <strong style={{ color: T.t2 }}>Leads</strong> réel (bandeau + panneau).
        </p>
        <Link
          href={SETTER_TUTORIAL_LAB_PATH}
          onClick={onClose}
          className="block w-full text-center rounded-xl border-2 px-4 py-4 transition-opacity hover:opacity-95"
          style={{ borderColor: T.acc, background: T.acc + "18" }}
        >
          <span className="block text-[13px] font-bold" style={{ color: T.acc }}>
            Parcours complet A → Z (recommandé)
          </span>
          <span className="block text-[11px] mt-1.5 leading-snug" style={{ color: T.t3 }}>
            Page dédiée avec interface mock, surbrillance immersive et détail de fiche fictive — sans données réelles.
          </span>
        </Link>
        <p className="text-[10px] m-0 uppercase tracking-wider" style={{ color: T.t3 }}>
          Thèmes courts sur l’espace réel
        </p>
        <ul className="flex flex-col gap-2 m-0 p-0 list-none">
          {SETTER_TUTORIAL_IDS.map((id) => {
            const t = SETTER_TUTORIALS[id];
            return (
              <li key={id}>
                <button
                  type="button"
                  onClick={() => handlePick(id)}
                  className="w-full text-left rounded-lg border px-3 py-3 transition-opacity hover:opacity-95"
                  style={{ borderColor: T.b2, background: T.bg3 }}
                >
                  <span className="block text-[13px] font-semibold" style={{ color: T.acc }}>
                    {t.label}
                  </span>
                  <span className="block text-[11px] mt-1 leading-snug" style={{ color: T.t3 }}>
                    {t.description}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <button
          type="button"
          onClick={onClose}
          className="self-end rounded-lg px-4 py-2 text-sm font-semibold border"
          style={{ borderColor: T.b2, color: T.t3 }}
        >
          Annuler
        </button>
      </div>
    </div>
  );
}
