"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import useSWR from "swr";
import { pipelineApi } from "@/lib/api";
import { isCloserRole, isSetterRole, isWorkspaceMemberRole, readStoredAuthUser } from "@/lib/user-role";
import { useAuthMe } from "@/hooks/useAuthMe";
import type { PipelineStatus } from "@/lib/types";
import Topbar from "@/components/ui/Topbar";
import { Icons } from "@/components/ui/icons";
import { T } from "@/lib/theme";
import { M } from "@/lib/member-theme";
import { getMemberCoachStartUrl } from "@/lib/member-tutorial-entry";

const GlobalSearchPalette = dynamic(
  () => import("@/components/member/GlobalSearchPalette"),
  { ssr: false },
);

const ROUTE_META: Record<string, { title: string; sub?: string }> = {
  "/": { title: "Dashboard", sub: "Vue d'ensemble" },
  "/tasks": { title: "Tâches", sub: "Vue Kanban — glissez les cartes entre les colonnes" },
  "/member/leads": { title: "Leads", sub: "Base centrale et classement personnel" },
  "/member/agenda": { title: "Agenda & RDV", sub: "Planification et rendez-vous" },
  "/leads": { title: "Leads", sub: "Entreprises" },
  "/leads/new": { title: "Nouveau lead", sub: "Ajout manuel" },
  "/pipeline": { title: "Acquisition", sub: "Moteur de découverte et d'analyse" },
  "/campaigns": { title: "Campagnes", sub: "Emailing automatisé" },
  "/campaigns/new": { title: "Nouvelle campagne", sub: "" },
  "/tags": { title: "Tags", sub: "Qualification des leads" },
  "/categories": { title: "Catégories", sub: "Organisation" },
  "/settings": { title: "Paramètres", sub: "Profil et compte" },
  "/ai-agent": { title: "Agent IA", sub: "Analyse & prospection automatisée — Code Nexus" },
  "/members": { title: "Membres", sub: "Comptes, rôles et entreprise CrmNexus (intégration)" },
  "/members/classement": { title: "Classement membres", sub: "Fiches et journal d’activité" },
  "/members/workspace": { title: "Équipe", sub: "Setters, closers — activité et productivité" },
  "/member/tutorial-lab": { title: "Didacticiel (atelier)", sub: "Simulation setter — repères visuels" },
  "/member/tutorial-lab-closer": { title: "Didacticiel closer", sub: "Simulation pool & attribution" },
};

function getMeta(pathname: string): { title: string; sub: string } {
  if (ROUTE_META[pathname]) {
    const m = ROUTE_META[pathname];
    return { title: m.title, sub: m.sub ?? "" };
  }
  if (pathname.startsWith("/leads/") && pathname !== "/leads/new") {
    return { title: "Détail lead", sub: "" };
  }
  if (pathname.startsWith("/campaigns/")) {
    return { title: "Détail campagne", sub: "" };
  }
  if (/^\/members\/workspace\/\d+$/.test(pathname)) {
    return { title: "Équipe — collaborateur", sub: "Vue détail administrateur" };
  }
  return { title: "LeadNexus", sub: "" };
}

/** Sous-titres type TemplateMemberView pour les membres */
function getMemberMeta(pathname: string): { title: string; sub: string } {
  if (pathname === "/") {
    return { title: "Dashboard", sub: "Vue personnelle — tâches & productivité" };
  }
  if (/^\/member\/agenda\/\d+$/.test(pathname)) {
    return { title: "Détail rendez-vous", sub: "Créneau, contact et accès à la fiche lead" };
  }
  if (pathname === "/member/leads" || pathname.startsWith("/member/leads/")) {
    if (/^\/member\/leads\/\d+$/.test(pathname)) {
      return { title: "Fiche lead", sub: "Informations, statut, historique et RDV" };
    }
    return { title: "Leads", sub: "Base centrale, filtres et classement" };
  }
  if (pathname === "/member/agenda") {
    return { title: "Agenda & RDV", sub: "Vos rendez-vous et planification" };
  }
  if (pathname === "/tasks" || pathname.startsWith("/tasks/")) {
    return { title: "Tâches", sub: "Kanban — glissez les cartes entre les colonnes" };
  }
  if (pathname === "/settings" || pathname.startsWith("/settings/")) {
    return { title: "Paramètres", sub: "Profil et compte" };
  }
  if (pathname === "/member/tutorial-lab") {
    return { title: "Didacticiel (atelier)", sub: "Simulation setter — repères visuels" };
  }
  if (pathname === "/member/tutorial-lab-closer") {
    return { title: "Didacticiel closer", sub: "Simulation pool & attribution" };
  }
  return getMeta(pathname);
}

interface PageTopbarProps {
  onMenuClick?: () => void;
}

export default function PageTopbar({ onMenuClick }: PageTopbarProps) {
  const pathname = usePathname();
  const searchBtnRef = useRef<HTMLButtonElement>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [anchorRect, setAnchorRect] = useState<DOMRect | null>(null);

  /** Dès le premier rendu : éviter la barre « admin » (pipeline, nouveau lead) pour setter/closer/membre. */
  const [isMember, setIsMember] = useState(() =>
    typeof window !== "undefined" ? isWorkspaceMemberRole(readStoredAuthUser()?.role) : false,
  );
  const [isPureCloser, setIsPureCloser] = useState(() =>
    typeof window !== "undefined"
      ? isCloserRole(readStoredAuthUser()?.role) && !isSetterRole(readStoredAuthUser()?.role)
      : false,
  );

  const { data: meAuth } = useAuthMe();

  useEffect(() => {
    const stored = readStoredAuthUser();
    if (stored && isWorkspaceMemberRole(stored.role)) {
      setIsMember(true);
      setIsPureCloser(isCloserRole(stored.role) && !isSetterRole(stored.role));
    }
  }, []);

  useEffect(() => {
    if (!meAuth) return;
    setIsMember(isWorkspaceMemberRole(meAuth.role));
    setIsPureCloser(isCloserRole(meAuth.role) && !isSetterRole(meAuth.role));
  }, [meAuth]);

  useEffect(() => {
    if (!isMember) return;
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        setAnchorRect(searchBtnRef.current?.getBoundingClientRect() ?? null);
        setSearchOpen(true);
      }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [isMember]);

  const { data: status } = useSWR<PipelineStatus>(
    isMember ? null : "pipeline-status",
    pipelineApi.status,
    { refreshInterval: 12_000, dedupingInterval: 2000 },
  );
  const { title, sub } = isMember ? getMemberMeta(pathname) : getMeta(pathname);

  const memberToolbar = isMember ? (
    <div className="flex flex-col lg:flex-row lg:items-center gap-3 w-full">
      <button
        type="button"
        ref={searchBtnRef}
        onClick={() => {
          setAnchorRect(searchBtnRef.current?.getBoundingClientRect() ?? null);
          setSearchOpen(true);
        }}
        className="flex flex-1 min-w-0 items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left text-[13px] transition-colors hover:opacity-95 cursor-text"
        style={{
          borderColor: M.borderSubtle,
          background: M.surface,
          color: M.textMuted,
          boxShadow: `inset 0 1px 0 ${M.split}`,
        }}
      >
        <span className="shrink-0 flex" style={{ color: M.textSecondary }}>{Icons.search}</span>
        <span className="truncate">Rechercher leads, entreprises, secteurs…</span>
        <span
          className="ml-auto shrink-0 flex items-center gap-0.5 text-[11px]"
          style={{
            color: M.textMuted,
            background: M.elevated,
            borderRadius: 6,
            padding: "1px 6px",
            border: `1px solid ${M.borderSubtle}`,
          }}
        >
          ⌘K
        </span>
      </button>
      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <Link
          href="/tasks"
          className="inline-flex items-center rounded-xl border px-3 py-2 text-[12px] font-medium transition-colors hover:opacity-90"
          style={{ borderColor: M.borderSubtle, color: M.textSecondary, background: M.elevated }}
        >
          {Icons.kanban}
          <span className="ml-1.5 hidden sm:inline">Tâches</span>
        </Link>
        <Link
          href="/member/agenda"
          className="inline-flex items-center rounded-xl border px-3 py-2 text-[12px] font-medium transition-colors hover:opacity-90"
          style={{ borderColor: M.borderSubtle, color: M.textSecondary, background: M.elevated }}
        >
          {Icons.calendar}
          <span className="ml-1.5 hidden sm:inline">Agenda</span>
        </Link>
        {!isPureCloser ? (
          <Link
            href="/member/leads"
            className="inline-flex items-center rounded-xl px-3 py-2 text-[12px] font-semibold transition-opacity hover:opacity-92"
            style={{ background: M.acc, color: M.onAcc }}
          >
            {Icons.plus}
            <span className="ml-1.5">Leads</span>
          </Link>
        ) : null}
        {pathname.startsWith("/member/leads") ? (
          <Link
            href={getMemberCoachStartUrl(meAuth?.role)}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border text-[15px] font-bold transition-opacity hover:opacity-90"
            style={{ borderColor: M.borderSubtle, color: M.textSecondary, background: M.elevated }}
            title="Didacticiel — base, classement, pools"
            aria-label="Ouvrir le didacticiel Leads"
          >
            ?
          </Link>
        ) : null}
      </div>
    </div>
  ) : undefined;

  const actions = isMember ? (
    <div className="flex items-center gap-2.5 shrink-0">
      <div
        className="hidden sm:flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[12px]"
        style={{ borderColor: M.borderSubtle, color: M.textSecondary, background: M.elevated }}
      >
        <span
          className="rounded-full shrink-0"
          style={{ width: 6, height: 6, background: M.onlineDot }}
        />
        En ligne
      </div>
    </div>
  ) : (
    <>
      <div className="hidden sm:flex items-center gap-1.5 text-sm" style={{ color: T.t2 }}>
        <span
          className={status?.is_running ? "animate-pulse-dot" : ""}
          style={{
            width: 8,
            height: 8,
            borderRadius: "50%",
            background: status?.is_running ? T.greenText : T.t3,
            flexShrink: 0,
          }}
        />
        <span className="hidden md:inline">{status?.is_running ? "Pipeline actif" : "Pipeline arrêté"}</span>
      </div>
      <Link
        href="/leads/new"
        className="inline-flex items-center gap-1.5 rounded-md px-2.5 md:px-3.5 py-1.5 md:py-2 text-xs md:text-sm font-semibold transition-opacity hover:opacity-90 whitespace-nowrap"
        style={{ background: T.acc, color: "#0a0a0a" }}
      >
        {Icons.plus}
        <span className="hidden sm:inline">Nouveau lead</span>
      </Link>
    </>
  );

  return (
    <>
      <Topbar
        title={title}
        sub={sub || undefined}
        actions={actions}
        onMenuClick={onMenuClick}
        variant={isMember ? "member" : "default"}
        memberToolbar={memberToolbar}
      />
      {searchOpen && (
        <GlobalSearchPalette
          onClose={() => setSearchOpen(false)}
          anchorRect={anchorRect}
        />
      )}
    </>
  );
}
