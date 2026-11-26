/**
 * Didacticiels — rôle closer (`?coachCloser=…` sur `/member/leads`).
 * Métier : pool global « À closer » + « Attente closing », attribution, CRM ; pas d’accès prospecter toute la base comme un setter.
 */

export const CLOSER_TUTORIAL_LAB_PATH = "/member/tutorial-lab-closer";

export const CLOSER_TUTORIAL_IDS = ["nav", "pool", "crm", "statuts"] as const;
export type CloserTutorialId = (typeof CLOSER_TUTORIAL_IDS)[number];

export type CloserTutorialStep = {
  title: string;
  body: string;
  nextUrl?: string;
};

export type CloserTutorialDef = {
  label: string;
  description: string;
  startUrl: string;
  steps: CloserTutorialStep[];
};

export const CLOSER_TUTORIALS: Record<CloserTutorialId, CloserTutorialDef> = {
  nav: {
    label: "Navigation closer",
    description: "Onglets pool, attente, RDV, KOL, deal CRM — sans base centrale setter.",
    startUrl: "/member/leads?coachCloser=nav",
    steps: [
      {
        title: "Votre périmètre",
        body: "En tant que closer, vous ne parcourez pas la base centrale des setters. Vous travaillez sur les fiches qu’ils ont qualifiées : d’abord le pool partagé « À closer » (prometteur) et « Attente closing », puis le suivi des statuts pipeline (RDV, disqualifié) et des deals envoyés au CRM.",
      },
      {
        title: "Onglet « À closer »",
        body: "C’est le pool principal : fiches prêtes pour le closing, visibles par toute l’équipe closing. Une ligne peut être « pool libre » ou déjà attribuée à un closer.",
        nextUrl: "/member/leads?filtre=prometteur&coachCloser=nav",
      },
      {
        title: "Attente closing",
        body: "Les fiches déléguées ou renvoyées ici attendent un closer disponible. Même logique d’attribution que sur le pool prometteur.",
        nextUrl: "/member/leads?filtre=attente_closing&coachCloser=nav",
      },
      {
        title: "Deal complété (CRM)",
        body: "Après envoi validé vers CrmNexus, les fiches suivies comme « deal complété » apparaissent dans cet onglet pour votre historique.",
        nextUrl: "/member/leads?filtre=deal_crm_complete&coachCloser=nav",
      },
      {
        title: "RDV posé & Disqualifié (KOL)",
        body: "Ces vues filtrent les leads de la base dont le statut pipeline est déjà RDV ou disqualifié — utile pour le suivi rapide.",
        nextUrl: "/member/leads?status=rdv&coachCloser=nav",
      },
      {
        title: "Agenda",
        body: "L’entrée Agenda complète les listes Leads pour vos rendez-vous et rappels.",
      },
    ],
  },
  pool: {
    label: "Pool & attribution",
    description: "S’attribuer, libérer, lire la fiche, scripts.",
    startUrl: "/member/leads?filtre=prometteur&coachCloser=pool",
    steps: [
      {
        title: "Pool libre vs attribué",
        body: "Tant qu’aucun closer n’est assigné, la fiche est « pool libre » : vous pouvez vous l’attribuer. Une fois à vous, les autres closers ne peuvent plus la prendre (sauf délégation ou libération).",
      },
      {
        title: "S’attribuer / Libérer",
        body: "« S’attribuer » réserve la fiche pour vous. « Libérer » la remet dans le pool si vous ne pouvez plus la traiter.",
      },
      {
        title: "Détail fiche",
        body: "Ouvrez la fiche pour lire les notes du setter, l’urgence, les scripts de vente et les champs closing avant de vous engager.",
      },
      {
        title: "Scripts de vente",
        body: "Choisissez un hook adapté au secteur avant l’appel de closing — comme en production.",
      },
      {
        title: "Déléguer",
        body: "Si vous êtes débordé, « Déléguer vers l’attente closing » (selon l’interface) envoie la fiche avec du contexte pour un autre closer.",
      },
    ],
  },
  crm: {
    label: "Demande d’envoi CRM",
    description: "File d’attente admin, statuts, deal complété.",
    startUrl: "/member/leads?filtre=prometteur&coachCloser=crm",
    steps: [
      {
        title: "Quand demander l’envoi ?",
        body: "Une fois le closing prêt à être poussé dans CrmNexus (données cohérentes, accord client), vous lancez la demande d’envoi depuis la fiche « À closer » ou « Attente closing » qui vous est attribuée.",
      },
      {
        title: "Validation administrateur",
        body: "Un administrateur valide, refuse ou demande des corrections. Tant que ce n’est pas validé, le statut reste en attente.",
      },
      {
        title: "Après envoi",
        body: "Les fiches transmises apparaissent sous « Deal complété (CRM) » pour le suivi. En cas de révision, vous corrigez et redemandez.",
        nextUrl: "/member/leads?filtre=deal_crm_complete&coachCloser=crm",
      },
    ],
  },
  statuts: {
    label: "Statuts pipeline (liste base)",
    description: "RDV posé et Disqualifié — leads vus côté base.",
    startUrl: "/member/leads?status=rdv&coachCloser=statuts",
    steps: [
      {
        title: "RDV posé",
        body: "Filtre les leads dont le statut pipeline global est déjà « RDV posé » — pour préparer les rendez-vous et le closing.",
      },
      {
        title: "Disqualifié (KOL)",
        body: "Les sorties du cycle restent consultables pour l’historique et l’apprentissage.",
        nextUrl: "/member/leads?status=kol&coachCloser=statuts",
      },
    ],
  },
};

export function isCloserTutorialId(v: string | null): v is CloserTutorialId {
  return v != null && CLOSER_TUTORIAL_IDS.includes(v as CloserTutorialId);
}
