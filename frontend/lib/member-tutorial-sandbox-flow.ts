/**
 * Parcours didacticiel — atelier setter `/member/tutorial-lab`.
 * Aligné métier : les leads sont dans la base centrale (pool) → premier geste = classer en Non contacté pour les suivre → fiche, scripts, remise en base → handoff closer & CRM.
 */

export const TUTORIAL_TARGET_IDS = [
  "frame",
  "pipeline-rail",
  "research-zone",
  "btn-import-demo",
  "sidebar-mock",
  "nav-tabs",
  "tab-base",
  "table-zone",
  "row-base",
  "detail-modal",
  "detail-infos",
  "btn-close-detail",
  "btn-classer",
  "modal-classify",
  "pick-non-contacte",
  "tab-nc",
  "row-classement",
  "action-row",
  "btn-scripts",
  "btn-remise-base",
] as const;

export type TutorialTargetId = (typeof TUTORIAL_TARGET_IDS)[number];

export type SandboxEnterState = {
  mockTab?: "base" | "nc";
  detailOpen?: boolean;
  classifyOpen?: boolean;
  luminaClassed?: boolean;
  /** Prospect démo visible dans la liste après le premier classement « Non contacté » simulé */
  luminaImported?: boolean;
};

export type SandboxStep = {
  id: string;
  title: string;
  body: string;
  target: TutorialTargetId | null;
  /** true = l’utilisateur doit cliquer dans l’UI (pas de bouton Suivant) */
  interactive?: boolean;
  enter?: SandboxEnterState;
};

export const SETTER_PIPELINE_SEGMENTS = [
  { id: "a", label: "Base → Non contacté", hint: "Pool partagé → colonne perso" },
  { id: "b", label: "Liste & fiche", hint: "Disponible, Classer, détail" },
  { id: "c", label: "Fiche & scripts", hint: "Relances & hooks" },
  { id: "d", label: "Handoff closer", hint: "Pool À closer & CRM" },
] as const;

/** Segments du rail : index actif selon l’étape courante */
export function setterPipelineActiveIndex(stepIndex: number): number {
  if (stepIndex <= 4) return 0;
  if (stepIndex <= 18) return 1;
  if (stepIndex <= 20) return 2;
  return 3;
}

export const SANDBOX_STEPS: SandboxStep[] = [
  {
    id: "welcome",
    title: "Bienvenue dans l’atelier setter",
    body: "Les prospects sont déjà listés dans la base centrale (pool partagé). Pour vous en occuper, vous les classez dans une colonne personnelle — en commençant souvent par « Non contacté » — puis fiche, scripts, relances, et éventuellement handoff vers le closer. Rien n’est enregistré en production.",
    target: "frame",
  },
  {
    id: "pipeline-overview",
    title: "Vue d’ensemble du pipeline",
    body: "Quatre temps : sortir un lead du pool vers votre classement (ex. Non contacté), travailler la liste et la fiche, scripts et suivi, puis le rappel du côté closer (pools globaux, envoi CRM validé par l’admin).",
    target: "pipeline-rail",
  },
  {
    id: "research-intro",
    title: "Un lead dans la base centrale",
    body: "Tous les setters voient les mêmes lignes tant qu’aucun membre n’a classé le lead pour lui. Ici, un exemple (Lumina Retail) est déjà présent dans le pool : c’est le point de départ pour le prendre en charge.",
    target: "research-zone",
    enter: { mockTab: "base", detailOpen: false, classifyOpen: false, luminaClassed: false, luminaImported: false },
  },
  {
    id: "research-workbench",
    title: "Le prendre en charge",
    body: "Pour commencer à travailler ce prospect, vous le rangez dans votre colonne « Non contacté » : la fiche quitte le pool « libre » pour votre suivi personnel (comme après un « Classer » en production).",
    target: "research-zone",
  },
  {
    id: "import-demo",
    title: "Classer en Non contacté",
    body: "« Classer en Non contacté » simule ce premier rangement : vous vous appropriez le lead pour le relancer. Ce n’est pas un import « hors base » : tout part déjà de la base centrale.",
    target: "btn-import-demo",
    interactive: true,
  },
  {
    id: "workspace-intro",
    title: "L’espace Leads (setter)",
    body: "La suite du tutoriel affiche la même entreprise dans la vue liste (base centrale) pour vous faire pratiquer ouvrir la fiche, puis « Classer » et la fenêtre de choix de colonne — comme un ajustement ou une reprise après coup.",
    target: "frame",
    enter: { luminaImported: true, mockTab: "base", detailOpen: false, classifyOpen: false, luminaClassed: false },
  },
  {
    id: "sidebar",
    title: "Menu latéral",
    body: "L’entrée Leads concentre prospection et classement. Les paramètres restent accessibles à côté, comme dans l’application.",
    target: "sidebar-mock",
  },
  {
    id: "tabs",
    title: "Base centrale et classement",
    body: "La base = liste partagée (statut type « Disponible » tant que la fiche n’est pas dans votre classement). Les onglets suivants = uniquement vos fiches rangées (Non contacté, prometteur, etc.).",
    target: "nav-tabs",
  },
  {
    id: "base-tab",
    title: "Travailler depuis la base",
    body: "Toujours partir d’ici pour prendre un lead libre, puis Classer vers la bonne colonne — ou ouvrir le détail pour préparer l’appel.",
    target: "tab-base",
  },
  {
    id: "table",
    title: "Liste des prospects",
    body: "Colonnes alignées sur la prod : entreprise, secteur, contact. Le statut pipeline en base n’est pas votre colonne « Non contacté » — c’est l’état global tant que le lead est dans le pool.",
    target: "table-zone",
  },
  {
    id: "open-row",
    title: "Ouvrir une fiche",
    body: "Cliquez sur la ligne « Lumina Retail » ou sur « Classer » pour afficher le détail : emails, téléphones, site, notes et scripts.",
    target: "row-base",
    interactive: true,
  },
  {
    id: "detail",
    title: "Informations du lead",
    body: "Retrouvez ici les coordonnées complètes et les notes. C’est la même fiche qu’en production avant de classer ou de passer un appel.",
    target: "detail-infos",
    enter: { detailOpen: true },
  },
  {
    id: "close-detail",
    title: "Fermer le détail",
    body: "Refermez la fenêtre pour revenir à la liste, puis utilisez « Classer » pour envoyer le lead dans votre classement.",
    target: "btn-close-detail",
    interactive: true,
  },
  {
    id: "classer",
    title: "Classer un prospect",
    body: "« Classer » retire la ligne de la base pour vous et crée la fiche dans la colonne choisie (ex. Non contacté). Vous pourrez plus tard la passer en « À closer » pour alimenter le pool des closers.",
    target: "btn-classer",
    interactive: true,
    enter: { detailOpen: false },
  },
  {
    id: "modal-cat",
    title: "Choisir une catégorie",
    body: "Sélectionnez le stade adapté. En réel, la fiche apparaît sous l’onglet correspondant et disparaît de la base centrale pour vous.",
    target: "modal-classify",
    enter: { classifyOpen: true },
  },
  {
    id: "pick-nc",
    title: "Valider le classement",
    body: "Confirmez avec « Enregistrer dans Non contacté ».",
    target: "pick-non-contacte",
    interactive: true,
  },
  {
    id: "tab-nc",
    title: "Vue classement",
    body: "L’onglet Non contacté montre votre fiche rangée. Pour envoyer un lead au closing, vous le déplacerez vers prometteur (« À closer ») — il rejoindra alors le pool global visible des closers.",
    target: "tab-nc",
    enter: { mockTab: "nc", classifyOpen: false, luminaClassed: true },
  },
  {
    id: "row-nc",
    title: "Fiche dans le classement",
    body: "La ligne résume l’essentiel pour relancer jusqu’à qualifier en prometteur ou remettre en base.",
    target: "row-classement",
  },
  {
    id: "actions",
    title: "Actions sur la fiche",
    body: "Voir, Modifier, Déplacer ou Remettre en base : ces actions reflètent le comportement réel du classement.",
    target: "action-row",
  },
  {
    id: "scripts",
    title: "Scripts de vente",
    body: "Rouvrez le contexte fiche : la section Scripts propose des accroches par secteur. Choisissez un hook pertinent avant chaque appel — l’admin peut suivre ce qui performe.",
    target: "btn-scripts",
    enter: { detailOpen: true, mockTab: "nc" },
  },
  {
    id: "remise-base",
    title: "Remettre en base",
    body: "Depuis la liste classement, si le prospect ne vous correspond plus, cette action le renvoie au pool commun. Un message de confirmation rappelle qu’un autre membre pourra se l’attribuer.",
    target: "btn-remise-base",
    enter: { detailOpen: false, mockTab: "nc" },
  },
  {
    id: "handoff-closer",
    title: "Handoff — pools closer & CRM",
    body: "Une fiche « À closer » ou « Attente closing » est dans le pool partagé : attribution, closing, demande d’envoi, validation admin — détaillé dans l’atelier closer. En rôle setter + closer, vous voyez les mêmes pools globaux pour ces onglets.",
    target: "pipeline-rail",
  },
];

export function setterStepIndex(id: string): number {
  const i = SANDBOX_STEPS.findIndex((s) => s.id === id);
  return i;
}
