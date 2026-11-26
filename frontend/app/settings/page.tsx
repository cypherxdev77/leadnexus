"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { mutate as globalMutate } from "swr";
import { authApi, adminApi, AUTH_TOKEN_KEY, AUTH_USER_KEY } from "@/lib/api";
import { clearSessionPresenceCookie } from "@/lib/session-presence";
import type { AuthUser, DatabaseStats, DatabaseTableStats } from "@/lib/api";
import { isAdminUser } from "@/lib/user-role";
import { isCloserRole, isSetterCloserRole, isSetterRole } from "@/lib/user-role-guards";
import { T } from "@/lib/theme";
import { useAuthMe, AUTH_ME_KEY } from "@/hooks/useAuthMe";
import { Icons } from "@/components/ui/icons";
import SetterTutorialPickerModal from "@/components/member/SetterTutorialPickerModal";
import CloserTutorialPickerModal from "@/components/member/CloserTutorialPickerModal";
import DualTutorialPickerModal from "@/components/member/DualTutorialPickerModal";
import { SETTER_TUTORIAL_LAB_PATH } from "@/lib/member-tutorial-setter";
import { CLOSER_TUTORIAL_LAB_PATH } from "@/lib/member-tutorial-closer";

function Field({
  label,
  type = "text",
  value,
  onChange,
  placeholder,
  hint,
  autoComplete,
}: {
  label: string;
  type?: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  hint?: string;
  autoComplete?: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-[10.5px] font-bold uppercase tracking-[0.1em]" style={{ color: T.t3 }}>
        {label}
      </label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        className="rounded-lg border px-3.5 py-2.5 text-sm outline-none transition-colors"
        style={{
          background: T.bg3,
          borderColor: T.b2,
          color: T.t1,
        }}
        onFocus={(e) => (e.currentTarget.style.borderColor = T.acc + "88")}
        onBlur={(e) => (e.currentTarget.style.borderColor = T.b2)}
      />
      {hint && (
        <p className="text-[11px]" style={{ color: T.t3 }}>
          {hint}
        </p>
      )}
    </div>
  );
}

function formatBytes(n: number | null): string {
  if (n === null || n === undefined) return "—";
  if (n < 1024) return `${n} o`;
  let v = n / 1024;
  let unit: "Ko" | "Mo" | "Go" = "Ko";
  if (v >= 1024) {
    v /= 1024;
    unit = "Mo";
  }
  if (v >= 1024) {
    v /= 1024;
    unit = "Go";
  }
  const dec = unit === "Ko" && v >= 10 ? 1 : 2;
  return `${v.toFixed(dec)} ${unit}`;
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border overflow-hidden" style={{ background: T.bg2, borderColor: T.b1 }}>
      <div
        className="px-5 py-3.5 border-b text-[11px] font-bold uppercase tracking-[0.1em]"
        style={{ borderColor: T.b1, color: T.t3 }}
      >
        {title}
      </div>
      <div className="p-5 flex flex-col gap-4">{children}</div>
    </div>
  );
}

function patchAuthCache(updated: AuthUser) {
  if (typeof window !== "undefined") {
    localStorage.setItem(AUTH_USER_KEY, JSON.stringify(updated));
    window.dispatchEvent(new CustomEvent("user-updated"));
  }
  void globalMutate(AUTH_ME_KEY, updated, { revalidate: false });
}

export default function SettingsPage() {
  const router = useRouter();
  const { data: me, error: authError, isLoading: authLoading } = useAuthMe();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [profileMsg, setProfileMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);

  const [curPass, setCurPass] = useState("");
  const [newPass, setNewPass] = useState("");
  const [newPass2, setNewPass2] = useState("");
  const [passMsg, setPassMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [passLoading, setPassLoading] = useState(false);

  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [avatarLoading, setAvatarLoading] = useState(false);
  const [avatarMsg, setAvatarMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const [resetLoading, setResetLoading] = useState(false);
  const [resetMsg, setResetMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const [dbStats, setDbStats] = useState<DatabaseStats | null>(null);
  const [dbStatsError, setDbStatsError] = useState<string | null>(null);
  const [dbStatsLoading, setDbStatsLoading] = useState(true);

  const [setterTutorialOpen, setSetterTutorialOpen] = useState(false);
  const [closerTutorialOpen, setCloserTutorialOpen] = useState(false);
  const [dualTutorialOpen, setDualTutorialOpen] = useState(false);

  useEffect(() => {
    if (!me) return;
    setName(me.name);
    setEmail(me.email);
  }, [me]);

  useEffect(() => {
    if (!me || !isAdminUser(me)) {
      setDbStats(null);
      setDbStatsError(null);
      setDbStatsLoading(false);
      return;
    }

    let cancelled = false;
    const REFRESH_MS = 12_000;

    const load = () => {
      authApi
        .databaseStats()
        .then((s) => {
          if (!cancelled) {
            setDbStats(s);
            setDbStatsError(null);
            setDbStatsLoading(false);
          }
        })
        .catch((e) => {
          if (!cancelled) {
            setDbStatsError(e instanceof Error ? e.message : "Impossible de charger les stats.");
            setDbStatsLoading(false);
          }
        });
    };

    setDbStatsLoading(true);
    load();
    const id = window.setInterval(load, REFRESH_MS);
    const onVis = () => {
      if (document.visibilityState === "visible") load();
    };
    document.addEventListener("visibilitychange", onVis);

    return () => {
      cancelled = true;
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [me]);

  const initials = me?.name
    ? me.name.split(" ").map((w) => w[0]).join("").toUpperCase().slice(0, 2)
    : "??";

  const handleSaveProfile = async () => {
    setProfileMsg(null);
    setProfileLoading(true);
    try {
      const updated = await authApi.updateMe({
        name: name !== me?.name ? name : undefined,
        email: email !== me?.email ? email : undefined,
      });
      patchAuthCache(updated);
      setProfileMsg({ ok: true, text: "Profil mis à jour." });
    } catch (e) {
      setProfileMsg({ ok: false, text: e instanceof Error ? e.message : "Erreur." });
    } finally {
      setProfileLoading(false);
    }
  };

  const handleChangePassword = async () => {
    setPassMsg(null);
    if (newPass !== newPass2) {
      setPassMsg({ ok: false, text: "Les mots de passe ne correspondent pas." });
      return;
    }
    setPassLoading(true);
    try {
      const updated = await authApi.updateMe({ current_password: curPass, new_password: newPass });
      patchAuthCache(updated);
      setCurPass(""); setNewPass(""); setNewPass2("");
      setPassMsg({ ok: true, text: "Mot de passe modifié." });
    } catch (e) {
      setPassMsg({ ok: false, text: e instanceof Error ? e.message : "Erreur." });
    } finally {
      setPassLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem(AUTH_TOKEN_KEY);
    localStorage.removeItem(AUTH_USER_KEY);
    clearSessionPresenceCookie();
    void globalMutate(AUTH_ME_KEY, undefined, { revalidate: false });
    router.replace("/login");
  };

  const handleResetDb = async () => {
    if (!confirm("Réinitialiser toute la base (leads, tags, catégories, campagnes, analyses IA, jobs) ? Les comptes utilisateurs sont conservés. Cette action est irréversible.")) return;
    setResetMsg(null);
    setResetLoading(true);
    try {
      const res = await adminApi.reset();
      setResetMsg({ ok: true, text: res.message ?? "Base réinitialisée." });
      setTimeout(() => window.location.reload(), 1500);
    } catch (e) {
      setResetMsg({ ok: false, text: e instanceof Error ? e.message : "Erreur." });
    } finally {
      setResetLoading(false);
    }
  };

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (!f.type.startsWith("image/")) {
      setAvatarMsg({ ok: false, text: "Choisissez une image (jpg, png, gif, webp)." });
      return;
    }
    if (f.size > 5 * 1024 * 1024) {
      setAvatarMsg({ ok: false, text: "Image trop lourde (max 5 Mo)." });
      return;
    }
    setAvatarFile(f);
    setAvatarMsg(null);
    const reader = new FileReader();
    reader.onload = () => setAvatarPreview(reader.result as string);
    reader.readAsDataURL(f);
  };

  const handleAvatarUpload = async () => {
    if (!avatarFile) return;
    setAvatarMsg(null);
    setAvatarLoading(true);
    try {
      const updated = await authApi.uploadAvatar(avatarFile);
      patchAuthCache(updated);
      setAvatarFile(null);
      setAvatarPreview(null);
      setAvatarMsg({ ok: true, text: "Photo de profil mise à jour." });
    } catch (e) {
      setAvatarMsg({ ok: false, text: e instanceof Error ? e.message : "Erreur lors de l’upload." });
    } finally {
      setAvatarLoading(false);
    }
  };

  const displayAvatarUrl = avatarPreview ?? me?.avatar_url ?? null;
  const isAdmin = isAdminUser(me);
  const isSetter = isSetterRole(me?.role);
  const isCloser = isCloserRole(me?.role);

  if (authError && !me) {
    return (
      <div className="max-w-md rounded-xl border p-6" style={{ background: T.bg2, borderColor: T.b1 }}>
        <p className="font-syne font-bold text-base mb-2" style={{ color: T.t1 }}>
          Session invalide ou expirée
        </p>
        <p className="text-sm" style={{ color: T.t3 }}>
          Impossible de charger votre profil. Reconnectez-vous.
        </p>
        <button
          type="button"
          className="mt-4 text-sm font-semibold underline"
          style={{ color: T.acc }}
          onClick={() => router.push("/login")}
        >
          Aller à la connexion
        </button>
      </div>
    );
  }

  if (authLoading && !me) {
    return (
      <div className="text-sm py-8" style={{ color: T.t3 }}>
        Chargement…
      </div>
    );
  }

  return (
    <div className="max-w-xl flex flex-col gap-5">
      {/* Avatar / résumé compte */}
      <div
        className="rounded-xl border p-5 flex items-center gap-4"
        style={{ background: T.bg2, borderColor: T.b1 }}
      >
        {displayAvatarUrl ? (
          <Image
            src={displayAvatarUrl}
            alt=""
            width={56}
            height={56}
            unoptimized
            className="w-14 h-14 rounded-full object-cover shrink-0 border-2"
            style={{ borderColor: T.acc + "66" }}
          />
        ) : (
          <div
            className="w-14 h-14 rounded-full flex items-center justify-center text-xl font-bold shrink-0 select-none"
            style={{
              background: T.acc + "33",
              border: `2px solid ${T.acc}66`,
              color: T.acc,
            }}
          >
            {initials}
          </div>
        )}
        <div className="flex-1 min-w-0">
          <p className="font-syne font-bold text-base truncate" style={{ color: T.t1 }}>
            {me?.name ?? "—"}
          </p>
          <p className="text-sm truncate mt-0.5" style={{ color: T.t3 }}>
            {me?.email ?? "—"}
          </p>
          <p className="text-[10px] mt-1 font-semibold uppercase tracking-wider" style={{ color: T.acc }}>
            {isAdmin
              ? "Administrateur"
              : isSetterRole(me?.role) && isCloserRole(me?.role)
                ? "Setter & Closer"
                : isSetterRole(me?.role)
                  ? "Setter"
                  : isCloserRole(me?.role)
                    ? "Closer"
                    : "Collaborateur"}
          </p>
        </div>
      </div>

      {/* Bloc combiné setter_closer */}
      {isSetter && isCloser && (
        <div
          className="rounded-xl border px-4 py-4 flex flex-col gap-1.5"
          style={{ borderColor: T.acc + "44", background: T.acc + "0d" }}
        >
          <div className="flex items-center gap-2">
            <span
              className="inline-flex h-2 w-2 rounded-full shrink-0"
              style={{ background: T.acc, boxShadow: `0 0 8px ${T.acc}` }}
              aria-hidden
            />
            <p className="text-[13px] font-bold m-0" style={{ color: T.acc }}>
              Rôle Setter &amp; Closer actif
            </p>
          </div>
          <p className="text-[12px] m-0 leading-relaxed" style={{ color: T.t3 }}>
            Tu combines <strong style={{ color: T.t2 }}>base centrale + classement</strong> et{" "}
            <strong style={{ color: T.t2 }}>pools closer</strong> (même liste globale que les closers pour À closer / attente /
            CRM). Utilise le didacticiel dédié ci-dessous, puis les ateliers setter et closer si tu veux creuser chaque casquette.
          </p>
        </div>
      )}

      {/* Didacticiel combiné — setter_closer uniquement */}
      {isSetterCloserRole(me?.role) && (
        <Section title="Didacticiel — setter &amp; closer (combiné)">
          <p className="text-[12px] leading-relaxed m-0" style={{ color: T.t3 }}>
            Thèmes sur l’espace <strong style={{ color: T.t2 }}>Leads réel</strong> : comment enchaîner les deux logiques (sans
            confondre base personnelle et pool global). Liens vers les deux ateliers mock (setter puis closer) inclus.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setDualTutorialOpen(true)}
              className="rounded-lg px-4 py-2.5 text-sm font-semibold transition-opacity hover:opacity-90"
              style={{ background: T.acc, color: "#0a0a0a" }}
            >
              Ouvrir le parcours combiné
            </button>
          </div>
          <DualTutorialPickerModal open={dualTutorialOpen} onClose={() => setDualTutorialOpen(false)} />
        </Section>
      )}

      {/* Didacticiel interactif — réservé aux setters */}
      {isSetter && (
        <Section title="Didacticiel — utilisation de l’app (setter)">
          <p className="text-[12px] leading-relaxed m-0" style={{ color: T.t3 }}>
            Thèmes <strong style={{ color: T.t2 }}>setter</strong> : navigation, base centrale (badge Disponible, Classer), colonnes
            perso, fiche détail. Mode pas-à-pas sur l’interface réelle (bandeau + panneau). L’atelier A→Z utilise une simulation
            sans données réelles.
          </p>
          <div className="flex flex-wrap gap-2">
            <Link
              href={SETTER_TUTORIAL_LAB_PATH}
              className="inline-flex rounded-lg px-4 py-2.5 text-sm font-semibold border-2 transition-opacity hover:opacity-90"
              style={{ borderColor: T.acc, color: T.acc, background: T.acc + "14" }}
            >
              Atelier A → Z (simulation)
            </Link>
            <button
              type="button"
              onClick={() => setSetterTutorialOpen(true)}
              className="rounded-lg px-4 py-2.5 text-sm font-semibold transition-opacity hover:opacity-90"
              style={{ background: T.acc, color: "#0a0a0a" }}
            >
              Thèmes sur l’espace réel
            </button>
          </div>
          <SetterTutorialPickerModal open={setterTutorialOpen} onClose={() => setSetterTutorialOpen(false)} />
        </Section>
      )}

      {/* Didacticiel interactif — réservé aux closers */}
      {isCloser && (
        <Section title="Didacticiel — utilisation de l’app (closer)">
          <p className="text-[12px] leading-relaxed m-0" style={{ color: T.t3 }}>
            Thèmes <strong style={{ color: T.t2 }}>closer</strong> : pools « À closer » / « Attente closing », attribution, demande
            d’envoi CRM, onglets statut base (RDV, disqualifié), Agenda. L’atelier A→Z reprend tout le flux en mock.
          </p>
          <div className="flex flex-wrap gap-2">
            <Link
              href={CLOSER_TUTORIAL_LAB_PATH}
              className="inline-flex rounded-lg px-4 py-2.5 text-sm font-semibold border-2 transition-opacity hover:opacity-90"
              style={{ borderColor: T.acc, color: T.acc, background: T.acc + "14" }}
            >
              Atelier closer A → Z (simulation)
            </Link>
            <button
              type="button"
              onClick={() => setCloserTutorialOpen(true)}
              className="rounded-lg px-4 py-2.5 text-sm font-semibold transition-opacity hover:opacity-90"
              style={{ background: T.acc, color: "#0a0a0a" }}
            >
              Thèmes sur l’espace réel
            </button>
          </div>
          <CloserTutorialPickerModal open={closerTutorialOpen} onClose={() => setCloserTutorialOpen(false)} />
        </Section>
      )}

      {/* Aperçu base SQLite — réservé aux administrateurs */}
      {isAdmin && (
      <Section title="Stockage des données">
        <p className="text-[12px]" style={{ color: T.t3 }}>
          Aperçu de la base ({dbStats?.engine === "postgresql" ? "PostgreSQL" : "SQLite"}) utilisée par
          l’application. Actualisation automatique toutes les 12&nbsp;s (et au retour sur l’onglet).
        </p>
        {dbStatsLoading && !dbStats && (
          <p className="text-[12px]" style={{ color: T.t3 }}>
            Chargement des statistiques…
          </p>
        )}
        {dbStatsError && (
          <p className="text-[12px] font-medium" style={{ color: T.redText }}>
            {dbStatsError}
          </p>
        )}
        {dbStats && (
          <div className="flex flex-col gap-3">
            <div
              className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[12px]"
              style={{ color: T.t2 }}
            >
              <div className="sm:col-span-2">
                <span style={{ color: T.t3 }}>
                  {dbStats?.engine === "postgresql" ? "Connexion (PostgreSQL)" : "Chemin du fichier (SQLite)"}
                </span>
                <p
                  className="font-mono text-[11px] mt-0.5 break-all leading-relaxed"
                  title={dbStats.db_path ?? ""}
                >
                  {dbStats.db_path ?? "—"}
                </p>
              </div>
              <div>
                <span style={{ color: T.t3 }}>Taille sur disque</span>
                <p className="font-medium mt-0.5" style={{ color: T.t1 }}>
                  {formatBytes(dbStats.db_size_bytes)}
                </p>
              </div>
              <div>
                <span style={{ color: T.t3 }}>
                  {dbStats?.engine === "postgresql" ? "PostgreSQL" : "SQLite"}
                </span>
                <p className="mt-0.5">{dbStats.sqlite_version ?? "—"}</p>
              </div>
              <div>
                <span style={{ color: T.t3 }}>Intégrité</span>
                <p
                  className="mt-0.5 font-medium"
                  style={{ color: dbStats.integrity === "ok" ? T.greenText : T.orangeText }}
                >
                  {dbStats.integrity ?? "—"}
                </p>
              </div>
              <div className="sm:col-span-2">
                <span style={{ color: T.t3 }}>Dernière mesure (UTC)</span>
                <p className="font-mono text-[11px] mt-0.5">
                  {new Date(dbStats.updated_at).toLocaleString("fr-FR", { timeZone: "UTC" })} UTC
                </p>
              </div>
            </div>
            <div
              className="rounded-lg border overflow-hidden"
              style={{ borderColor: T.b2, background: T.bg3 }}
            >
              <div
                className="px-3 py-2 flex justify-between text-[10.5px] font-bold uppercase tracking-[0.08em]"
                style={{ borderBottom: `1px solid ${T.b2}`, color: T.t3 }}
              >
                <span>Table</span>
                <span>Lignes</span>
              </div>
              <div className="max-h-[220px] overflow-y-auto">
                {dbStats.tables.map((t: DatabaseTableStats) => (
                  <div
                    key={t.name}
                    className="px-3 py-1.5 flex justify-between text-[12px] border-b last:border-b-0 font-mono"
                    style={{ borderColor: T.b2 + "88", color: T.t1 }}
                  >
                    <span className="truncate pr-2" title={t.name}>
                      {t.name}
                    </span>
                    <span style={{ color: T.t2 }}>{t.rows.toLocaleString("fr-FR")}</span>
                  </div>
                ))}
              </div>
              <div
                className="px-3 py-2 flex justify-between text-[12px] font-semibold"
                style={{ borderTop: `1px solid ${T.b2}`, color: T.t1 }}
              >
                <span>Total (somme des tables)</span>
                <span>{dbStats.total_rows.toLocaleString("fr-FR")}</span>
              </div>
            </div>
          </div>
        )}
      </Section>
      )}

      {/* Photo de profil */}
      <Section title="Photo de profil">
        <p className="text-[12px]" style={{ color: T.t3 }}>
          JPG, PNG, GIF ou WebP. Taille max. 5 Mo.
        </p>
        <div className="flex flex-wrap items-end gap-4">
          <label className="cursor-pointer">
            <span
              className="inline-block rounded-lg border px-4 py-2 text-sm font-medium transition-opacity hover:opacity-90"
              style={{ borderColor: T.b2, color: T.t2 }}
            >
              Choisir un fichier
            </span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/gif,image/webp"
              className="sr-only"
              onChange={handleAvatarChange}
            />
          </label>
          {avatarFile && (
            <button
              type="button"
              onClick={handleAvatarUpload}
              disabled={avatarLoading}
              className="rounded-lg px-4 py-2 text-sm font-semibold transition-opacity hover:opacity-90 disabled:opacity-50"
              style={{ background: T.acc, color: "#0a0a0a" }}
            >
              {avatarLoading ? "Envoi…" : "Enregistrer la photo"}
            </button>
          )}
          {avatarFile && (
            <button
              type="button"
              onClick={() => { setAvatarFile(null); setAvatarPreview(null); setAvatarMsg(null); }}
              className="text-sm underline"
              style={{ color: T.t3 }}
            >
              Annuler
            </button>
          )}
        </div>
        {avatarMsg && (
          <p className="text-[12px] font-medium" style={{ color: avatarMsg.ok ? T.greenText : T.redText }}>
            {avatarMsg.ok ? "✓ " : "✕ "}{avatarMsg.text}
          </p>
        )}
      </Section>

      {/* Profil */}
      <Section title="Informations du profil">
        <Field
          label="Nom affiché"
          value={name}
          onChange={setName}
          placeholder="Votre nom"
          autoComplete="name"
        />
        <Field
          label="Adresse email"
          type="email"
          value={email}
          onChange={setEmail}
          placeholder="vous@exemple.fr"
          autoComplete="email"
        />
        {profileMsg && (
          <p className="text-[12px] font-medium" style={{ color: profileMsg.ok ? T.greenText : T.redText }}>
            {profileMsg.ok ? "✓ " : "✕ "}{profileMsg.text}
          </p>
        )}
        <button
          type="button"
          onClick={handleSaveProfile}
          disabled={profileLoading || (name === me?.name && email === me?.email)}
          className="self-start rounded-lg px-4 py-2 text-sm font-semibold transition-opacity hover:opacity-90 disabled:opacity-40"
          style={{ background: T.acc, color: "#0a0a0a" }}
        >
          {profileLoading ? "Enregistrement…" : "Enregistrer"}
        </button>
      </Section>

      {/* Mot de passe */}
      <Section title="Changer le mot de passe">
        <Field
          label="Mot de passe actuel"
          type="password"
          value={curPass}
          onChange={setCurPass}
          autoComplete="current-password"
        />
        <Field
          label="Nouveau mot de passe"
          type="password"
          value={newPass}
          onChange={setNewPass}
          hint="6 à 64 caractères."
          autoComplete="new-password"
        />
        <Field
          label="Confirmer le nouveau mot de passe"
          type="password"
          value={newPass2}
          onChange={setNewPass2}
          autoComplete="new-password"
        />
        {passMsg && (
          <p className="text-[12px] font-medium" style={{ color: passMsg.ok ? T.greenText : T.redText }}>
            {passMsg.ok ? "✓ " : "✕ "}{passMsg.text}
          </p>
        )}
        <button
          type="button"
          onClick={handleChangePassword}
          disabled={passLoading || !curPass || !newPass || !newPass2}
          className="self-start rounded-lg px-4 py-2 text-sm font-semibold transition-opacity hover:opacity-90 disabled:opacity-40"
          style={{ background: T.bg4, color: T.t1, border: `1px solid ${T.b3}` }}
        >
          {passLoading ? "Modification…" : "Modifier le mot de passe"}
        </button>
      </Section>

      {/* Réinitialiser la base (admin uniquement) */}
      {isAdmin && (
        <Section title="Réinitialiser les données">
          <p className="text-[12px]" style={{ color: T.t3 }}>
            Supprime tous les leads, tags, catégories, campagnes, analyses IA et jobs de scraping. Les comptes utilisateurs ne sont pas affectés.
          </p>
          {resetMsg && (
            <p className="text-[12px] font-medium" style={{ color: resetMsg.ok ? T.greenText : T.redText }}>
              {resetMsg.ok ? "✓ " : "✕ "}{resetMsg.text}
            </p>
          )}
          <button
            type="button"
            onClick={handleResetDb}
            disabled={resetLoading}
            className="self-start rounded-lg px-4 py-2 text-sm font-semibold transition-opacity hover:opacity-90 disabled:opacity-50 border"
            style={{ borderColor: T.orangeText + "66", color: T.orangeText }}
          >
            {resetLoading ? "Réinitialisation…" : "Réinitialiser la base"}
          </button>
        </Section>
      )}

      {/* Zone danger */}
      <Section title="Session">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium" style={{ color: T.t1 }}>Se déconnecter</p>
            <p className="text-[11px] mt-0.5" style={{ color: T.t3 }}>Supprime le token de session local.</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm border transition-opacity hover:opacity-90"
            style={{ borderColor: T.redText + "55", color: T.redText }}
          >
            {Icons.logout}
            Déconnexion
          </button>
        </div>
      </Section>
    </div>
  );
}
