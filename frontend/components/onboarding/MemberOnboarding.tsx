"use client";

import { useEffect, useState } from "react";
import { authApi, AUTH_USER_KEY, tasksApi } from "@/lib/api";
import { isWorkspaceMemberRole, isSetterRole, isCloserRole } from "@/lib/user-role";
import { T } from "@/lib/theme";

type OnboardingRole = "setter" | "closer" | "setter_closer" | "member";

function getSteps(role: OnboardingRole) {
  if (role === "setter") {
    return [
      {
        title: "Bienvenue sur LeadNexus — rôle Setter",
        body: "Ton espace de travail principal est l'onglet Leads. Tu pars de la Base centrale pour explorer les prospects, les classer dans ton pipeline et préparer les deals pour les closers.",
      },
      {
        title: "Base centrale → classement",
        body: "Depuis la Base centrale, clique sur un prospect et utilise « Classer » pour l'ajouter à ton pipeline personnel (Non contacté, À closer, À recontacter…). Une fois classé, il apparaît dans l'onglet correspondant.",
      },
      {
        title: "Scripts & actions sur la fiche",
        body: "Sur chaque fiche, tu as accès aux scripts de vente centrés création de site (accroches par secteur), un bouton Remettre en base (si le prospect ne t'est plus utile) et toutes les infos de contact — le tout sans quitter la page.",
      },
    ];
  }
  if (role === "closer") {
    return [
      {
        title: "Bienvenue sur LeadNexus — rôle Closer",
        body: "Tu travailles depuis le pool À closer : les fiches qualifiées par les setters t'attendent ici. Pas d'accès à la base centrale — ton énergie va au closing.",
      },
      {
        title: "Prendre en charge & closer",
        body: "Ouvre une fiche du pool, consulte les notes du setter et l'urgence, puis clique « Prendre en charge ». La fiche sort du pool partagé et devient la tienne jusqu'au RDV ou à la disqualification.",
      },
      {
        title: "Déléguer si tu es débordé",
        body: "Si tu as trop de leads actifs, utilise « Déléguer au closing » sur une fiche : elle rejoint le pool Attente closing où un autre closer peut la reprendre. L'historique et les notes setter restent visibles.",
      },
    ];
  }
  if (role === "setter_closer") {
    return [
      {
        title: "Bienvenue — tu es Setter & Closer",
        body: "Tu as accès aux deux workflows : la Base centrale pour qualifier et classer des prospects (setter), ET le pool À closer pour prendre en charge et fermer les deals (closer).",
      },
      {
        title: "Deux pipelines, une interface",
        body: "Les onglets Setter (Base centrale, Non contacté, À closer…) et Closer (À closer partagé, RDV posé, Disqualifié, Attente closing) sont tous disponibles depuis ton espace Leads.",
      },
      {
        title: "Scripts, scripts, scripts",
        body: "Sur chaque fiche, la section Scripts propose des accroches site web adaptées au secteur. Choisis ton hook avant l'appel — en mode setter comme en mode closer.",
      },
    ];
  }
  // generic workspace member
  return [
    {
      title: "Bienvenue sur LeadNexus",
      body: "Tableau de bord pour la vue d'ensemble, Tâches pour ton Kanban personnel, et Leads pour ton pipeline commercial.",
    },
    {
      title: "Ton Kanban personnel",
      body: "Les colonnes « À faire », « En cours » et « Terminées » reprennent la logique d'un pipeline. Déplace les cartes pour faire avancer tes sujets.",
    },
    {
      title: "Créer et prioriser",
      body: "Utilise « Nouvelle tâche » pour ajouter une carte. Tu peux indiquer une priorité et une échéance.",
    },
  ];
}

export default function MemberOnboarding() {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [role, setRole] = useState<OnboardingRole>("member");

  useEffect(() => {
    authApi
      .me()
      .then((u) => {
        localStorage.setItem(AUTH_USER_KEY, JSON.stringify(u));
        if (isWorkspaceMemberRole(u.role) && !u.onboarding_completed) {
          const isSetter = isSetterRole(u.role);
          const isCloser = isCloserRole(u.role);
          if (isSetter && isCloser) setRole("setter_closer");
          else if (isSetter) setRole("setter");
          else if (isCloser) setRole("closer");
          else setRole("member");
          setOpen(true);
        } else {
          setOpen(false);
        }
      })
      .catch(() => setOpen(false));
  }, []);

  const steps = getSteps(role);

  const finish = async (withSample: boolean) => {
    setLoading(true);
    try {
      if (withSample && role === "member") {
        await tasksApi.create({
          title: "Créer une filiale Nexus Media",
          description:
            "Exemple de carte : média / réseaux / landing, contenu quotidien sur l'IA, agent pour la production — adaptez ou supprimez cette tâche.",
          column: "todo",
          priority: "normal",
          tags: ["Exemple"],
        });
      }
      const updated = await authApi.updateMe({ onboarding_completed: true });
      localStorage.setItem(AUTH_USER_KEY, JSON.stringify(updated));
      window.dispatchEvent(new CustomEvent("user-updated"));
      setOpen(false);
    } catch (e) {
      alert(e instanceof Error ? e.message : "Erreur");
    } finally {
      setLoading(false);
    }
  };

  if (!open) return null;

  const isLast = step >= steps.length - 1;
  const content = steps[step];

  const roleLabel =
    role === "setter"
      ? "Setter"
      : role === "closer"
        ? "Closer"
        : role === "setter_closer"
          ? "Setter & Closer"
          : null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.75)" }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="onb-title"
    >
      <div
        className="w-full max-w-md rounded-xl border p-6 flex flex-col gap-4 shadow-xl"
        style={{ background: T.bg2, borderColor: T.b1 }}
      >
        {roleLabel && (
          <div
            className="inline-flex self-start items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider"
            style={{ background: T.acc + "20", color: T.acc }}
          >
            <span
              className="inline-flex h-1.5 w-1.5 rounded-full"
              style={{ background: T.acc, boxShadow: `0 0 6px ${T.acc}` }}
              aria-hidden
            />
            {roleLabel}
          </div>
        )}
        <div className="flex gap-1.5">
          {steps.map((_, i) => (
            <div
              key={i}
              className="h-1 flex-1 rounded-full transition-colors"
              style={{ background: i <= step ? T.acc : T.b2 }}
            />
          ))}
        </div>
        <h2 id="onb-title" className="font-syne font-bold text-lg" style={{ color: T.t1 }}>
          {content.title}
        </h2>
        <p className="text-sm leading-relaxed" style={{ color: T.t2 }}>
          {content.body}
        </p>
        <div className="flex flex-wrap gap-2 justify-end pt-2">
          {!isLast && (
            <button
              type="button"
              className="text-sm font-semibold px-3 py-2 rounded-lg"
              style={{ color: T.t3 }}
              onClick={() => setStep((s) => s + 1)}
            >
              Suivant
            </button>
          )}
          {isLast && (
            <>
              {role === "member" && (
                <button
                  type="button"
                  className="text-sm font-semibold px-3 py-2 rounded-lg border"
                  style={{ borderColor: T.b2, color: T.t2 }}
                  disabled={loading}
                  onClick={() => finish(true)}
                >
                  Terminer + exemple
                </button>
              )}
              <button
                type="button"
                className="text-sm font-semibold px-4 py-2 rounded-lg"
                style={{ background: T.acc, color: "#0a0a0a" }}
                disabled={loading}
                onClick={() => finish(false)}
              >
                {loading
                  ? "…"
                  : role === "setter" || role === "closer" || role === "setter_closer"
                    ? "Aller sur les Leads"
                    : "Terminer"}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
