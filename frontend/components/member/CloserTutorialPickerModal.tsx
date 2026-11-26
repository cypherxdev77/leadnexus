"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { T } from "@/lib/theme";
import {
  CLOSER_TUTORIALS,
  CLOSER_TUTORIAL_IDS,
  CLOSER_TUTORIAL_LAB_PATH,
  type CloserTutorialId,
} from "@/lib/member-tutorial-closer";

type Props = {
  open: boolean;
  onClose: () => void;
};

export default function CloserTutorialPickerModal({ open, onClose }: Props) {
  const router = useRouter();

  if (!open) return null;

  const handlePick = (id: CloserTutorialId) => {
    router.push(CLOSER_TUTORIALS[id].startUrl);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center p-4 overflow-y-auto"
      style={{ background: "rgba(0,0,0,0.65)" }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="closer-tutorial-picker-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-xl border p-5 flex flex-col gap-4 shadow-xl my-auto"
        style={{ background: T.bg2, borderColor: T.b1 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-between items-start gap-2">
          <h2 id="closer-tutorial-picker-title" className="font-syne font-bold text-base m-0 pr-2" style={{ color: T.t1 }}>
            Choisir un didacticiel (closer)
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
          Thèmes courts sur Leads (bandeau + panneau) : navigation, pools, CRM, statuts base. L’atelier A→Z est une simulation
          complète.
        </p>
        <Link
          href={CLOSER_TUTORIAL_LAB_PATH}
          onClick={onClose}
          className="block w-full text-center rounded-xl border-2 px-4 py-4 transition-opacity hover:opacity-95"
          style={{ borderColor: T.acc, background: T.acc + "18" }}
        >
          <span className="block text-[13px] font-bold" style={{ color: T.acc }}>
            Parcours complet A → Z (recommandé)
          </span>
          <span className="block text-[11px] mt-1.5 leading-snug" style={{ color: T.t3 }}>
            Pool À closer, attribution, demande CRM, attente admin, RDV / KOL / Agenda — mock sans données réelles.
          </span>
        </Link>
        <p className="text-[10px] m-0 uppercase tracking-wider" style={{ color: T.t3 }}>
          Thèmes sur l’espace réel
        </p>
        <ul className="flex flex-col gap-2 m-0 p-0 list-none">
          {CLOSER_TUTORIAL_IDS.map((id) => {
            const t = CLOSER_TUTORIALS[id];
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
