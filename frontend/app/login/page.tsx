"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { mutate } from "swr";
import { authApi, AUTH_TOKEN_KEY, AUTH_USER_KEY } from "@/lib/api";
import { setSessionPresenceCookie } from "@/lib/session-presence";
import { AUTH_ME_KEY } from "@/hooks/useAuthMe";
import { T } from "@/lib/theme";
import { M } from "@/lib/member-theme";
import Button from "@/components/ui/Button";

function Field({
  type,
  label,
  autoComplete,
  value,
  onChange,
  icon,
}: {
  type: string;
  label: string;
  autoComplete: string;
  value: string;
  onChange: (v: string) => void;
  icon: "email" | "lock";
}) {
  const [focused, setFocused] = useState(false);
  const stroke = focused ? M.acc : M.textMuted;
  const icons = {
    email: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="1.75" strokeLinecap="round">
        <rect x="2" y="4" width="20" height="16" rx="2" />
        <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
      </svg>
    ),
    lock: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="1.75" strokeLinecap="round">
        <rect x="3" y="11" width="18" height="11" rx="2" />
        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
      </svg>
    ),
  };
  return (
    <label className="block w-full">
      <span
        className="block text-[11px] font-semibold uppercase tracking-wide mb-1.5"
        style={{ color: M.textMuted }}
      >
        {label}
      </span>
      <div
        className="flex items-center gap-3 rounded-xl border px-3.5 py-2.5 transition-colors"
        style={{
          background: M.elevated,
          borderColor: focused ? `${M.acc}55` : M.borderSubtle,
          boxShadow: focused ? `0 0 0 1px ${M.acc}22` : "none",
        }}
      >
        <span className="shrink-0 opacity-90" aria-hidden>
          {icons[icon]}
        </span>
        <input
          type={type}
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          className="min-w-0 flex-1 bg-transparent border-none outline-none text-[14px]"
          style={{
            color: M.textPrimary,
            fontFamily: "var(--font-dm-sans), system-ui, sans-serif",
          }}
        />
      </div>
    </label>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const [lEmail, setLEmail] = useState("");
  const [lPass, setLPass] = useState("");
  const [lLoading, setLLoading] = useState(false);
  const [lError, setLError] = useState("");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const t = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(t);
  }, []);

  /** JWT en localStorage sans cookie (migration / onglet) : pose le cookie puis entrée app. */
  useEffect(() => {
    const token = localStorage.getItem(AUTH_TOKEN_KEY);
    if (!token) return;
    setSessionPresenceCookie();
    router.replace("/");
    router.refresh();
  }, [router]);

  const handleLogin = async () => {
    setLError("");
    setLLoading(true);
    try {
      const res = await authApi.login(lEmail, lPass);
      localStorage.setItem(AUTH_TOKEN_KEY, res.access_token);
      localStorage.setItem(AUTH_USER_KEY, JSON.stringify(res.user));
      setSessionPresenceCookie();
      await mutate(AUTH_ME_KEY, res.user, { revalidate: true });
      router.push("/");
      router.refresh();
    } catch (e) {
      setLError(e instanceof Error ? e.message : "Erreur de connexion");
    } finally {
      setLLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen w-full flex flex-col md:flex-row"
      style={{ background: T.bg0 }}
    >
      {/* Panneau marque — même esprit que le shell (sidebar / topbar) */}
      <aside
        className="relative flex flex-col justify-between md:w-[min(44%,520px)] md:min-h-screen shrink-0 px-8 py-10 md:px-12 md:py-14 border-b md:border-b-0 md:border-r"
        style={{
          background: `linear-gradient(165deg, ${M.canvas} 0%, ${T.bg0} 55%, ${T.bg0} 100%)`,
          borderColor: M.split,
        }}
      >
        <div
          className={`max-w-md transition-opacity duration-500 ${mounted ? "opacity-100" : "opacity-0"}`}
          style={{ transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)" }}
        >
          <p
            className="font-bold text-2xl md:text-3xl tracking-tight"
            style={{ color: T.t1, fontFamily: "var(--font-syne), system-ui, sans-serif" }}
          >
            LeadNexus
          </p>
          <p className="mt-2 text-[13px] md:text-[14px] leading-relaxed" style={{ color: M.textSecondary }}>
            Pilotage des leads, classement et équipe — même interface que le reste de l’app.
          </p>
        </div>
        <p className="hidden md:block text-[11px] mt-12 max-w-sm leading-relaxed" style={{ color: M.textMuted }}>
          L’inscription publique est désactivée. Les comptes sont créés par un administrateur.
        </p>
      </aside>

      {/* Formulaire */}
      <main className="flex flex-1 flex-col items-center justify-center px-5 py-10 md:py-14 md:pl-10 md:pr-12 lg:pl-16">
        <div
          className={`w-full max-w-[420px] transition-all duration-500 ${
            mounted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-2"
          }`}
          style={{ transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)" }}
        >
          <div
            className="rounded-[14px] border p-7 md:p-8"
            style={{
              background: M.surface,
              borderColor: M.split,
              boxShadow: M.cardShadow,
            }}
          >
            <h1
              className="text-xl md:text-[22px] font-bold tracking-tight m-0"
              style={{ color: M.textPrimary, fontFamily: "var(--font-syne), system-ui, sans-serif" }}
            >
              Connexion
            </h1>
            <p className="text-[13px] mt-1.5 mb-7 m-0" style={{ color: M.textSecondary }}>
              Identifiants fournis par votre organisation.
            </p>

            <form
              className="flex flex-col gap-5"
              onSubmit={(e) => {
                e.preventDefault();
                if (!lLoading) void handleLogin();
              }}
            >
              <Field
                type="email"
                label="E-mail"
                autoComplete="email"
                icon="email"
                value={lEmail}
                onChange={setLEmail}
              />
              <Field
                type="password"
                label="Mot de passe"
                autoComplete="current-password"
                icon="lock"
                value={lPass}
                onChange={setLPass}
              />

              {lError ? (
                <p className="text-[13px] m-0 rounded-lg px-3 py-2 border" style={{ color: T.redText, borderColor: T.red, background: T.redBg }}>
                  {lError}
                </p>
              ) : null}

              <div className="pt-1">
                <Button
                  type="submit"
                  theme="member"
                  variant="primary"
                  size="lg"
                  loading={lLoading}
                  className="w-full justify-center"
                >
                  Se connecter
                </Button>
              </div>
            </form>

            <p className="text-[11px] mt-6 mb-0 leading-relaxed" style={{ color: M.textMuted }}>
              Mot de passe perdu ou besoin d’un accès ?{" "}
              <span style={{ color: M.textSecondary }}>Contactez un administrateur LeadNexus.</span>
            </p>
          </div>

          <p className="md:hidden text-center text-[11px] mt-6 px-2" style={{ color: M.textMuted }}>
            Inscription désactivée — comptes créés par un administrateur.
          </p>
        </div>
      </main>
    </div>
  );
}
