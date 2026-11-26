"use client";

import { useState } from "react";
import useSWR from "swr";
import { mutate as globalMutate } from "swr";
import { adminApi, type AuthUser, AUTH_USER_KEY } from "@/lib/api";
import type { AppUserRow, UserRole } from "@/lib/api";
import { fetchIntegrationCompanies, type IntegrationCompany } from "@/lib/crm-integration";
import { T } from "@/lib/theme";
import { isAdminRole } from "@/lib/user-role";
import { AdminPageGate } from "@/components/admin/AdminPageGate";
import { useAdminPageAccess } from "@/hooks/useAdminPageAccess";
import { AUTH_ME_KEY } from "@/hooks/useAuthMe";

/** Tout collaborateur hors admin peut se voir affecter une entreprise CRM (liste intégration). */
function canAssignIntegrationCompany(r: UserRole): boolean {
  return r !== "admin";
}

function roleLabel(r: UserRole): string {
  switch (r) {
    case "admin":
      return "Administrateur";
    case "setter":
      return "Setter";
    case "closer":
      return "Closer";
    case "setter_closer":
      return "Setter & Closer";
    default:
      return "Membre";
  }
}

async function refreshAuthMeInStorage(): Promise<void> {
  const u = await globalMutate<AuthUser>(AUTH_ME_KEY);
  if (u && typeof window !== "undefined") {
    localStorage.setItem(AUTH_USER_KEY, JSON.stringify(u));
    window.dispatchEvent(new CustomEvent("user-updated"));
  }
}

export default function MembersPage() {
  const { phase, me, retry } = useAdminPageAccess();
  const myUserId = phase === "ready" && me ? me.id : null;

  const { data: users, error, mutate, isLoading } = useSWR(
    phase === "ready" ? "admin-users" : null,
    adminApi.listUsers,
  );

  const { data: crmCompaniesRes, error: crmCompaniesError } = useSWR(
    phase === "ready" ? "crm-integration-companies-admin" : null,
    fetchIntegrationCompanies,
  );
  const crmCompanies: IntegrationCompany[] = crmCompaniesRes?.companies ?? [];

  const [pendingId, setPendingId] = useState<number | null>(null);
  const [companySavingId, setCompanySavingId] = useState<number | null>(null);

  const [cName, setCName] = useState("");
  const [cEmail, setCEmail] = useState("");
  const [cPass, setCPass] = useState("");
  const [cPass2, setCPass2] = useState("");
  const [cRole, setCRole] = useState<UserRole>("member");
  const [cIntegrationCompanyId, setCIntegrationCompanyId] = useState("");
  const [cLoading, setCLoading] = useState(false);
  const [cErr, setCErr] = useState<string | null>(null);
  const [cOk, setCOk] = useState<string | null>(null);

  const handleCreateMember = async () => {
    setCErr(null);
    setCOk(null);
    if (!cName.trim() || !cEmail.trim()) {
      setCErr("Nom et email sont requis.");
      return;
    }
    if (cPass.length < 8) {
      setCErr("Le mot de passe doit faire au moins 8 caractères.");
      return;
    }
    if (cPass !== cPass2) {
      setCErr("Les mots de passe ne correspondent pas.");
      return;
    }
    setCLoading(true);
    try {
      await adminApi.createUser({
        email: cEmail.trim(),
        name: cName.trim(),
        password: cPass,
        role: cRole,
        ...(canAssignIntegrationCompany(cRole) && cIntegrationCompanyId.trim()
          ? { integration_crm_company_id: cIntegrationCompanyId.trim() }
          : {}),
      });
      setCName("");
      setCEmail("");
      setCPass("");
      setCPass2("");
      setCRole("member");
      setCIntegrationCompanyId("");
      setCOk(
        cRole === "admin"
          ? "Compte administrateur créé. La personne peut se connecter avec cet email et ce mot de passe."
          : "Compte créé. La personne peut se connecter avec cet email et ce mot de passe.",
      );
      await mutate();
    } catch (e) {
      setCErr(e instanceof Error ? e.message : "Erreur à la création");
    } finally {
      setCLoading(false);
    }
  };

  const handleRoleChange = async (row: AppUserRow, role: UserRole) => {
    if (row.role === role) return;
    setPendingId(row.id);
    try {
      await adminApi.setUserRole(row.id, role);
      await mutate();
      await refreshAuthMeInStorage();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Erreur");
    } finally {
      setPendingId(null);
    }
  };

  const handleIntegrationCompanyChange = async (row: AppUserRow, companyId: string) => {
    const next = companyId.trim();
    const prev = (row.integration_crm_company_id ?? "").trim();
    if (next === prev) return;
    setCompanySavingId(row.id);
    try {
      await adminApi.setUserIntegrationCrmCompany(row.id, next || null);
      await mutate();
      if (row.id === myUserId) {
        await refreshAuthMeInStorage();
      }
    } catch (e) {
      alert(e instanceof Error ? e.message : "Erreur à l’enregistrement de l’entreprise CRM");
    } finally {
      setCompanySavingId(null);
    }
  };

  return (
    <AdminPageGate
      phase={phase}
      onRetry={retry}
      forbiddenTitle="Accès réservé"
      forbiddenDescription="Seuls les administrateurs peuvent gérer les membres."
    >
    <div className="flex flex-col gap-4 max-w-3xl">
      <p className="text-sm" style={{ color: T.t3 }}>
        <strong style={{ color: T.t2 }}>Membre</strong> : accès à l’application.{" "}
        <strong style={{ color: T.t2 }}>Administrateur</strong> : outils système et page Membres. Créez des comptes
        ci-dessous ; l’inscription publique est désactivée. Vous pouvez modifier le rôle des{" "}
        <strong style={{ color: T.t2 }}>membres</strong> uniquement. Les autres administrateurs ne sont pas modifiables
        ici.
      </p>

      <div className="rounded-xl border p-5 flex flex-col gap-3" style={{ background: T.bg2, borderColor: T.b1 }}>
        <h3 className="font-syne font-bold text-[13px]" style={{ color: T.t1 }}>
          Nouveau compte
        </h3>
        <p className="text-[12px]" style={{ color: T.t3 }}>
          Choisissez le rôle avant la création. Pour chaque compte <strong style={{ color: T.t2 }}>non administrateur</strong>
          , vous pouvez lier une <strong style={{ color: T.t2 }}>entreprise CrmNexus</strong> (liste de l’intégration) :
          utilisée pour le CA / commissions dès que le rôle est setter, closer ou setter &amp; closer ; conservée si vous
          passez d’abord par « Membre ». Sinon : défaut variables d’env ou 1ʳᵉ entreprise de la clé. Mot de passe : min. 8
          caractères.
        </p>
        {crmCompaniesError && (
          <p className="text-[11px]" style={{ color: T.redText }}>
            Liste CRM indisponible :{" "}
            {crmCompaniesError instanceof Error ? crmCompaniesError.message : String(crmCompaniesError)} — vérifiez la
            clé et <code className="font-mono">INTEGRATION_CRM_BASE_URL</code>.
          </p>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="flex flex-col gap-1">
            <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: T.t3 }}>
              Nom affiché
            </span>
            <input
              value={cName}
              onChange={(e) => setCName(e.target.value)}
              autoComplete="name"
              className="rounded-lg border px-3 py-2 text-sm outline-none"
              style={{ background: T.bg3, borderColor: T.b2, color: T.t1 }}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: T.t3 }}>
              Email
            </span>
            <input
              type="email"
              value={cEmail}
              onChange={(e) => setCEmail(e.target.value)}
              autoComplete="off"
              className="rounded-lg border px-3 py-2 text-sm outline-none font-mono"
              style={{ background: T.bg3, borderColor: T.b2, color: T.t1 }}
            />
          </label>
          <label className="flex flex-col gap-1 sm:col-span-2">
            <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: T.t3 }}>
              Rôle
            </span>
            <select
              value={cRole}
              onChange={(e) => {
                const nr = e.target.value as UserRole;
                setCRole(nr);
                if (!canAssignIntegrationCompany(nr)) setCIntegrationCompanyId("");
              }}
              className="rounded-lg border px-3 py-2 text-sm outline-none cursor-pointer"
              style={{ background: T.bg3, borderColor: T.b2, color: T.t1 }}
            >
              <option value="member">Membre</option>
              <option value="setter">Setter</option>
              <option value="closer">Closer</option>
              <option value="setter_closer">Setter &amp; Closer</option>
              <option value="admin">Administrateur</option>
            </select>
          </label>
          {canAssignIntegrationCompany(cRole) && (
            <label className="flex flex-col gap-1 sm:col-span-2">
              <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: T.t3 }}>
                Entreprise CrmNexus
              </span>
              <select
                value={cIntegrationCompanyId}
                onChange={(e) => setCIntegrationCompanyId(e.target.value)}
                className="rounded-lg border px-3 py-2 text-sm outline-none cursor-pointer max-w-xl"
                style={{ background: T.bg3, borderColor: T.b2, color: T.t1 }}
              >
                <option value="">— Plus tard ou défaut serveur</option>
                {crmCompanies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.slug})
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="flex flex-col gap-1">
            <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: T.t3 }}>
              Mot de passe
            </span>
            <input
              type="password"
              value={cPass}
              onChange={(e) => setCPass(e.target.value)}
              autoComplete="new-password"
              className="rounded-lg border px-3 py-2 text-sm outline-none"
              style={{ background: T.bg3, borderColor: T.b2, color: T.t1 }}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: T.t3 }}>
              Confirmer
            </span>
            <input
              type="password"
              value={cPass2}
              onChange={(e) => setCPass2(e.target.value)}
              autoComplete="new-password"
              className="rounded-lg border px-3 py-2 text-sm outline-none"
              style={{ background: T.bg3, borderColor: T.b2, color: T.t1 }}
            />
          </label>
        </div>
        {cErr && (
          <p className="text-[12px] font-medium" style={{ color: T.redText }}>
            {cErr}
          </p>
        )}
        {cOk && (
          <p className="text-[12px] font-medium" style={{ color: T.greenText }}>
            {cOk}
          </p>
        )}
        <button
          type="button"
          onClick={handleCreateMember}
          disabled={cLoading}
          className="self-start rounded-lg px-4 py-2 text-sm font-semibold transition-opacity hover:opacity-90 disabled:opacity-50"
          style={{ background: T.acc, color: "#0a0a0a" }}
        >
          {cLoading ? "Création…" : "Créer le compte"}
        </button>
      </div>

      {error && (
        <p className="text-sm" style={{ color: T.redText }}>
          {error instanceof Error ? error.message : String(error)}
        </p>
      )}
      <div className="rounded-xl border overflow-hidden" style={{ borderColor: T.b1, background: T.bg2 }}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[720px]">
            <thead>
              <tr style={{ borderBottom: `1px solid ${T.b1}`, color: T.t3 }}>
                <th className="text-left py-3 px-4 font-bold text-[10px] uppercase tracking-wider">Nom</th>
                <th className="text-left py-3 px-4 font-bold text-[10px] uppercase tracking-wider">Email</th>
                <th className="text-left py-3 px-4 font-bold text-[10px] uppercase tracking-wider">Rôle</th>
                <th className="text-left py-3 px-4 font-bold text-[10px] uppercase tracking-wider">
                  Entreprise CRM
                </th>
                <th className="text-left py-3 px-4 font-bold text-[10px] uppercase tracking-wider">Créé le</th>
              </tr>
            </thead>
            <tbody>
              {(users ?? []).map((u) => {
                const isSelfAdmin = isAdminRole(u.role) && u.id === myUserId;
                const editable =
                  u.role === "member" ||
                  u.role === "setter" ||
                  u.role === "closer" ||
                  u.role === "setter_closer";
                return (
                <tr key={u.id} style={{ borderBottom: `1px solid ${T.b1}88` }}>
                  <td className="py-3 px-4 font-medium" style={{ color: T.t1 }}>
                    {u.name}
                    {isSelfAdmin && (
                      <span className="ml-2 text-[10px] font-normal opacity-70" style={{ color: T.t3 }}>
                        (vous)
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4 font-mono text-[12px]" style={{ color: T.t2 }}>
                    {u.email}
                  </td>
                  <td className="py-3 px-4">
                    {editable ? (
                      <select
                        value={u.role}
                        disabled={pendingId === u.id}
                        onChange={(e) => handleRoleChange(u, e.target.value as UserRole)}
                        className="rounded-md border px-2 py-1.5 text-xs outline-none max-w-[220px]"
                        style={{ background: T.bg3, borderColor: T.b2, color: T.t1 }}
                      >
                        <option value="member">Membre</option>
                        <option value="setter">Setter</option>
                        <option value="closer">Closer</option>
                        <option value="setter_closer">Setter &amp; Closer</option>
                        <option value="admin">Administrateur</option>
                      </select>
                    ) : (
                      <span
                        className="inline-flex items-center rounded-md border px-2 py-1.5 text-xs"
                        style={{
                          background: T.bg4,
                          borderColor: T.b2,
                          color: T.t2,
                        }}
                        title={
                          isAdminRole(u.role)
                            ? "Le rôle d’un administrateur ne peut pas être modifié depuis cette liste"
                            : undefined
                        }
                      >
                        {roleLabel(u.role)}
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4 align-top">
                    {canAssignIntegrationCompany(u.role) ? (
                      <select
                        value={(u.integration_crm_company_id ?? "").trim()}
                        disabled={companySavingId === u.id}
                        onChange={(e) => void handleIntegrationCompanyChange(u, e.target.value)}
                        className="rounded-md border px-2 py-1.5 text-[11px] outline-none max-w-[240px]"
                        style={{ background: T.bg3, borderColor: T.b2, color: T.t1 }}
                        title="Entreprise CrmNexus (intégration). Pour le CA membre : utilisée en setter/closer ; aligner avec le webhook (companyId)."
                      >
                        <option value="">Défaut env / 1ʳᵉ liste</option>
                        {crmCompanies.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span className="text-[11px] opacity-50" style={{ color: T.t3 }}>
                        —
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-[11px] font-mono whitespace-nowrap" style={{ color: T.t3 }}>
                    {u.created_at ? new Date(u.created_at).toLocaleString("fr-FR") : "—"}
                  </td>
                </tr>
              );
              })}
            </tbody>
          </table>
        </div>
        {isLoading && !users && (
          <p className="p-4 text-sm" style={{ color: T.t3 }}>
            Chargement…
          </p>
        )}
      </div>
    </div>
    </AdminPageGate>
  );
}
