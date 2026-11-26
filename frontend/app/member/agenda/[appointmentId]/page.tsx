"use client";

import { useParams } from "next/navigation";
import MemberAppointmentDetail from "@/components/member/MemberAppointmentDetail";
import { M } from "@/lib/member-theme";

export default function MemberAgendaAppointmentPage() {
  const params = useParams();
  const raw = params?.appointmentId;
  const id =
    typeof raw === "string" ? parseInt(raw, 10) : Array.isArray(raw) ? parseInt(raw[0] ?? "", 10) : NaN;
  if (!Number.isFinite(id) || id < 1) {
    return (
      <div className="p-6 text-sm" style={{ color: M.textMuted }}>
        Identifiant de rendez-vous invalide.
      </div>
    );
  }
  return <MemberAppointmentDetail appointmentId={id} />;
}
