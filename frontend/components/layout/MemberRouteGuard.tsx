"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AUTH_USER_KEY } from "@/lib/api";
import { isAdminRole } from "@/lib/user-role";
import { useAuthMe } from "@/hooks/useAuthMe";

function memberMayAccess(pathname: string): boolean {
  if (pathname === "/") return true;
  if (pathname === "/tasks" || pathname.startsWith("/tasks/")) return true;
  if (pathname === "/member/leads" || pathname.startsWith("/member/leads/")) return true;
  if (pathname === "/member/agenda" || pathname.startsWith("/member/agenda/")) return true;
  if (pathname === "/member/tutorial-lab" || pathname === "/member/tutorial-lab-closer") return true;
  if (pathname === "/settings" || pathname.startsWith("/settings/")) return true;
  return false;
}

function isMemberOnlyZone(pathname: string): boolean {
  return (
    pathname === "/member/leads" ||
    pathname.startsWith("/member/leads/") ||
    pathname === "/member/agenda" ||
    pathname.startsWith("/member/agenda/")
  );
}

function adminRedirectTarget(pathname: string, search: string): string {
  if (pathname === "/member/leads") {
    return `/leads${search || ""}`;
  }
  const detail = /^\/member\/leads\/(\d+)/.exec(pathname);
  if (detail) {
    return `/leads/${detail[1]}`;
  }
  if (pathname === "/member/agenda" || pathname.startsWith("/member/agenda/")) {
    return "/";
  }
  return "/";
}

export default function MemberRouteGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [memberZoneReady, setMemberZoneReady] = useState(!isMemberOnlyZone(pathname));
  const redirectedRef = useRef(false);
  const { data: me, error, isLoading } = useAuthMe();

  useEffect(() => {
    redirectedRef.current = false;
    if (pathname === "/login") {
      setMemberZoneReady(true);
      return;
    }

    if (!isMemberOnlyZone(pathname)) {
      setMemberZoneReady(true);
    } else {
      setMemberZoneReady(false);
    }
  }, [pathname]);

  useEffect(() => {
    if (pathname === "/login") return;

    if (!isMemberOnlyZone(pathname)) {
      setMemberZoneReady(true);
      return;
    }

    const search = typeof window !== "undefined" ? window.location.search : "";

    const redirectAdminOutOfMemberZone = (role: string | undefined): boolean => {
      if (!isAdminRole(role) || !isMemberOnlyZone(pathname)) return false;
      if (redirectedRef.current) return true;
      redirectedRef.current = true;
      router.replace(adminRedirectTarget(pathname, search));
      return true;
    };

    const redirectMemberOffAdminRoutes = (role: string | undefined) => {
      if (isAdminRole(role)) return;
      if (!memberMayAccess(pathname)) {
        router.replace("/");
      }
    };

    try {
      const raw = localStorage.getItem(AUTH_USER_KEY);
      if (raw && isMemberOnlyZone(pathname)) {
        const u = JSON.parse(raw) as { role?: string };
        if (isAdminRole(u.role)) {
          redirectAdminOutOfMemberZone(u.role ?? undefined);
          return;
        }
      }
    } catch {
      /* ignore */
    }

    if (isLoading && !me) return;

    if (error || !me) {
      if (isMemberOnlyZone(pathname)) {
        setMemberZoneReady(true);
      }
      return;
    }

    localStorage.setItem(AUTH_USER_KEY, JSON.stringify(me));
    window.dispatchEvent(new CustomEvent("user-updated"));
    if (redirectAdminOutOfMemberZone(me.role)) {
      return;
    }
    redirectMemberOffAdminRoutes(me.role);
    if (isMemberOnlyZone(pathname)) {
      setMemberZoneReady(true);
    }
  }, [pathname, router, me, error, isLoading]);

  if (pathname === "/login") {
    return <>{children}</>;
  }

  if (isMemberOnlyZone(pathname) && !memberZoneReady) {
    return (
      <div className="flex h-screen items-center justify-center text-sm" style={{ color: "#9ca3af" }}>
        Vérification des droits…
      </div>
    );
  }

  return <>{children}</>;
}
