"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { T, APP_SHELL_HEADER_MIN_H } from "@/lib/theme";
import { M } from "@/lib/member-theme";
import { Icons } from "@/components/ui/icons";
import { cn } from "@/lib/utils";
import { isAdminRole, isCloserRole, isSetterRole } from "@/lib/user-role";
import { mutate } from "swr";
import { AUTH_TOKEN_KEY, AUTH_USER_KEY } from "@/lib/api";
import { clearSessionPresenceCookie } from "@/lib/session-presence";
import { AUTH_ME_KEY, useAuthMe } from "@/hooks/useAuthMe";
import type { AuthUser } from "@/lib/api";
import { useMemberClassementCounts } from "@/hooks/useMemberClassementCounts";
import { NAV_ADMIN, NAV_MEMBER } from "@/components/layout/sidebar/sidebar-nav-config";
import { MemberClassementNav } from "@/components/layout/sidebar/MemberClassementNav";
import { AdminSidebarPanels } from "@/components/layout/sidebar/AdminSidebarPanels";

interface SidebarProps {
  isOpen?: boolean;
  onClose?: () => void;
}

export default function Sidebar({ isOpen = false, onClose }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [user, setUser] = useState<AuthUser | null>(null);
  const { data: meFromServer } = useAuthMe();
  const { data: classementCounts } = useMemberClassementCounts();

  const loadUser = () => {
    try {
      const raw = localStorage.getItem(AUTH_USER_KEY);
      if (raw) setUser(JSON.parse(raw) as AuthUser);
    } catch {}
  };

  useEffect(() => {
    loadUser();
    const onUserUpdated = () => loadUser();
    window.addEventListener("user-updated", onUserUpdated);
    return () => window.removeEventListener("user-updated", onUserUpdated);
  }, []);

  useEffect(() => {
    if (!meFromServer) return;
    setUser(meFromServer);
    localStorage.setItem(AUTH_USER_KEY, JSON.stringify(meFromServer));
  }, [meFromServer]);

  const handleLogout = () => {
    localStorage.removeItem(AUTH_TOKEN_KEY);
    localStorage.removeItem(AUTH_USER_KEY);
    clearSessionPresenceCookie();
    void mutate(AUTH_ME_KEY, undefined, { revalidate: false });
    router.replace("/login");
    router.refresh();
  };

  const initials = user?.name
    ? user.name
        .split(" ")
        .map((w) => w[0])
        .join("")
        .toUpperCase()
        .slice(0, 2)
    : "??";

  const isAdmin = isAdminRole(user?.role);
  const isPureCloser = isCloserRole(user?.role) && !isSetterRole(user?.role);
  const navItems = isAdmin
    ? NAV_ADMIN
    : isPureCloser
      ? NAV_MEMBER.filter((item) => item.href !== "/member/leads")
      : NAV_MEMBER;
  const shellBg = isAdmin ? T.bg1 : M.surface;
  const shellBorder = isAdmin ? T.b1 : M.borderSubtle;
  const textMain = isAdmin ? T.t1 : M.textPrimary;
  const textSub = isAdmin ? T.t3 : M.textMuted;
  const navActiveBg = isAdmin ? T.bg3 : M.elevated;
  const navIdle = isAdmin ? T.t2 : M.textSecondary;
  const brandAcc = isAdmin ? T.acc : M.acc;

  return (
    <aside
      className={cn(
        "md:relative md:translate-x-0 md:flex md:shrink-0",
        isAdmin ? "md:w-[210px]" : "md:w-56",
        "fixed inset-y-0 left-0 z-50 w-[260px] flex flex-col",
        "transition-transform duration-200 ease-in-out",
        isOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0",
        "border-r",
      )}
      style={{ background: shellBg, borderColor: isAdmin ? shellBorder : M.split }}
    >
      <div
        className={cn("px-[18px] border-b flex items-center justify-between", APP_SHELL_HEADER_MIN_H)}
        style={{ borderColor: isAdmin ? shellBorder : M.split }}
      >
        <Link href="/" className="block" onClick={onClose}>
          <div
            className="font-syne font-extrabold text-[15px] tracking-[0.08em] uppercase"
            style={{ color: textMain }}
          >
            Lead<span style={{ color: brandAcc }}>Nexus</span>
          </div>
          <div
            className="text-[9.5px] mt-0.5 tracking-[0.12em] uppercase"
            style={{ color: textSub }}
          >
            {isAdmin ? "Lead Intelligence" : "Espace collaborateur"}
          </div>
        </Link>
        <button
          type="button"
          onClick={onClose}
          className="md:hidden p-1.5 rounded opacity-50 hover:opacity-100 transition-opacity"
          style={{ color: T.t2 }}
          aria-label="Fermer le menu"
        >
          <svg width={16} height={16} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
        </button>
      </div>

      <nav
        className={cn("py-3 px-2 flex flex-col min-h-0", isAdmin ? "flex-1" : "shrink-0")}
        aria-label="Navigation principale"
      >
        {!isAdmin ? (
          <div
            className="text-[10px] font-semibold uppercase tracking-[0.12em] px-3 mb-2"
            style={{ color: M.textMuted }}
          >
            Accès rapides
          </div>
        ) : null}
        <div className={cn("space-y-1", !isAdmin && "px-1")}>
          {navItems.map((item) => {
            let isActive =
              item.href === "/"
                ? pathname === "/"
                : pathname === item.href || pathname.startsWith(item.href + "/");
            if (!isAdmin && item.href === "/member/leads") {
              const f = searchParams.get("filtre");
              isActive =
                (pathname === "/member/leads" || pathname.startsWith("/member/leads/")) && !f;
            }
            const navBtn = !isAdmin;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                className={cn(
                  "flex items-center gap-2.5 w-full text-left text-[13px] transition-all duration-200",
                  navBtn ? "py-2.5 px-3 rounded-xl" : "py-2 px-2.5 rounded-md border-l-2",
                  isActive ? "font-semibold" : "font-normal",
                )}
                style={
                  navBtn
                    ? {
                        background: isActive ? navActiveBg : "transparent",
                        color: isActive ? textMain : navIdle,
                        boxShadow: isActive ? `inset 0 0 0 1px ${M.borderSubtle}` : undefined,
                        transition: M.transition,
                      }
                    : {
                        background: isActive ? navActiveBg : "transparent",
                        color: isActive ? textMain : navIdle,
                        borderLeftColor: isActive ? brandAcc : "transparent",
                        transition: M.transition,
                      }
                }
              >
                <span style={{ color: isActive ? brandAcc : M.textMuted, display: "flex" }}>{item.icon}</span>
                <span className="flex-1">{item.label}</span>
                {!isAdmin && item.label === "Leads" && (classementCounts?.non_contacte ?? 0) > 0 ? (
                  <span className="notif-dot shrink-0" />
                ) : null}
              </Link>
            );
          })}
        </div>

        {isAdmin && <AdminSidebarPanels onClose={onClose} user={user} />}
      </nav>

      {!isAdmin ? <MemberClassementNav onClose={onClose} userRole={user?.role} /> : null}

      <div
        className="px-2.5 py-2 border-t flex items-center gap-1.5 shrink-0"
        style={{ borderColor: isAdmin ? shellBorder : M.split }}
      >
        <Link
          href="/settings"
          className={cn(
            "flex items-center gap-2 flex-1 min-w-0 rounded-lg px-1.5 py-1.5 -mx-0.5 transition-colors group",
          )}
          style={!isAdmin ? { background: M.elevated } : undefined}
        >
          {user?.avatar_url ? (
            <Image
              src={user.avatar_url}
              alt=""
              width={24}
              height={24}
              unoptimized
              className="w-6 h-6 rounded-full object-cover shrink-0 border"
              style={{ borderColor: pathname === "/settings" ? brandAcc : brandAcc + "66" }}
            />
          ) : (
            <div
              className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 select-none leading-none transition-colors"
              style={{
                background: pathname === "/settings" ? brandAcc + "55" : brandAcc + "33",
                border: `1px solid ${pathname === "/settings" ? brandAcc : brandAcc + "66"}`,
                color: brandAcc,
              }}
            >
              {initials}
            </div>
          )}
          <div className="flex-1 min-w-0">
            <div
              className="text-[11px] leading-tight font-semibold truncate transition-colors group-hover:opacity-90"
              style={{ color: pathname === "/settings" ? brandAcc : textMain }}
            >
              {user?.name ?? "Utilisateur"}
            </div>
            <div className="text-[9px] leading-tight truncate mt-px" style={{ color: textSub }}>
              {user?.email ?? "—"}
            </div>
            <div
              className="text-[8px] mt-0.5 font-semibold uppercase tracking-[0.08em] leading-none"
              style={{ color: brandAcc + "cc" }}
            >
              {isAdminRole(user?.role)
                ? "Administrateur"
                : isSetterRole(user?.role) && isCloserRole(user?.role)
                  ? "Setter & Closer"
                  : isSetterRole(user?.role)
                    ? "Setter"
                    : isCloserRole(user?.role)
                      ? "Closer"
                      : "Collaborateur"}
            </div>
          </div>
          {!isAdmin ? (
            <span className="shrink-0 opacity-50" style={{ color: M.textMuted }}>
              {Icons.chevronRight}
            </span>
          ) : null}
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          title="Se déconnecter"
          className="p-1.5 rounded flex items-center justify-center transition-all hover:opacity-100 opacity-40 hover:text-red-400 shrink-0"
          style={{ color: T.t2 }}
          aria-label="Déconnexion"
        >
          {Icons.logout}
        </button>
      </div>
    </aside>
  );
}
