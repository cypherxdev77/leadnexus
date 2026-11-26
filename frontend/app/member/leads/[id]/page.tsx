"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import MemberLeadDetail from "@/components/member/MemberLeadDetail";
import { M } from "@/lib/member-theme";

export default function MemberLeadDetailPage() {
  const params = useParams();
  const raw = params?.id;
  const id = typeof raw === "string" ? parseInt(raw, 10) : Array.isArray(raw) ? parseInt(raw[0] ?? "", 10) : NaN;
  if (!Number.isFinite(id) || id < 1) {
    return (
      <div className="p-6 text-sm" style={{ color: M.textMuted }}>
        Identifiant de lead invalide.
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-4 min-h-0 flex-1">
      <nav
        className="text-[11px] flex flex-wrap items-center gap-1.5 shrink-0"
        style={{ color: M.textMuted }}
        aria-label="Fil d’Ariane"
      >
        <Link href="/" className="hover:underline font-semibold" style={{ color: M.textSecondary }}>
          Dashboard
        </Link>
        <span aria-hidden>/</span>
        <Link href="/member/leads" className="hover:underline font-semibold" style={{ color: M.textSecondary }}>
          Leads
        </Link>
        <span aria-hidden>/</span>
        <span style={{ color: M.textSecondary }}>Fiche #{id}</span>
      </nav>
      <MemberLeadDetail leadId={id} />
    </div>
  );
}
