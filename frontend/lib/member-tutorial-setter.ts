/**
 * Didacticiels interactifs — rôle setter (URL `?coach=…`).
 * Métier : base centrale (pool partagé) + classement personnel ; les closers travaillent sur le pool « À closer » / « Attente closing ».
 */

export const SETTER_TUTORIAL_LAB_PATH = "/member/tutorial-lab";

export const SETTER_TUTORIAL_IDS = ["nav", "base", "classement", "fiche"] as const;
export type SetterTutorialId = (typeof SETTER_TUTORIAL_IDS)[number];

export type SetterTutorialStep = {
  title: string;
  body: string;
  nextUrl?: string;
};

export type SetterTutorialDef = {
  label: string;
  description: string;
  startUrl: string;
  steps: SetterTutorialStep[];
};

export const SETTER_TUTORIALS: Record<SetterTutorialId, SetterTutorialDef> = {
  nav: {
    label: "Vue d’ensemble & navigation",
    description: "Où est la base centrale, où est votre classement, et qui fait quoi.",
    startUrl: "/member/leads?coach=nav",
    steps: [
      {
        title: "Votre rôle : setter",
        body: "Vous travaillez d’abord depuis la base centrale : c’est le réservoir commun de prospects. Vous choisissez qui appeler, puis vous rangez la fiche dans votre classement personnel (colonnes Non contacté, À closer, etc.). Les closers, eux, ne « prospectent » pas la base : ils prennent en charge les fiches déjà qualifiées dans le pool partagé « À closer » et « Attente closing ».",
      },
      {
        title: "Menu « Leads »",
        body: "L’entrée Leads dans la barre latérale ouvre toujours cet écran. Vous pouvez revenir au tableau de bord ou aux paramètres depuis le même menu.",
      },
      {
        title: "Base centrale",
        body: "L’onglet « Base centrale » liste les leads encore disponibles dans le pool (non classés par vous dans une colonne perso). C’est votre terrain quotidien pour alimenter le pipeline.",
        nextUrl: "/member/leads?filtre=non_contacte&coach=nav",
      },
      {
        title: "Onglets du classement",
        body: "Les onglets suivants (Non contacté, À closer, À recontacter, Leads perdu, Attente closing, etc.) ne montrent que vos fiches — une ligne = une entreprise que vous suivez dans votre colonne. Quand une fiche est « À closer » côté setter, elle peut aussi apparaître dans le pool global des closers selon les règles métier.",
      },
    ],
  },
  base: {
    label: "Base centrale : lire & classer",
    description: "Liste partagée, statut « Disponible », actions Voir et Classer.",
    startUrl: "/member/leads?coach=base",
    steps: [
      {
        title: "Un pool partagé",
        body: "Tous les setters voient les mêmes lignes tant qu’aucun collaborateur n’a pris la fiche dans son classement (sauf règles d’exclusivité sur le lead source). Objectif : qualifier et classer, pas laisser dormir les prospects.",
      },
      {
        title: "Colonne « Statut pipeline »",
        body: "Le badge « Disponible » (souvent affiché pour le statut technique initial) signifie que le lead est encore libre dans le pool — ce n’est pas la même chose que la colonne de classement « Non contacté ». La colonne classement, c’est une fois la fiche rangée chez vous.",
      },
      {
        title: "Voir",
        body: "« Voir » ouvre un aperçu rapide (modale) avec coordonnées et notes. Pour tout le détail et les scripts, ouvrez la fiche complète via le nom d’entreprise ou le lien vers la page détail.",
      },
      {
        title: "Classer",
        body: "« Classer » retire le lead de la base centrale pour vous et crée ou met à jour une fiche dans la colonne choisie (ex. Non contacté, Prometteur / À closer). Après classement, la ligne disparaît de la base pour vous et apparaît sous l’onglet correspondant.",
      },
    ],
  },
  classement: {
    label: "Classement personnel",
    description: "Colonnes, prometteur, délégation vers l’attente closing.",
    startUrl: "/member/leads?filtre=non_contacte&coach=classement",
    steps: [
      {
        title: "Vos colonnes",
        body: "Chaque onglet regroupe vos fiches à un stade du cycle : premier contact, relance, passage au closer (prometteur), perte, etc. Utilisez les compteurs dans la barre latérale pour voir d’un coup d’œil où vous en êtes.",
      },
      {
        title: "Passer un lead « À closer »",
        body: "Quand un prospect est qualifié, vous le placez en prometteur (« À closer »). La fiche devient visible pour l’équipe closing dans le pool partagé ; un closer peut se l’attribuer, travailler la clôture et demander l’envoi CRM.",
        nextUrl: "/member/leads?filtre=prometteur&coach=classement",
      },
      {
        title: "Déléguer en attente closing",
        body: "Si vous avez besoin de transférer le suivi à un autre closer avec du contexte, utilisez « Déléguer » / attente closing selon votre interface : la fiche rejoint le pool « Attente closing » pour reprise par un disponible.",
      },
    ],
  },
  fiche: {
    label: "Fiche détail & actions",
    description: "Modifier, déplacer, scripts, remise en base.",
    startUrl: "/member/leads?filtre=non_contacte&coach=fiche",
    steps: [
      {
        title: "Ouvrir la fiche complète",
        body: "Depuis la liste, le nom de l’entreprise mène à la fiche détail : coordonnées complètes, notes, champs de la catégorie, historique utile avant d’appeler.",
      },
      {
        title: "Modifier",
        body: "Mettez à jour entreprise, téléphone, secteur, notes et champs obligatoires de la catégorie après chaque échange réel.",
      },
      {
        title: "Déplacer",
        body: "« Déplacer » change la colonne du classement (ex. de Non contacté vers Prometteur) sans tout ressaisir lorsque le statut commercial évolue.",
      },
      {
        title: "Scripts de vente",
        body: "La section Scripts propose des accroches (hooks) par secteur. Choisissez-en une avant l’appel pour rester aligné avec les bonnes pratiques de l’équipe.",
      },
      {
        title: "Remettre en base",
        body: "Si le prospect ne correspond plus à votre portefeuille, « Remettre en base » renvoie le lead au pool central (statut adapté). Un autre membre pourra le reprendre.",
      },
    ],
  },
};

export function isSetterTutorialId(v: string | null): v is SetterTutorialId {
  return v != null && SETTER_TUTORIAL_IDS.includes(v as SetterTutorialId);
}
