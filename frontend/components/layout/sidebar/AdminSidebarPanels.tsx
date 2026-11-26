"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import useSWR from "swr";
import { T } from "@/lib/theme";
import { Icons } from "@/components/ui/icons";
import { cn } from "@/lib/utils";
import { isAdminRole } from "@/lib/user-role";
import { categoriesApi, tagsApi } from "@/lib/api";
import type { AuthUser } from "@/lib/api";
import type { CategoryFlat, Tag } from "@/lib/types";
import { STATUS_FILTERS } from "./sidebar-nav-config";

interface AdminSidebarPanelsProps {
  onClose?: () => void;
  user: AuthUser | null;
}

export function AdminSidebarPanels({ onClose, user }: AdminSidebarPanelsProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const filterStatus = searchParams.get("status");
  const [catOpen, setCatOpen] = useState(true);

  const { data: categories } = useSWR<CategoryFlat[]>("sidebar-categories", categoriesApi.flat, {
    revalidateOnFocus: false,
    dedupingInterval: 60000,
  });
  const { data: allTags } = useSWR<Tag[]>("sidebar-tags", tagsApi.list, {
    revalidateOnFocus: false,
    dedupingInterval: 60000,
  });
  const callingTagId = allTags?.find((t) => t.slug === "calling")?.id;
  const manualNoReplyTagId = allTags?.find((t) => t.slug === "manual_no_reply")?.id;
  const manualRepliedTagId = allTags?.find((t) => t.slug === "manual_replied")?.id;

  const rootCats = (categories ?? []).filter((c) => c.parent_id === null);
  const activeCatId = searchParams.get("category_id") ? Number(searchParams.get("category_id")) : null;
  const tagIdParam = searchParams.get("tag_id") ? Number(searchParams.get("tag_id")) : null;

  return (
    <div className="flex-1 overflow-y-auto py-2 px-2 min-h-0 flex flex-col gap-1">
      <div className="h-px my-1 mb-2" style={{ background: T.b1 }} />

      {(() => {
        const favActive = searchParams.get("is_favorite") === "true";
        return (
          <Link
            href={favActive ? "/leads" : "/leads?is_favorite=true"}
            onClick={onClose}
            className={cn("flex items-center gap-2 py-1.5 px-2.5 rounded-md border-l-2 transition-all w-full text-[12.5px] mb-1")}
            style={{
              background: favActive ? "#f59e0b15" : "transparent",
              color: favActive ? "#f59e0b" : T.t2,
              borderLeftColor: favActive ? "#f59e0b" : "transparent",
            }}
          >
            <span style={{ color: "#f59e0b" }}>{Icons.starFilled}</span>
            <span className="flex-1 text-left font-medium">Favoris</span>
          </Link>
        );
      })()}

      {isAdminRole(user?.role) && (
        <>
          <div className="h-px my-1 mb-2" style={{ background: T.b1 }} />
          <div
            className="text-[9.5px] font-bold uppercase tracking-[0.12em] px-2.5 mb-1"
            style={{ color: T.t3 }}
          >
            Gestion
          </div>
          <Link
            href="/members"
            onClick={onClose}
            className={cn(
              "flex items-center gap-2 py-1.5 px-2.5 rounded-md border-l-2 transition-all w-full text-[12.5px] mb-0.5",
            )}
            style={{
              background:
                pathname === "/members" && !pathname.startsWith("/members/classement")
                  ? T.bg3
                  : "transparent",
              color:
                pathname === "/members" && !pathname.startsWith("/members/classement")
                  ? T.t1
                  : T.t2,
              borderLeftColor:
                pathname === "/members" && !pathname.startsWith("/members/classement")
                  ? T.acc
                  : "transparent",
            }}
          >
            <span
              style={{
                opacity: pathname === "/members" && !pathname.startsWith("/members/classement") ? 1 : 0.5,
              }}
            >
              {Icons.users}
            </span>
            <span className="flex-1 text-left font-medium">Membres</span>
          </Link>
          <Link
            href="/members/classement"
            onClick={onClose}
            className={cn(
              "flex items-center gap-2 py-1.5 px-2.5 rounded-md border-l-2 transition-all w-full text-[12.5px] mb-0.5",
            )}
            style={{
              background: pathname.startsWith("/members/classement") ? T.bg3 : "transparent",
              color: pathname.startsWith("/members/classement") ? T.t1 : T.t2,
              borderLeftColor: pathname.startsWith("/members/classement") ? T.acc : "transparent",
            }}
          >
            <span style={{ opacity: pathname.startsWith("/members/classement") ? 1 : 0.5 }}>{Icons.leads}</span>
            <span className="flex-1 text-left font-medium">Classement membres</span>
          </Link>
        </>
      )}

      <div className="h-px my-1 mb-2" style={{ background: T.b1 }} />

      <div
        className="text-[9.5px] font-bold uppercase tracking-[0.12em] px-2.5 mb-1"
        style={{ color: T.t3 }}
      >
        Statut
      </div>
      {STATUS_FILTERS.map((s) => {
        const active = filterStatus === s.id && !activeCatId && tagIdParam == null;
        const href = active ? "/leads" : `/leads?status=${s.id}`;
        return (
          <Link
            key={s.id}
            href={href}
            className={cn("flex items-center gap-2 py-1.5 px-2.5 rounded-md border-l-2 transition-all w-full text-[12.5px] mb-0.5")}
            style={{
              background: active ? s.color + "15" : "transparent",
              color: active ? s.color : T.t2,
              borderLeftColor: active ? s.color : "transparent",
            }}
          >
            <div className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: s.color }} />
            <span className="flex-1 text-left">{s.label}</span>
          </Link>
        );
      })}

      {manualNoReplyTagId != null && manualRepliedTagId != null && (
        <>
          <div
            className="text-[9.5px] font-bold uppercase tracking-[0.12em] px-2.5 mt-2 mb-1"
            style={{ color: T.t3 }}
          >
            Suivi contact manuel
          </div>
          {(() => {
            const base = "ct";
            const allManual = filterStatus === base && tagIdParam == null;
            const noReply = tagIdParam === manualNoReplyTagId;
            const replied = tagIdParam === manualRepliedTagId;
            const subLinkClass =
              "flex items-center gap-2 py-1.5 px-2.5 rounded-md border-l-2 transition-all w-full text-[12px] mb-0.5 pl-4";
            return (
              <>
                <Link
                  href={`/leads?status=${base}`}
                  onClick={onClose}
                  className={subLinkClass}
                  style={{
                    background: allManual ? T.acc + "12" : "transparent",
                    color: allManual ? T.acc : T.t2,
                    borderLeftColor: allManual ? T.acc : "transparent",
                  }}
                >
                  <span className="flex-1 text-left">Tous</span>
                </Link>
                <Link
                  href={`/leads?status=${base}&tag_id=${manualNoReplyTagId}`}
                  onClick={onClose}
                  className={subLinkClass}
                  style={{
                    background: noReply ? "#94a3b818" : "transparent",
                    color: noReply ? "#94a3b8" : T.t2,
                    borderLeftColor: noReply ? "#94a3b8" : "transparent",
                  }}
                >
                  <span className="flex-1 text-left">Sans réponse</span>
                </Link>
                <Link
                  href={`/leads?status=${base}&tag_id=${manualRepliedTagId}`}
                  onClick={onClose}
                  className={subLinkClass}
                  style={{
                    background: replied ? "#34d39918" : "transparent",
                    color: replied ? "#34d399" : T.t2,
                    borderLeftColor: replied ? "#34d399" : "transparent",
                  }}
                >
                  <span className="flex-1 text-left">A répondu</span>
                </Link>
              </>
            );
          })()}
        </>
      )}

      {(rootCats.length > 0 || callingTagId != null) && (
        <>
          <div className="h-px my-2" style={{ background: T.b1 }} />
          <button
            type="button"
            onClick={() => setCatOpen((v) => !v)}
            className="flex items-center justify-between px-2.5 mb-1 w-full hover:opacity-80"
          >
            <span className="text-[9.5px] font-bold uppercase tracking-[0.12em]" style={{ color: T.t3 }}>
              Catégories
            </span>
            <span className="text-[9px]" style={{ color: T.t3 }}>
              {catOpen ? "▾" : "▸"}
            </span>
          </button>
          {catOpen && callingTagId != null && (
            <Link
              href={tagIdParam === callingTagId ? "/leads" : `/leads?tag_id=${callingTagId}`}
              onClick={onClose}
              className={cn("flex items-center gap-2 py-1.5 px-2.5 rounded-md border-l-2 transition-all w-full text-[12.5px] mb-0.5")}
              style={{
                background: tagIdParam === callingTagId ? "#22c55e18" : "transparent",
                color: tagIdParam === callingTagId ? "#22c55e" : T.t2,
                borderLeftColor: tagIdParam === callingTagId ? "#22c55e" : "transparent",
              }}
            >
              <span
                className="shrink-0 flex items-center justify-center w-6 h-6 rounded-md border text-[11px]"
                style={{
                  borderColor: tagIdParam === callingTagId ? "#22c55e" : T.b2,
                  background: tagIdParam === callingTagId ? "#22c55e22" : T.bg3,
                }}
              >
                {Icons.phone}
              </span>
              <span className="flex-1 text-left font-medium">calling</span>
            </Link>
          )}
          {catOpen &&
            rootCats.map((cat) => {
              const active = activeCatId === cat.id && tagIdParam == null;
              const href = active ? "/leads" : `/leads?category_id=${cat.id}`;
              return (
                <Link
                  key={cat.id}
                  href={href}
                  className={cn("flex items-center gap-2 py-1.5 px-2.5 rounded-md border-l-2 transition-all w-full text-[12.5px] mb-0.5")}
                  style={{
                    background: active ? (cat.color || T.acc) + "15" : "transparent",
                    color: active ? (cat.color || T.acc) : T.t2,
                    borderLeftColor: active ? (cat.color || T.acc) : "transparent",
                  }}
                >
                  <div className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: cat.color || T.acc }} />
                  <span className="flex-1 text-left truncate">{cat.name}</span>
                </Link>
              );
            })}
        </>
      )}
    </div>
  );
}
