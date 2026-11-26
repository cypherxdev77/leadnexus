/**
 * Tokens visuels — espace membre LeadNexus (dark, accent ambre).
 *
 * ## Règle d'or
 * Dans tous les composants member/* et hooks/*, utilisez TOUJOURS M.* (ce fichier).
 * Ne jamais mettre de couleur hex hardcodée dans les composants member (ex. "#EF9F27").
 * Pour les composants admin (app/admin/*, components/admin/*), utiliser T (lib/theme.ts).
 *
 * ## Z-index
 * Utiliser les variables CSS --z-sidebar, --z-modal, --z-modal-top, --z-tutorial
 * définies dans globals.css. Ne jamais écrire z-[100] en dur dans le JSX.
 *
 * ## Composants UI partagés
 * - Modal / ConfirmDialog → components/ui/Modal.tsx
 * - Button unifié        → components/ui/Button.tsx
 * - Skeleton / Loader    → components/ui/Skeleton.tsx
 * - Notifications        → components/ui/Toast.tsx (useToast)
 *
 * Pas de box-shadow décoratif ; transitions courtes.
 */
export const M = {
  base: "#111110",
  /** Fond zone principale (léger contraste vs sidebar) — lecture type « app CRM » */
  canvas: "#0f0f0e",
  surface: "#1a1917",
  elevated: "#232220",
  /** Bandeau récap / métriques (équivalent du « top summary » clair des maquettes CRM) */
  summaryBand: "#161513",
  /** Séparations type template (header / sidebar) */
  split: "#2a2926",
  borderSubtle: "#333330",
  borderDefault: "#3d3d3a",
  /** Ombre très douce pour cartes (dark UI, pas de halo agressif) */
  cardShadow: "0 10px 40px rgba(0,0,0,0.35)",
  /** Largeur sidebar membre (template) */
  sidebarWidth: 196,
  /** Sidebar élargie — navigation plus aérée (style CRM colonne gauche) */
  sidebarMemberWidth: 224,
  textPrimary: "#e8e6df",
  textSecondary: "#9c9a92",
  textMuted: "#5f5e5a",
  acc: "#EF9F27",
  accDim: "#854F0B",
  accBg: "#1e1800",
  onAcc: "#111110",
  /** Indicateur « en ligne » (topbar membre) — aligné sur le vert pool / prometteur */
  onlineDot: "#1D9E75",
  /** Classement personnel (cohérent pipeline / badges) */
  filtre: {
    non_contacte: "#5f5e5a",
    prometteur: "#1D9E75",
    recontacter: "#C9A227",
    leads_perdu: "#7a7368",
    attente_closing: "#a855f7",
    deal_crm_complete: "#22c55e",
  },
  transition: "opacity 0.15s ease, background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease",
  /** Rayons plus généreux (cartes / blocs type SaaS moderne) */
  radius: { sm: 6, md: 8, lg: 10, xl: 14, card: 14, block: 16 },
} as const;
