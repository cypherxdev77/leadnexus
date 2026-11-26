"use client";

import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import useSWR from "swr";
import { campaignsApi } from "@/lib/api";
import type { EmailCampaign, EmailSend } from "@/lib/types";
import { formatDate } from "@/lib/utils";
import { T } from "@/lib/theme";
import { StatBlock, StatusPill, Btn } from "@/components/ui";

/* ── Ligne dépliable ─────────────────────────────────────────────────────────── */
function SendRow({ s }: { s: EmailSend }) {
  const [open, setOpen] = useState(false);
  const hasContent = !!(s.sent_subject || s.sent_body);

  return (
    <>
      <tr
        className={`border-b transition-colors ${hasContent ? "cursor-pointer" : ""}`}
        style={{ borderColor: T.b1 }}
        onClick={() => hasContent && setOpen((v) => !v)}
      >
        <td className="px-4 py-2.5 flex items-center gap-1.5" style={{ color: T.t2 }}>
          {hasContent && (
            <span className="text-[10px] select-none" style={{ color: T.t3 }}>
              {open ? "▾" : "▸"}
            </span>
          )}
          <span className="text-[13px]">{s.email_address}</span>
        </td>
        <td className="px-4 py-2.5">
          <StatusPill status={s.status} />
        </td>
        <td className="px-4 py-2.5 text-xs font-mono" style={{ color: T.t3 }}>
          {formatDate(s.sent_at)}
        </td>
        <td className="px-4 py-2.5 text-xs" style={{ color: T.redText }}>
          {s.error_message ?? "—"}
        </td>
      </tr>

      {open && hasContent && (
        <tr style={{ background: T.bg1 }}>
          <td colSpan={4} className="px-4 pb-4 pt-2">
            {s.sent_subject && (
              <p className="text-[11px] font-semibold mb-2" style={{ color: T.t3 }}>
                Sujet : <span style={{ color: T.t2 }}>{s.sent_subject}</span>
              </p>
            )}
            {s.sent_body && (
              <div
                className="rounded-lg border p-3 text-sm bg-white text-slate-800 max-h-96 overflow-y-auto"
                style={{ borderColor: T.b2 }}
                dangerouslySetInnerHTML={{ __html: s.sent_body }}
              />
            )}
          </td>
        </tr>
      )}
    </>
  );
}

/* ── Page ────────────────────────────────────────────────────────────────────── */
export default function CampaignDetailPage() {
  const routeParams = useParams();
  const id = typeof routeParams?.id === "string" ? routeParams.id : "";

  const isActive = (status?: string) => status === "running";

  const { data: campaign, mutate: mutateCampaign } = useSWR<EmailCampaign>(
    id ? `campaign-${id}` : null,
    () => campaignsApi.get(Number(id)),
    { refreshInterval: (data) => isActive(data?.status) ? 4000 : 0 }
  );

  const { data: sends, mutate: mutateSends } = useSWR<EmailSend[]>(
    id ? `campaign-${id}-sends` : null,
    () => campaignsApi.sends(Number(id)),
    { refreshInterval: isActive(campaign?.status) ? 3000 : 0 }
  );

  // Rafraichissement final quand la campagne passe de "running" à terminée
  const prevStatus = useRef(campaign?.status);
  useEffect(() => {
    if (prevStatus.current === "running" && campaign?.status !== "running") {
      setTimeout(() => { mutateCampaign(); mutateSends(); }, 1000);
    }
    prevStatus.current = campaign?.status;
  }, [campaign?.status, mutateCampaign, mutateSends]);

  if (!id) return <div className="text-center py-10" style={{ color: T.t3 }}>Chargement…</div>;
  if (!campaign) return <div className="text-center py-10" style={{ color: T.t3 }}>Chargement…</div>;

  // Compter depuis les envois pour un affichage live même avant le commit final
  const liveSent = sends?.filter((s) => s.status === "sent").length ?? campaign.sent_count;
  const liveErrors = sends?.filter((s) => s.status === "error").length ?? campaign.error_count;
  const liveTotal = campaign.total_recipients > 0 ? campaign.total_recipients : (sends?.length ?? 0);
  const liveDone = liveSent + liveErrors;
  const successRate = liveTotal > 0 ? Math.round((liveSent / liveTotal) * 100) : 0;
  const progressPct = liveTotal > 0 ? Math.round((liveDone / liveTotal) * 100) : 0;

  return (
    <div className="max-w-3xl mx-auto flex flex-col gap-4">
      <div className="rounded-xl border p-5" style={{ background: T.bg2, borderColor: T.b1 }}>
        <div className="flex justify-between items-start gap-4">
          <div>
            <div className="flex items-center gap-2 mb-0.5">
              <h2 className="text-xl font-bold font-syne" style={{ color: T.t1 }}>
                {campaign.name}
              </h2>
              <span
                className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full"
                style={
                  campaign.mode === "ai"
                    ? { background: T.acc + "22", color: T.acc }
                    : { background: T.blueText + "22", color: T.blueText }
                }
              >
                {campaign.mode === "ai" ? "🤖 Agent IA" : "📝 Template"}
              </span>
            </div>
            {campaign.mode === "ai" ? (
              <p className="text-[12px] mt-0.5" style={{ color: T.t3 }}>
                Brouillons personnalisés générés par l'Agent IA — un email unique par lead
              </p>
            ) : (
              <p className="text-sm mt-0.5" style={{ color: T.t2 }}>{campaign.subject}</p>
            )}
          </div>
          <StatusPill status={campaign.status} />
        </div>

        <div className="mt-4 grid grid-cols-3 sm:grid-cols-3 gap-3 text-center text-sm">
          <StatBlock label="Destinataires" value={String(liveTotal)} />
          <StatBlock label="Envoyés" value={String(liveSent)} accent={T.greenText} />
          <StatBlock label="Erreurs" value={String(liveErrors)} accent={T.redText} />
        </div>

        {liveTotal > 0 && (
          <div className="mt-4">
            <div className="flex justify-between text-xs mb-1.5" style={{ color: T.t3 }}>
              <span>Progression</span>
              <span>{progressPct}% · {liveDone}/{liveTotal} · taux succès {successRate}%</span>
            </div>
            <div className="h-2 rounded-full overflow-hidden" style={{ background: T.bg3 }}>
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{ width: `${progressPct}%`, background: liveErrors > 0 ? T.green : T.green }}
              />
            </div>
          </div>
        )}

        <div className="mt-4 flex gap-2">
          {campaign.status === "draft" && (
            <Btn variant="success" onClick={async () => { await campaignsApi.start(Number(id)); await mutateCampaign(); }}>
              ▶ Lancer
            </Btn>
          )}
          {campaign.status === "running" && (
            <Btn variant="danger" onClick={async () => { await campaignsApi.pause(Number(id)); await mutateCampaign(); }}>
              ⏸ Pause
            </Btn>
          )}
          {campaign.status === "paused" && (
            <Btn variant="success" onClick={async () => { await campaignsApi.start(Number(id)); await mutateCampaign(); }}>
              ▶ Reprendre
            </Btn>
          )}
        </div>
      </div>

      <div className="rounded-xl border overflow-hidden" style={{ background: T.bg2, borderColor: T.b1 }}>
        <div className="px-5 py-3 border-b flex items-center gap-2" style={{ borderColor: T.b1 }}>
          <h3 className="font-syne font-bold text-[13px]" style={{ color: T.t1 }}>
            Envois ({sends?.length ?? 0})
          </h3>
          <span className="text-[11px] hidden sm:inline" style={{ color: T.t3 }}>
            · Cliquer sur une ligne pour voir l'email envoyé
          </span>
        </div>
        <div className="overflow-x-auto">
        <table className="w-full text-sm" style={{ minWidth: 420 }}>
          <thead>
            <tr className="border-b" style={{ background: T.bg1, borderColor: T.b1 }}>
              {["Email", "Statut", "Envoyé le", "Erreur"].map((h) => (
                <th key={h} className="text-left px-4 py-2 text-xs font-semibold uppercase" style={{ color: T.t3 }}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sends?.map((s) => <SendRow key={s.id} s={s} />)}
            {(!sends || sends.length === 0) && (
              <tr>
                <td colSpan={4} className="text-center py-6 text-sm" style={{ color: T.t3 }}>
                  {campaign.status === "running" ? "En cours d'envoi…" : "Aucun envoi"}
                </td>
              </tr>
            )}
          </tbody>
        </table>
        </div>{/* overflow-x-auto */}
      </div>
    </div>
  );
}
