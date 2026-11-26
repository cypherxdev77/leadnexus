/**
 * Didacticiels — rôle setter + closer (`?coachDual=…`).
 * Les deux casquettes : base centrale + classement perso d’un côté, pool global closer de l’autre.
 */

export const DUAL_TUTORIAL_IDS = ["roles", "setter", "closer", "crm"] as const;
export type DualTutorialId = (typeof DUAL_TUTORIAL_IDS)[number];

export type DualTutorialStep = {
  title: string;
  body: string;
  nextUrl?: string;
};

export type DualTutorialDef = {
  label: string;
  description: string;
  startUrl: string;
  steps: DualTutorialStep[];
};

export const DUAL_TUTORIALS: Record<DualTutorialId, DualTutorialDef> = {
  roles: {
    label: "Les deux casquettes",
    description: "Ce qui est « setter », ce qui est « closer », et comment l’app le combine.",
    startUrl: "/member/leads?coachDual=roles",
    steps: [
      {
        title: "Un seul compte, deux missions",
        body: "Vous prospectez et classez depuis la base centrale comme un setter. Pour les onglets « À closer », « Attente closing » et le suivi CRM, vous voyez le même pool global que les closers : les fiches qualifiées par tous les setters, pas seulement les vôtres.",
      },
      {
        title: "Base centrale",
        body: "Sans filtre d’onglet, vous êtes sur la base : leads libres dans le pool partagé, actions Voir et Classer. Vos colonnes personnelles (Non contacté, etc.) sont les onglets à côté.",
        nextUrl: "/member/leads?filtre=prometteur&coachDual=roles",
      },
      {
        title: "Pools closer",
        body: "Sur « À closer » et « Attente closing », vous agissez comme un closer : attribution, libération, demande CRM — tout en conservant vos colonnes setter pour vos propres prospections.",
      },
    ],
  },
  setter: {
    label: "Côté setter (base & classement)",
    description: "Alimenter le pipeline et classer avant le handoff.",
    startUrl: "/member/leads?coachDual=setter",
    steps: [
      {
        title: "Priorité : la base centrale",
        body: "Commencez par la base pour prendre des leads « Disponibles », puis classez-les dans vos colonnes. Tant qu’une fiche n’est pas au bon stade, gardez-la dans votre classement ou remettez-la en base si besoin.",
      },
      {
        title: "Qualifier pour le closer",
        body: "Quand un prospect est mûr, passez-le en prometteur (« À closer »). Il entre alors dans le pool partagé des closers — y compris vous-même côté onglet « À closer ».",
        nextUrl: "/member/leads?filtre=prometteur&coachDual=setter",
      },
      {
        title: "Délégation",
        body: "Utilisez la délégation vers l’attente closing si un autre closer doit reprendre avec du contexte.",
      },
    ],
  },
  closer: {
    label: "Côté closer (pools partagés)",
    description: "S’attribuer, traiter, libérer — comme un closer pur.",
    startUrl: "/member/leads?filtre=prometteur&coachDual=closer",
    steps: [
      {
        title: "Un pool global",
        body: "Les onglets « À closer » et « Attente closing » listent les fiches de toute l’équipe, pas uniquement celles que vous avez créées en tant que setter. Vous vous attribuez une fiche libre comme n’importe quel closer.",
      },
      {
        title: "Coordination avec votre propre classement",
        body: "Si vous aviez déjà classé ce lead vous-même en setter, la même entreprise peut apparaître dans votre colonne perso et dans le pool : gardez une seule source de vérité — la fiche détail et les notes.",
      },
      {
        title: "Libérer ou déléguer",
        body: "Si vous ne pouvez pas assurer, libérez ou déléguez pour ne pas bloquer le pipeline.",
        nextUrl: "/member/leads?filtre=attente_closing&coachDual=closer",
      },
    ],
  },
  crm: {
    label: "Envoi CRM & suivi",
    description: "Demande admin, onglet deal complété.",
    startUrl: "/member/leads?filtre=deal_crm_complete&coachDual=crm",
    steps: [
      {
        title: "Demande d’envoi",
        body: "Depuis une fiche qui vous est attribuée en pool closer, vous déclenchez la demande d’envoi CrmNexus. L’admin valide ou demande des corrections.",
      },
      {
        title: "Onglet Deal complété",
        body: "Les envois validés sont listés ici pour votre suivi, qu’ils viennent de vos propres classements setter ou d’attributions purement closer.",
      },
    ],
  },
};

export function isDualTutorialId(v: string | null): v is DualTutorialId {
  return v != null && DUAL_TUTORIAL_IDS.includes(v as DualTutorialId);
}
