"use client";

import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";
import { useMemo, useEffect, useRef, useState, useCallback } from "react";
import useSWR from "swr";
import { apiFetch } from "@/lib/api-fetch";
import { memberAgendaApi, memberClassementApi } from "@/lib/api";
import { useAuthMe } from "@/hooks/useAuthMe";
import { isCloserRole, isSetterRole } from "@/lib/user-role";
import {
  currentMonthYmUtc,
  formatEurFromCents,
  pickRevenueForMember,
  type PaidInvoiceRevenueResponse,
} from "@/lib/crm-paid-revenue";
import { M } from "@/lib/member-theme";
import { staggerIn, countUp } from "@/lib/animate";
import { useSilentRefresh } from "@/hooks/useSilentRefresh";
import { Icons } from "@/components/ui/icons";
import { MemberSectionLabel, MemberStatusBadge } from "@/components/member/template-ui";
import { SkeletonCard, Skeleton } from "@/components/ui/Skeleton";
import { useMemberClassementCounts } from "@/hooks/useMemberClassementCounts";
import type { MemberClassementRow, MemberDashboardStats } from "@/lib/api";
import type { LeadAppointment } from "@/lib/types";
import {
  POOL_AGE_STYLES,
  formatAgoShortFr,
  poolAgeBucketFromUpdatedAt,
} from "@/lib/member-pool-age";

function fmtDateHeader(): string {
  try {
    return new Date().toLocaleDateString("fr-FR", {
      weekday: "long",
      day: "numeric",
      month: "long",
    });
  } catch {
    return "";
  }
}

function fmtShort(iso: string | undefined): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString("fr-FR", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "—";
  }
}

/** Début / fin de la journée locale (pour RDV « aujourd’hui »). */
function localTodayRangeIso(): { date_from: string; date_to: string } {
  const d = new Date();
  const start = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
  const end = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 0, 0, 0, 0);
  return { date_from: start.toISOString(), date_to: end.toISOString() };
}

type StatItem = {
  label: string;
  value: string;
  sub: string;
  color: string;
  icon: ReactNode;
  href?: string;
};

const statCard = {
  box: {
    background: M.surface,
    border: `1px solid ${M.borderSubtle}`,
    borderRadius: M.radius.card,
    padding: "18px 20px",
    boxShadow: M.cardShadow,
  } as CSSProperties,
  label: {
    display: "flex",
    alignItems: "center",
    gap: 6,
    fontSize: 10,
    fontWeight: 600,
    letterSpacing: "0.07em",
    textTransform: "uppercase" as const,
    color: M.textMuted,
    marginBottom: 10,
  },
  value: (color: string): CSSProperties => ({
    fontSize: 28,
    fontWeight: 600,
    color,
    lineHeight: 1,
    marginBottom: 4,
  }),
  sub: { fontSize: 11, color: M.textMuted },
};

function StatCard({ item }: { item: StatItem }) {
  const numRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const numVal = parseFloat(item.value);
    if (!isNaN(numVal)) {
      const decimals = item.value.includes(".") ? 2 : 0;
      countUp(numRef.current, numVal, { decimals });
    }
  }, [item.value]);

  const inner = (
    <>
      <div style={statCard.label}>
        <span style={{ color: item.color }}>{item.icon}</span>
        {item.label}
      </div>
      <div style={statCard.value(item.color)}>
        <span ref={numRef} className="stat-number">{item.value}</span>
      </div>
      <div style={statCard.sub}>{item.sub}</div>
      {item.href ? (
        <div
          className="mt-2 flex items-center justify-end gap-0.5 text-[10px] font-semibold"
          style={{ color: M.acc }}
        >
          <span>Ouvrir</span>
          <span aria-hidden style={{ color: M.acc }}>
            {Icons.chevronRight}
          </span>
        </div>
      ) : null}
    </>
  );
  if (!item.href) {
    return <div className="stat-card-item card-lift" style={statCard.box}>{inner}</div>;
  }
  return (
    <Link
      href={item.href}
      className="stat-card-item card-lift block transition-all duration-200 hover:opacity-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
      style={{
        ...statCard.box,
        textDecoration: "none",
        color: "inherit",
        borderRadius: M.radius.card,
      }}
    >
      {inner}
    </Link>
  );
}

function CrmStatCard({
  title,
  value,
  sub,
  color,
  isLoading,
  href,
}: {
  title: string;
  value: string;
  sub: string;
  color: string;
  isLoading: boolean;
  href: string;
}) {
  return (
    <Link
      href={href}
      className="rounded-[14px] border px-3 py-3 min-h-[88px] flex flex-col justify-between transition-all duration-200 hover:opacity-95 hover:-translate-y-0.5 focus:outline-none focus-visible:ring-2"
      style={{
        background: M.surface,
        borderColor: M.borderSubtle,
        textDecoration: "none",
        color: "inherit",
        boxShadow: M.cardShadow,
      }}
    >
      <p className="text-[11px] font-semibold uppercase tracking-wide m-0" style={{ color: M.textMuted }}>
        {title}
      </p>
      <p className="text-[22px] font-semibold tabular-nums leading-none mt-1 m-0" style={{ color }}>
        {isLoading ? "…" : value}
      </p>
      <p className="text-[10px] m-0 leading-snug" style={{ color: M.textMuted }}>
        {sub}
      </p>
      <div className="mt-1 flex items-center justify-end gap-0.5 text-[10px] font-semibold" style={{ color: M.acc }}>
        <span>Ouvrir</span>
        <span aria-hidden>{Icons.chevronRight}</span>
      </div>
    </Link>
  );
}

function TaskStatCard({
  title,
  value,
  color,
  isLoading,
  href,
  hint,
}: {
  title: string;
  value: string;
  color: string;
  isLoading: boolean;
  href: string;
  /** Courte explication pour utilisateurs non techniques */
  hint?: string;
}) {
  return (
    <Link
      href={href}
      className="rounded-[14px] border px-3 py-3 min-h-[88px] flex flex-col justify-between transition-all duration-200 hover:opacity-95 hover:-translate-y-0.5"
      style={{
        background: M.surface,
        borderColor: M.borderSubtle,
        textDecoration: "none",
        color: "inherit",
        boxShadow: M.cardShadow,
      }}
    >
      <p className="text-[11px] font-semibold uppercase tracking-wide m-0" style={{ color: M.textMuted }}>
        {title}
      </p>
      <p className="text-[22px] font-semibold tabular-nums leading-none mt-1 m-0" style={{ color }}>
        {isLoading ? "…" : value}
      </p>
      {hint ? (
        <p className="text-[10px] m-0 mt-1 leading-snug" style={{ color: M.textMuted }}>
          {hint}
        </p>
      ) : null}
      <div className="mt-auto pt-2 flex items-center justify-end gap-0.5 text-[10px] font-semibold" style={{ color: M.acc }}>
        <span>Ouvrir</span>
        <span aria-hidden>{Icons.chevronRight}</span>
      </div>
    </Link>
  );
}

export default function MemberDashboard() {
  const { data: me } = useAuthMe();
  const { data, isLoading, isValidating } = useSWR("member-dashboard", () => apiFetch<MemberDashboardStats>("/member/dashboard"), {
    refreshInterval: 22_000,
    revalidateOnFocus: true,
    dedupingInterval: 3000,
  });
  const { data: counts, isLoading: countsLoading } = useMemberClassementCounts();
  const { data: prometteurRows = [], isLoading: promLoading } = useSWR("member-dash-prom-priority", async () => {
    const res = await memberClassementApi.list("prometteur", 1, 200);
    return res.items;
  });

  const todayRange = useMemo(() => localTodayRangeIso(), []);
  const { data: agendaToday = [], isLoading: agendaTodayLoading } = useSWR(
    ["member-dashboard-agenda-today", todayRange.date_from],
    () => memberAgendaApi.list({ date_from: todayRange.date_from, date_to: todayRange.date_to }),
    { revalidateOnFocus: true, dedupingInterval: 5000 },
  );

  const monthYm = useMemo(() => currentMonthYmUtc(), []);
  /** Mois UTC (défaut) ou cumul toutes périodes — si le total entreprise est à 0, tester « Cumul » (paidAt hors mois UTC). */
  const [revenuePeriod, setRevenuePeriod] = useState<"month" | "all">("month");
  const isCloser = isCloserRole(me?.role);
  const isSetter = isSetterRole(me?.role);
  const showMonetaryCrm = isCloser || isSetter;
  const revenueRole = isCloser ? "closer" : isSetter ? "setter" : null;
  const tryCloserThenSetter = isCloser && isSetter;
  const paidRevKey =
    showMonetaryCrm && me?.email
      ? (["crm-paid-revenue", revenuePeriod, revenuePeriod === "month" ? monthYm : "all"] as const)
      : null;
  const fetchPaidRev = useCallback(() => {
    const q =
      revenuePeriod === "month"
        ? `?month=${encodeURIComponent(monthYm)}`
        : "";
    return apiFetch<PaidInvoiceRevenueResponse>(`/crm-integration/paid-invoice-revenue${q}`);
  }, [revenuePeriod, monthYm]);
  const { data: paidRev, error: paidRevErr, isLoading: paidRevLoading } = useSWR(paidRevKey, fetchPaidRev, {
    refreshInterval: 120_000,
    revalidateOnFocus: true,
  });
  const revenuePicked = revenueRole
    ? pickRevenueForMember(paidRev, me?.email, revenueRole, { tryBoth: tryCloserThenSetter })
    : null;

  const tasks = data?.tasks;
  const prod = data?.productivity;
  const perf = data?.performance;
  const activeProm = data?.prometteur_active_count ?? 0;
  const firstName = me?.name?.trim()?.split(/\s+/)[0] ?? "";
  const crm = data?.crm_export;

  const totalClassement =
    (counts?.non_contacte ?? 0) +
    (counts?.prometteur ?? 0) +
    (counts?.attente_closing ?? 0) +
    (counts?.recontacter ?? 0) +
    (counts?.leads_perdu ?? 0) +
    (counts?.deal_crm_complete ?? 0);
  const rdvTotal = counts?.rdv ?? 0;

  const priorityLeads: MemberClassementRow[] = [...prometteurRows]
    .sort((a, b) => new Date(a.updated_at).getTime() - new Date(b.updated_at).getTime())
    .slice(0, 5);

  const { containerRef } = useSilentRefresh(isValidating);

  useEffect(() => {
    if (!isLoading && !countsLoading) {
      staggerIn(".stat-card-item", { delay: 50, duration: 480, fromY: 12 });
    }
  }, [isLoading, countsLoading]);

  const windowMin = prod?.window_minutes ?? 60;
  const stats: StatItem[] = useMemo(
    () => [
      {
        label: "Fiches dans le classement",
        value: countsLoading ? "…" : String(totalClassement),
        sub: "Total dans toutes vos colonnes personnelles",
        color: M.acc,
        icon: Icons.trendingUp,
        href: "/member/leads",
      },
      {
        label: "RDV (liste des leads)",
        value: countsLoading ? "…" : String(rdvTotal),
        sub: "Entreprises au statut « rendez-vous » sur la liste partagée",
        color: "#1D9E75",
        icon: Icons.calendar,
        href: "/member/leads?status=rdv",
      },
      {
        label: "Ajouts « À closer » / heure",
        value: isLoading ? "…" : (prod?.marks_per_hour ?? 0).toFixed(2),
        sub: `Moyenne sur les ${windowMin} dernières minutes (une fiche = une fois)`,
        color: "#378ADD",
        icon: Icons.kanban,
        href: "/member/leads",
      },
      {
        label: "Total « À closer » (historique)",
        value: isLoading ? "…" : String(perf?.total_marks_prometteur ?? 0),
        sub: "Nombre de fois où vous avez placé une fiche dans cette colonne",
        color: "#f59e0b",
        icon: Icons.trendingUp,
        href: "/member/leads?filtre=prometteur",
      },
    ],
    [
      countsLoading,
      totalClassement,
      rdvTotal,
      isLoading,
      prod?.marks_per_hour,
      windowMin,
      perf?.total_marks_prometteur,
    ],
  );

  return (
    <div ref={containerRef} className="animate-section-rise flex flex-col gap-8 w-full" style={{ position: "relative" }}>
      {/* Bandeau récap type CRM : salutation + métriques clés dans un seul bloc lisible */}
      <section
        className="rounded-[16px] border p-5 md:p-7 md:pb-8"
        style={{
          background: M.summaryBand,
          borderColor: M.borderSubtle,
          boxShadow: M.cardShadow,
        }}
      >
        <header className="flex flex-col gap-1 mb-6">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em]" style={{ color: M.textMuted }}>
            {fmtDateHeader()}
          </p>
          <h1
            className="text-[24px] md:text-[28px] font-semibold tracking-tight"
            style={{ color: M.textPrimary, fontFamily: "inherit" }}
          >
            Bonjour{firstName ? `, ${firstName}` : ""}
          </h1>
          <p className="text-[13px] mt-1 leading-relaxed max-w-2xl" style={{ color: M.textSecondary }}>
            Tâches, classement et raccourcis — cliquez sur une carte pour le détail.
          </p>
        </header>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {isLoading && !data ? (
            Array.from({ length: 4 }, (_, i) => <SkeletonCard key={i} rows={2} />)
          ) : (
            stats.map((s) => <StatCard key={s.label} item={s} />)
          )}
        </div>
      </section>

      {showMonetaryCrm ? (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] m-0" style={{ color: M.textMuted }}>
              Revenus (factures CRM)
            </p>
            <div className="flex rounded-lg border overflow-hidden text-[10px] font-semibold" style={{ borderColor: M.borderSubtle }}>
              <button
                type="button"
                onClick={() => setRevenuePeriod("month")}
                className="px-2.5 py-1 transition-colors"
                style={{
                  background: revenuePeriod === "month" ? M.acc : M.surface,
                  color: revenuePeriod === "month" ? M.onAcc : M.textSecondary,
                }}
              >
                Ce mois ({monthYm})
              </button>
              <button
                type="button"
                onClick={() => setRevenuePeriod("all")}
                className="px-2.5 py-1 transition-colors border-l"
                style={{
                  borderColor: M.borderSubtle,
                  background: revenuePeriod === "all" ? M.acc : M.surface,
                  color: revenuePeriod === "all" ? M.onAcc : M.textSecondary,
                }}
              >
                Tout l’historique
              </button>
            </div>
          </div>
          <div
            className="rounded-[16px] border px-4 py-4 max-w-xl flex flex-col gap-2"
            style={{ background: M.surface, borderColor: M.borderSubtle, boxShadow: M.cardShadow }}
          >
            {paidRevLoading ? (
              <Skeleton lines={3} widths={["50%", "70%", "90%"]} height="14px" />
            ) : paidRevErr ? (
              <p className="text-sm m-0" style={{ color: "#f87171" }}>
                {paidRevErr instanceof Error ? paidRevErr.message : String(paidRevErr)}
              </p>
            ) : (
              <>
                <p className="text-[11px] font-semibold uppercase tracking-wide m-0" style={{ color: M.textMuted }}>
                  Commission estimée
                  {revenuePicked?.matchedAs === "setter"
                    ? " — vue contact setter"
                    : revenuePicked !== null
                      ? " — vue contact closer"
                      : ""}
                </p>
                <p className="text-[28px] font-semibold tabular-nums leading-none m-0" style={{ color: "#1D9E75" }}>
                  {formatEurFromCents(revenuePicked?.estimatedCommissionCents ?? 0)}
                </p>
                <p className="text-[11px] m-0 pt-1 border-t" style={{ borderColor: M.borderSubtle, color: M.textSecondary }}>
                  Chiffre d’affaires facturé (déjà payé) :{" "}
                  <span className="font-semibold tabular-nums" style={{ color: M.textPrimary }}>
                    {formatEurFromCents(revenuePicked?.paidInvoicesTotalCents ?? 0)}
                  </span>
                  {revenuePicked
                    ? ` — ${revenuePicked.count} facture(s) — ${revenuePicked.subtitle}`
                    : null}
                </p>
                {!revenuePicked && paidRev && (paidRev.grandTotalPaidClientInvoicesCents ?? 0) > 0 ? (
                  <p className="text-[11px] m-0" style={{ color: "#fbbf24" }}>
                    L’entreprise a du chiffre d’affaires sur la période, mais aucune ligne ne correspond à votre adresse
                    e-mail dans le CRM. Vérifiez que le deal ou le contact utilise le même e-mail que sur LeadNexus.
                  </p>
                ) : null}
                {!revenuePicked && paidRev && (paidRev.grandTotalPaidClientInvoicesCents ?? 0) === 0 ? (
                  <p className="text-[11px] m-0 leading-relaxed" style={{ color: M.textMuted }}>
                    Aucune facture client « payée » trouvée pour cette période et l’entreprise liée. Vérifiez les dates de
                    paiement, le lien avec un deal, ou essayez « Tout l’historique ».
                  </p>
                ) : null}
                {revenuePicked && (revenuePicked.estimatedCommissionCents ?? 0) === 0 && (revenuePicked.paidInvoicesTotalCents ?? 0) > 0 ? (
                  <p className="text-[10px] m-0" style={{ color: "#fbbf24" }}>
                    Le CA est bien attribué, mais la commission est à 0 : renseignez le taux de commission sur votre fiche
                    contact dans le CRM.
                  </p>
                ) : null}
                {paidRev?.grandTotalPaidClientInvoicesCents != null ? (
                  <p className="text-[10px] m-0 pt-1 border-t" style={{ borderColor: M.borderSubtle, color: M.textMuted }}>
                    Total toute l’entreprise (tous collaborateurs) :{" "}
                    {formatEurFromCents(paidRev.grandTotalPaidClientInvoicesCents)}
                  </p>
                ) : null}
                {typeof paidRev?.unattributedPaidInvoiceCount === "number" && paidRev.unattributedPaidInvoiceCount > 0 ? (
                  <p className="text-[10px] m-0" style={{ color: "#fbbf24" }}>
                    {paidRev.unattributedPaidInvoiceCount} facture(s) payée(s) sans lien deal / contact — à traiter dans le
                    CRM.
                  </p>
                ) : null}
              </>
            )}
          </div>
        </div>
      ) : null}

      {isCloser && crm ? (
        <div className="flex flex-col gap-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider m-0" style={{ color: M.textMuted }}>
            Envoi vers le CRM (fiches « À closer »)
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
            <CrmStatCard
              title="En attente d'envoi"
              value={String(crm.pending)}
              sub="Demande faite, en attente de validation admin"
              color="#f59e0b"
              isLoading={isLoading}
              href="/member/leads?filtre=prometteur"
            />
            <CrmStatCard
              title="Transmis au CRM"
              value={String(crm.sent)}
              sub="Fiches déjà envoyées vers CrmNexus"
              color="#1D9E75"
              isLoading={isLoading}
              href="/member/leads?filtre=prometteur"
            />
            <CrmStatCard
              title="Révision demandée"
              value={String(crm.realignement)}
              sub="À compléter puis redemander l'envoi"
              color="#fb923c"
              isLoading={isLoading}
              href="/member/leads?filtre=prometteur"
            />
            <CrmStatCard
              title="Envoi révoqué"
              value={String(crm.revoked ?? 0)}
              sub="Révoqué par l'admin — lire la consigne puis redemander"
              color="#f87171"
              isLoading={isLoading}
              href="/member/leads?filtre=prometteur"
            />
          </div>
          <Link
            href="/member/leads?filtre=prometteur"
            className="text-[12px] font-semibold w-fit underline-offset-2 hover:underline"
            style={{ color: M.acc }}
          >
            Voir les fiches prometteur →
          </Link>
        </div>
      ) : null}

      {/* Tâches + effectif À closer (complément données) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <TaskStatCard
          title="Tâches à faire"
          value={String(tasks?.todo ?? 0)}
          color="#f59e0b"
          isLoading={isLoading}
          href="/tasks"
          hint="Colonne « À faire » du tableau"
        />
        <TaskStatCard
          title="En cours"
          value={String(tasks?.doing ?? 0)}
          color="#378ADD"
          isLoading={isLoading}
          href="/tasks"
          hint="Colonne « En cours » du tableau"
        />
        <TaskStatCard
          title="Fiches « À closer » pour vous"
          value={String(activeProm)}
          color="#1D9E75"
          isLoading={isLoading}
          href="/member/leads?filtre=prometteur"
          hint="Nombre actuel dans cette colonne (votre périmètre)"
        />
      </div>

      <Link
        href="/tasks"
        className="inline-flex items-center gap-2 text-[12px] font-semibold min-h-[44px] px-4 rounded-xl border w-fit transition-opacity hover:opacity-90"
        style={{
          borderColor: M.borderDefault,
          color: M.acc,
          background: M.accBg,
          transition: M.transition,
        }}
      >
        Ouvrir le Kanban
        <span aria-hidden>{Icons.arrow}</span>
      </Link>

      {/* Table + colonne RDV — template Dashboard.tsx */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-5">
        <div>
          <div className="flex items-center justify-between gap-2 mb-3.5">
            <MemberSectionLabel>Leads prioritaires</MemberSectionLabel>
            <div className="flex flex-wrap items-center gap-2 justify-end">
              <Link
                href="/member/leads?filtre=prometteur&age=stale"
                className="text-[11px] font-semibold underline-offset-2 hover:underline"
                style={{ color: "#f87171" }}
              >
                Urgents (&gt; 3 j)
              </Link>
              <Link href="/member/leads?filtre=prometteur" className="text-[11px] font-semibold" style={{ color: M.acc }}>
                Voir tous →
              </Link>
            </div>
          </div>
          <div
            className="rounded-[16px] border overflow-hidden"
            style={{ background: M.surface, borderColor: M.borderSubtle, boxShadow: M.cardShadow }}
          >
            <div className="overflow-x-auto">
              <table className="w-full border-collapse min-w-[520px]">
                <thead>
                  <tr style={{ borderBottom: `1px solid ${M.borderSubtle}` }}>
                    {["Entreprise", "Attente", "Statut", "Maj", ""].map((h) => (
                      <th
                        key={h}
                        className="text-left py-2.5 px-3"
                        style={{
                          fontSize: 10,
                          fontWeight: 600,
                          letterSpacing: "0.07em",
                          textTransform: "uppercase",
                          color: M.textMuted,
                        }}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {promLoading ? (
                    <tr>
                      <td colSpan={5} className="py-8 px-3 text-[13px] text-center" style={{ color: M.textMuted }}>
                        Chargement…
                      </td>
                    </tr>
                  ) : priorityLeads.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 px-3 text-[13px] text-center" style={{ color: M.textMuted }}>
                        Aucune fiche « À closer » pour l’instant. Classer des leads depuis la base centrale.
                      </td>
                    </tr>
                  ) : (
                    priorityLeads.map((lead, i) => {
                      const bucket = poolAgeBucketFromUpdatedAt(lead.updated_at);
                      const st = POOL_AGE_STYLES[bucket];
                      return (
                      <tr
                        key={lead.id}
                        style={{
                          borderBottom:
                            i < priorityLeads.length - 1 ? `1px solid ${M.borderSubtle}` : undefined,
                          background: st.rowTint,
                        }}
                      >
                        <td className="py-3 px-3 align-top">
                          {lead.source_lead_id ? (
                            <Link
                              href={`/member/leads/${lead.source_lead_id}`}
                              className="font-medium text-[13px] hover:underline block"
                              style={{ color: M.acc }}
                            >
                              {lead.company_name?.trim() || "—"}
                            </Link>
                          ) : (
                            <div className="font-medium text-[13px]" style={{ color: M.textPrimary }}>
                              {lead.company_name?.trim() || "—"}
                            </div>
                          )}
                          <div className="text-[11px] mt-0.5 truncate max-w-[220px]" style={{ color: M.textMuted }}>
                            {lead.url?.trim() || "—"}
                          </div>
                        </td>
                        <td className="py-3 px-3 align-top whitespace-nowrap">
                          <span
                            className="inline-flex rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase border"
                            style={{ borderColor: st.border, background: st.bg, color: st.color }}
                          >
                            {st.label}
                          </span>
                          <div className="text-[10px] mt-1" style={{ color: M.textMuted }}>
                            {formatAgoShortFr(lead.updated_at)}
                          </div>
                        </td>
                        <td className="py-3 px-3 align-top">
                          <MemberStatusBadge status="pm" />
                        </td>
                        <td className="py-3 px-3 align-top text-[12px]" style={{ color: M.textSecondary }}>
                          {fmtShort(lead.updated_at)}
                        </td>
                        <td className="py-3 px-3 align-top text-right whitespace-nowrap">
                          <Link
                            href="/member/leads?filtre=prometteur"
                            className="inline-flex items-center justify-center rounded-[7px] border px-2.5 py-1 text-[11px] font-semibold"
                            style={{
                              background: M.acc,
                              borderColor: M.acc,
                              color: "#1a1200",
                            }}
                          >
                            Liste →
                          </Link>
                        </td>
                      </tr>
                    );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div>
          <MemberSectionLabel>Rendez-vous aujourd&apos;hui</MemberSectionLabel>
          <div
            className="rounded-[10px] border min-h-[120px] flex flex-col"
            style={{ background: M.surface, borderColor: M.borderSubtle }}
          >
            {agendaTodayLoading ? (
              <div className="px-4 py-8 flex justify-center">
                <Skeleton lines={2} widths={["80%", "60%"]} height="12px" />
              </div>
            ) : agendaToday.length === 0 ? (
              <div className="px-4 py-10 text-center text-[13px]" style={{ color: M.textMuted }}>
                Aucun rendez-vous planifié aujourd&apos;hui
              </div>
            ) : (
              <ul className="list-none m-0 p-2 space-y-1">
                {agendaToday.slice(0, 5).map((ap: LeadAppointment) => (
                  <li key={ap.id}>
                    <Link
                      href={`/member/agenda/${ap.id}`}
                      className="flex flex-col rounded-lg px-2 py-2 transition-colors hover:opacity-95"
                      style={{ background: M.summaryBand }}
                    >
                      <span className="text-[12px] font-semibold truncate" style={{ color: M.textPrimary }}>
                        {ap.lead_company_name?.trim() || `Lead #${ap.lead_id}`}
                      </span>
                      <span className="text-[11px] tabular-nums" style={{ color: M.textSecondary }}>
                        {fmtShort(ap.scheduled_at)}
                        {ap.duration_minutes ? ` · ${ap.duration_minutes} min` : ""}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="mt-3">
            <Link
              href="/member/agenda"
              className="flex w-full items-center justify-center rounded-[7px] border border-transparent py-2 text-[12px]"
              style={{ color: M.textMuted }}
            >
              Ouvrir l&apos;agenda →
            </Link>
          </div>
          <div className="mt-1">
            <Link
              href="/member/leads?status=rdv"
              className="flex w-full items-center justify-center rounded-[7px] border border-transparent py-2 text-[12px] font-medium"
              style={{ color: M.acc }}
            >
              Voir les leads au statut RDV
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
