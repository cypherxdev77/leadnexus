import { Icons } from "@/components/ui/icons";
import { isCloserRole, isSetterRole } from "@/lib/user-role";
import type { MemberLeadFiltre } from "@/lib/member-leads-local";
import type { PipelineStatusCode } from "@/lib/member-pipeline-config";

export const IconRobot = (
  <svg width={15} height={15} fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
    <rect x={3} y={11} width={18} height={11} rx={2} />
    <path d="M12 2v4M8 11V8a4 4 0 018 0v3" />
    <circle cx={9} cy={16} r={0.8} fill="currentColor" />
    <circle cx={15} cy={16} r={0.8} fill="currentColor" />
    <path d="M9 20h6" />
  </svg>
);

/** Membres — ordre type TemplateMemberView/leadnexus (App.tsx). */
export const NAV_MEMBER = [
  { href: "/", label: "Dashboard", icon: Icons.dash },
  { href: "/member/leads", label: "Leads", icon: Icons.leads },
  { href: "/member/agenda", label: "Agenda & RDV", icon: Icons.calendar },
  { href: "/tasks", label: "Tâches", icon: Icons.kanban },
] as const;

/** Ordre d’affichage — catégories classement + statuts base (RDV / disqualifié). */
export const CLASS_FILTRE_ORDER: MemberLeadFiltre[] = [
  "non_contacte",
  "recontacter",
  "prometteur",
  "leads_perdu",
];

export const FILTRE_DOT: Record<MemberLeadFiltre, string> = {
  non_contacte: "#5f5e5a",
  prometteur: "#1D9E75",
  recontacter: "#C9A227",
  leads_perdu: "#7a7368",
  attente_closing: "#a855f7",
  deal_crm_complete: "#22c55e",
};

export type ClassementNavRow =
  | { kind: "filtre"; filtre: MemberLeadFiltre }
  | { kind: "status"; code: PipelineStatusCode };

export const ALL_CLASSEMENT_NAV_ROWS: ClassementNavRow[] = [
  ...CLASS_FILTRE_ORDER.map((filtre) => ({ kind: "filtre" as const, filtre })),
  { kind: "filtre", filtre: "deal_crm_complete" },
  { kind: "status", code: "rdv" },
  { kind: "status", code: "kol" },
];

export function classementNavRowsForRole(role: string | undefined): ClassementNavRow[] {
  if (isCloserRole(role) && !isSetterRole(role)) {
    return [
      { kind: "filtre", filtre: "prometteur" },
      { kind: "filtre", filtre: "attente_closing" },
      { kind: "filtre", filtre: "deal_crm_complete" },
      { kind: "status", code: "rdv" },
      { kind: "status", code: "kol" },
    ];
  }
  if (isCloserRole(role) && isSetterRole(role)) {
    const rows: ClassementNavRow[] = [];
    for (const f of CLASS_FILTRE_ORDER) {
      rows.push({ kind: "filtre", filtre: f });
      if (f === "prometteur") {
        rows.push({ kind: "filtre", filtre: "attente_closing" });
        rows.push({ kind: "filtre", filtre: "deal_crm_complete" });
      }
    }
    rows.push({ kind: "status", code: "rdv" }, { kind: "status", code: "kol" });
    return rows;
  }
  return ALL_CLASSEMENT_NAV_ROWS;
}

export const NAV_ADMIN = [
  { href: "/", label: "Dashboard", icon: Icons.dash },
  { href: "/members/workspace", label: "Équipe", icon: Icons.users },
  { href: "/scripts", label: "Scripts vente", icon: Icons.camp },
  { href: "/tasks", label: "Tâches", icon: Icons.kanban },
  { href: "/pipeline", label: "Acquisition", icon: Icons.acq },
  { href: "/leads", label: "Leads", icon: Icons.leads },
  { href: "/campaigns", label: "Campagnes", icon: Icons.camp },
  { href: "/tags", label: "Tags", icon: Icons.tags },
  { href: "/categories", label: "Catégories", icon: Icons.folder },
  { href: "/ai-agent", label: "Agent IA", icon: IconRobot },
] as const;

export const STATUS_FILTERS = [
  { id: "nc", label: "Non contacté", color: "#5f5e5a" },
  { id: "ct", label: "Contactée", color: "#378ADD" },
  { id: "pm", label: "À closer", color: "#1D9E75" },
  { id: "rdv", label: "RDV posé", color: "#EF9F27" },
  { id: "kol", label: "Disqualifié", color: "#E24B4A" },
] as const;
