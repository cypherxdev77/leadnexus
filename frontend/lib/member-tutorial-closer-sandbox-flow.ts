/**
 * Atelier closer — `/member/tutorial-lab-closer` (mock).
 * Aligné métier : pools « À closer » / « Attente closing » (fiches setter) → attribution → demande CRM → validation admin → suite cycle.
 */

export type CloserSandboxEnterState = {
  phase?: "pm" | "rdv" | "kol" | "attente";
  detailOpen?: boolean;
  novaClaimed?: boolean;
  crmModalOpen?: boolean;
  crmPending?: boolean;
};

export type CloserSandboxStep = {
  id: string;
  title: string;
  body: string;
  target: string | null;
  interactive?: boolean;
  enter?: CloserSandboxEnterState;
};

export const CLOSER_PIPELINE_SEGMENTS = [
  { id: "pool", label: "Pools partagés", hint: "À closer & attente" },
  { id: "claim", label: "Attribution", hint: "Détail & réservation" },
  { id: "crm", label: "Demande CRM", hint: "File admin" },
  { id: "suite", label: "Après closing", hint: "Délégation, RDV, KOL" },
] as const;

/** Alignement visuel du rail sur les étapes (indices 0-based). */
export function closerPipelineActiveIndex(stepIndex: number): number {
  if (stepIndex <= 6) return 0;
  if (stepIndex <= 11) return 1;
  if (stepIndex <= 15) return 2;
  return 3;
}

export const CLOSER_SANDBOX_STEPS: CloserSandboxStep[] = [
  {
    id: "welcome",
    title: "Bienvenue dans l’atelier closer",
    body: "Pas de base centrale ici : vous travaillez sur les fiches qualifiées par les setters (onglets « À closer », « Attente closing », puis suivi deal CRM, RDV, disqualifié). Simulation : attribution, demande d’envoi, attente validation admin.",
    target: "cl-frame",
  },
  {
    id: "pipeline-overview",
    title: "Vue d’ensemble",
    body: "Origine des leads → votre réservation sur le pool → demande CRM et badge d’attente → délégation / autres onglets pour le reste du cycle.",
    target: "cl-pipeline-rail",
  },
  {
    id: "setter-handoff",
    title: "D’où viennent les leads ?",
    body: "Les setters alimentent le pool depuis la base ; en prometteur ou après délégation, les fiches arrivent dans « À closer » ou « Attente closing » — listes globales pour toute l’équipe closing, pas une colonne perso setter.",
    target: "cl-sidebar-mock",
    enter: { phase: "pm", detailOpen: false, novaClaimed: false, crmModalOpen: false, crmPending: false },
  },
  {
    id: "sidebar",
    title: "Menu principal",
    body: "Leads pour le pipeline ; Agenda pour vos rendez-vous et rappels.",
    target: "cl-sidebar-mock",
  },
  {
    id: "tabs",
    title: "Onglets closer",
    body: "À closer, Attente closing, RDV posé, Disqualifié : chaque vue correspond à un stade du cycle.",
    target: "cl-nav-tabs",
  },
  {
    id: "tab-pm",
    title: "À closer (prometteur)",
    body: "Pool principal : lignes libres ou déjà attribuées ; même liste pour tous les closers (et pour les comptes setter+closer sur cet onglet).",
    target: "cl-tab-pm",
  },
  {
    id: "table-pm",
    title: "Liste du pool",
    body: "Chaque ligne indique l’entreprise et si la fiche est libre ou réservée.",
    target: "cl-table-pm",
  },
  {
    id: "open-pool",
    title: "Ouvrir une fiche du pool",
    body: "Cliquez sur « Nova Tech SA » (pool libre) pour consulter le détail avant de vous engager.",
    target: "cl-row-pool",
    interactive: true,
  },
  {
    id: "detail",
    title: "Détail & closing",
    body: "Notes du setter, urgence, coordonnées et scripts de vente — tout ce qu’il faut pour appeler sereinement.",
    target: "cl-detail-infos",
    enter: { detailOpen: true },
  },
  {
    id: "close-detail",
    title: "Fermer le détail",
    body: "Revenez à la liste pour utiliser « Prendre en charge » sur la ligne du pool.",
    target: "cl-btn-close-detail",
    interactive: true,
  },
  {
    id: "claim",
    title: "Prendre en charge",
    body: "« S’attribuer » / « Prendre en charge » réserve la fiche : les autres closers ne peuvent plus la prendre tant qu’elle est à vous (sauf libération ou délégation).",
    target: "cl-claim-btn",
    interactive: true,
    enter: { detailOpen: false },
  },
  {
    id: "assigned",
    title: "Fiche assignée",
    body: "La ligne indique que la fiche est à vous. C’est à ce stade qu’après closing vous demanderez l’envoi CRM.",
    target: "cl-row-assigned",
    enter: { novaClaimed: true },
  },
  {
    id: "crm-intro",
    title: "Demande d’envoi CrmNexus",
    body: "Quand le closing est prêt à être poussé côté CRM, vous lancez la demande depuis la fiche attribuée. L’admin valide, refuse ou demande une révision ; le badge reflète l’état (en attente, transmis, etc.).",
    target: "cl-crm-zone",
  },
  {
    id: "crm-request",
    title: "Lancer la demande",
    body: "Cliquez sur « Demander l’envoi CRM » : un formulaire récapitule l’opération (en production, champs alignés sur CrmNexus).",
    target: "cl-btn-crm-request",
    interactive: true,
  },
  {
    id: "crm-modal",
    title: "Confirmer la demande",
    body: "Validez l’envoi : la demande part vers l’administrateur. Vous recevrez un statut « En attente », puis « Transmis » ou une demande de révision.",
    target: "cl-crm-confirm",
    interactive: true,
    enter: { crmModalOpen: true },
  },
  {
    id: "crm-pending",
    title: "En attente validation admin",
    body: "Le badge orange résume l’état : comme sur l’espace réel, vous suivrez la validation depuis la liste ou la fiche jusqu’à l’intégration CRM.",
    target: "cl-crm-badge",
    enter: { crmModalOpen: false, crmPending: true },
  },
  {
    id: "delegation",
    title: "Déléguer si débordé",
    body: "« Déléguer » renvoie la fiche en attente closing pour qu’un autre closer la reprenne avec le contexte.",
    target: "cl-btn-delegate",
    enter: { phase: "pm", novaClaimed: true, crmPending: true },
  },
  {
    id: "tab-attente",
    title: "Onglet Attente closing",
    body: "Fiches en attente de reprise (délégation setter, débordement closer, etc.) — même logique d’attribution que sur le prometteur.",
    target: "cl-tab-attente",
    enter: { phase: "attente" },
  },
  {
    id: "tab-rdv",
    title: "Onglet RDV posé",
    body: "Vue dédiée aux rendez-vous déjà posés dans le pipeline.",
    target: "cl-tab-rdv",
    enter: { phase: "rdv" },
  },
  {
    id: "rdv-list",
    title: "Suivi des RDV",
    body: "En production, croisez avec l’Agenda pour ne rien manquer.",
    target: "cl-rdv-zone",
  },
  {
    id: "tab-kol",
    title: "Disqualifié (KOL)",
    body: "Historique des sorties disqualifiées pour traçabilité.",
    target: "cl-tab-kol",
    enter: { phase: "kol" },
  },
  {
    id: "agenda",
    title: "Agenda",
    body: "L’entrée Agenda complète cette vue Leads pour vos rendez-vous.",
    target: "cl-agenda-link",
  },
];

export function closerStepIndex(id: string): number {
  return CLOSER_SANDBOX_STEPS.findIndex((s) => s.id === id);
}
