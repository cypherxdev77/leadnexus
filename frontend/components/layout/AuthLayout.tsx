"use client";

import { useState, useEffect, Suspense } from "react";
import { usePathname, useRouter } from "next/navigation";
import Sidebar from "@/components/layout/Sidebar";
import PageTopbar from "@/components/layout/PageTopbar";
import MemberRouteGuard from "@/components/layout/MemberRouteGuard";
import MemberOnboarding from "@/components/onboarding/MemberOnboarding";
import AdminOnboarding from "@/components/onboarding/AdminOnboarding";
import MemberWorkspaceRoot from "@/components/layout/MemberWorkspaceRoot";
import MemberMain from "@/components/layout/MemberMain";
import { AUTH_TOKEN_KEY } from "@/lib/api";
import { T } from "@/lib/theme";

function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(AUTH_TOKEN_KEY);
}

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    setSidebarOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mounted) return;
    const token = getToken();
    if (pathname === "/login" && token) {
      router.replace("/");
      return;
    }
    if (pathname !== "/login" && !token) {
      router.replace("/login");
    }
  }, [mounted, pathname, router]);

  if (!mounted) {
    return (
      <div className="flex h-screen items-center justify-center" style={{ background: T.bg0 }}>
        <div className="text-sm" style={{ color: T.t2 }}>
          Chargement…
        </div>
      </div>
    );
  }

  if (pathname === "/login") return <>{children}</>;
  const token = getToken();
  if (!token) return null;

  return (
    <MemberRouteGuard>
    <MemberWorkspaceRoot>
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 md:hidden"
          style={{ background: "rgba(0,0,0,0.6)" }}
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <Suspense
        fallback={
          <aside
            className="md:relative md:translate-x-0 md:flex md:w-[210px] md:shrink-0 hidden md:block border-r"
            style={{ background: T.bg1, borderColor: T.b1 }}
            aria-hidden
          />
        }
      >
        <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      </Suspense>

      <div className="flex flex-col flex-1 overflow-hidden min-w-0">
        <PageTopbar onMenuClick={() => setSidebarOpen((v) => !v)} />
        <MemberMain>{children}</MemberMain>
      </div>
    </MemberWorkspaceRoot>
    <MemberOnboarding />
    <AdminOnboarding />
    </MemberRouteGuard>
  );
}
