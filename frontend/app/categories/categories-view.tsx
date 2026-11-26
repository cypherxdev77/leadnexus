"use client";

import { useState, useMemo } from "react";
import useSWR from "swr";
import { categoriesApi, adminApi } from "@/lib/api";
import { isAdminUser } from "@/lib/user-role";
import { useAuthMe } from "@/hooks/useAuthMe";
import type { Category } from "@/lib/types";
import { T } from "@/lib/theme";
import { Btn } from "@/components/ui";
import { Icons } from "@/components/ui/icons";
import { AdminPageGate } from "@/components/admin/AdminPageGate";
import { useAdminPageAccess } from "@/hooks/useAdminPageAccess";

/* ── Chevron icon ─────────────────────────────────────────────────────────── */
const Chevron = ({ open }: { open: boolean }) => (
  <svg
    width="12" height="12" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"
    className="transition-transform duration-150 shrink-0"
    style={{ transform: open ? "rotate(90deg)" : "rotate(0deg)" }}
  >
    <path d="M9 18l6-6-6-6" />
  </svg>
);

/* ── Inline form ─────────────────────────────────────────────────────────── */
function InlineForm({
  initial,
  onSave,
  onCancel,
}: {
  initial: { name: string; color: string; description: string };
  onSave: (d: { name: string; color: string; description: string }) => void;
  onCancel: () => void;
}) {
  const [v, setV] = useState(initial);
  return (
    <div className="flex flex-wrap gap-2 items-center mt-1 mb-1 pl-2 animate-fade-in">
      <input
        autoFocus
        value={v.name}
        onChange={(e) => setV((f) => ({ ...f, name: e.target.value }))}
        onKeyDown={(e) => { if (e.key === "Enter") onSave(v); if (e.key === "Escape") onCancel(); }}
        placeholder="Nom"
        className="rounded border px-2 py-1 text-sm outline-none min-w-[140px]"
        style={{ background: T.bg3, borderColor: T.b3, color: T.t1 }}
      />
      <input
        value={v.description}
        onChange={(e) => setV((f) => ({ ...f, description: e.target.value }))}
        placeholder="Description (optionnel)"
        className="rounded border px-2 py-1 text-sm outline-none min-w-[160px]"
        style={{ background: T.bg3, borderColor: T.b3, color: T.t1 }}
      />
      <input
        type="color"
        value={v.color}
        onChange={(e) => setV((f) => ({ ...f, color: e.target.value }))}
        className="w-7 h-7 rounded border-0 cursor-pointer bg-transparent"
      />
      <button
        type="button"
        onClick={() => onSave(v)}
        className="text-xs px-2 py-1 rounded font-semibold"
        style={{ background: T.acc, color: "#0a0a0a" }}
      >
        ✓
      </button>
      <button type="button" onClick={onCancel} className="text-xs" style={{ color: T.t3 }}>
        Annuler
      </button>
    </div>
  );
}

/* ── Tree node ─────────────────────────────────────────────────────────────── */
function TreeNode({
  cat,
  depth,
  onMutate,
}: {
  cat: Category;
  depth: number;
  onMutate: () => void;
}) {
  const [open, setOpen] = useState(depth < 2);
  const [editing, setEditing] = useState(false);
  const [addingChild, setAddingChild] = useState(false);
  const hasChildren = cat.children && cat.children.length > 0;

  const handleSaveEdit = async (d: { name: string; color: string; description: string }) => {
    if (!d.name.trim()) return;
    await categoriesApi.update(cat.id, { name: d.name, color: d.color, description: d.description || null });
    setEditing(false);
    onMutate();
  };

  const handleAddChild = async (d: { name: string; color: string; description: string }) => {
    if (!d.name.trim()) return;
    await categoriesApi.create({ name: d.name, color: d.color, description: d.description || null, parent_id: cat.id });
    setAddingChild(false);
    setOpen(true);
    onMutate();
  };

  const handleDelete = async () => {
    const msg = hasChildren
      ? `Supprimer "${cat.name}" et ses ${cat.children.length} sous-catégorie(s) ?`
      : `Supprimer "${cat.name}" ?`;
    if (!confirm(msg)) return;
    await categoriesApi.delete(cat.id);
    onMutate();
  };

  const indent = depth * 20;

  return (
    <div>
      {/* Row */}
      <div
        className="flex items-center gap-1.5 py-1.5 px-2 rounded-md hover:bg-white/[0.03] group transition-colors"
        style={{ marginLeft: indent }}
      >
        {/* Chevron (toujours présent pour alignement) */}
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="flex items-center justify-center w-4 h-4 rounded shrink-0"
          style={{ color: hasChildren ? T.t2 : "transparent", cursor: hasChildren ? "pointer" : "default" }}
        >
          {hasChildren && <Chevron open={open} />}
        </button>

        {/* Color dot */}
        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: cat.color }} />

        {/* Name + description */}
        <span className="font-medium text-sm flex-1 min-w-0 truncate" style={{ color: T.t1 }}>
          {cat.name}
        </span>
        {cat.description && (
          <span className="text-xs truncate hidden sm:block max-w-[160px]" style={{ color: T.t3 }}>
            {cat.description}
          </span>
        )}

        {/* Lead count badge */}
        {cat.lead_count > 0 && (
          <span
            className="text-[10px] font-mono px-1.5 py-0.5 rounded-md shrink-0"
            style={{ background: T.bg4, color: T.t2 }}
          >
            {cat.lead_count}
          </span>
        )}

        {/* Actions (visible on hover) */}
        <div className="flex gap-3 opacity-0 group-hover:opacity-100 transition-opacity text-xs shrink-0">
          <button
            type="button"
            onClick={() => { setAddingChild(true); setOpen(true); }}
            className="hover:opacity-90"
            style={{ color: T.greenText }}
          >
            + Sous-cat.
          </button>
          <button type="button" onClick={() => setEditing(true)} className="hover:opacity-90" style={{ color: T.acc }}>
            Modifier
          </button>
          <button type="button" onClick={handleDelete} className="hover:opacity-90" style={{ color: T.redText }}>
            Suppr.
          </button>
        </div>
      </div>

      {/* Inline edit form */}
      {editing && (
        <div style={{ marginLeft: indent + 24 }}>
          <InlineForm
            initial={{ name: cat.name, color: cat.color, description: cat.description ?? "" }}
            onSave={handleSaveEdit}
            onCancel={() => setEditing(false)}
          />
        </div>
      )}

      {/* Children */}
      {open && hasChildren && (
        <div>
          {cat.children.map((child) => (
            <TreeNode key={child.id} cat={child} depth={depth + 1} onMutate={onMutate} />
          ))}
        </div>
      )}

      {/* Add child form */}
      {open && addingChild && (
        <div style={{ marginLeft: indent + 20 }}>
          <InlineForm
            initial={{ name: "", color: cat.color, description: "" }}
            onSave={handleAddChild}
            onCancel={() => setAddingChild(false)}
          />
        </div>
      )}
    </div>
  );
}

/* ── Main page ─────────────────────────────────────────────────────────────── */
export default function CategoriesView() {
  const { phase, retry } = useAdminPageAccess();
  const { data: me } = useAuthMe();
  const isAdmin = useMemo(() => isAdminUser(me ?? undefined), [me]);
  const { data: tree, mutate } = useSWR<Category[]>("categories-tree", categoriesApi.tree);
  const [addingRoot, setAddingRoot] = useState(false);
  const [initLoading, setInitLoading] = useState(false);
  const [autoLoading, setAutoLoading] = useState(false);
  const [lastResult, setLastResult] = useState<string>("");

  const handleAddRoot = async (d: { name: string; color: string; description: string }) => {
    if (!d.name.trim()) return;
    await categoriesApi.create({ name: d.name, color: d.color, description: d.description || null, parent_id: null });
    setAddingRoot(false);
    await mutate();
  };

  const handleInitCategories = async () => {
    if (!confirm("Créer l'arborescence par défaut (restauration, immobilier, bâtiment…) ?")) return;
    setInitLoading(true);
    try {
      const res = await adminApi.initCategories();
      setLastResult(res.message);
      await mutate();
    } finally {
      setInitLoading(false);
    }
  };

  const handleAutoCategorize = async () => {
    if (!confirm("Assigner automatiquement une catégorie à tous les leads sans catégorie selon leur secteur ?")) return;
    setAutoLoading(true);
    try {
      const res = await adminApi.autoCategorize();
      setLastResult(`${res.assigned} leads assignés sur ${res.total_checked} vérifiés.`);
      await mutate();
    } finally {
      setAutoLoading(false);
    }
  };

  const totalLeads = tree?.reduce((acc, c) => acc + c.lead_count, 0) ?? 0;

  return (
    <AdminPageGate phase={phase} onRetry={retry}>
    <div className="flex flex-col gap-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-syne font-bold text-lg" style={{ color: T.t1 }}>
            Catégories
          </h2>
          {totalLeads > 0 && (
            <p className="text-xs mt-0.5" style={{ color: T.t3 }}>
              {totalLeads} leads classifiés au total
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {isAdmin && (
            <>
              <button
                type="button"
                onClick={handleInitCategories}
                disabled={initLoading}
                className="text-xs px-3 py-1.5 rounded-md border transition-opacity hover:opacity-90 disabled:opacity-50"
                style={{ borderColor: T.b2, color: T.t2 }}
              >
                {initLoading ? "Chargement…" : "Initialiser par défaut"}
              </button>
              <button
                type="button"
                onClick={handleAutoCategorize}
                disabled={autoLoading}
                className="text-xs px-3 py-1.5 rounded-md border transition-opacity hover:opacity-90 disabled:opacity-50"
                style={{ borderColor: T.b2, color: T.blueText }}
              >
                {autoLoading ? "En cours…" : "Auto-catégoriser les leads"}
              </button>
            </>
          )}
          <Btn variant="primary" onClick={() => setAddingRoot(true)} icon={Icons.plus}>
            Nouvelle catégorie
          </Btn>
        </div>
      </div>

      {lastResult && (
        <div
          className="text-xs px-3 py-2 rounded-md border animate-fade-in"
          style={{ background: T.bg3, borderColor: T.b2, color: T.greenText }}
        >
          ✓ {lastResult}
        </div>
      )}

      {/* Add root form */}
      {addingRoot && (
        <div className="rounded-xl border p-3 animate-fade-in" style={{ background: T.bg2, borderColor: T.b1 }}>
          <p className="text-xs mb-2 font-semibold" style={{ color: T.t2 }}>Nouvelle catégorie racine</p>
          <InlineForm
            initial={{ name: "", color: T.acc, description: "" }}
            onSave={handleAddRoot}
            onCancel={() => setAddingRoot(false)}
          />
        </div>
      )}

      {/* Tree */}
      <div className="rounded-xl border" style={{ background: T.bg2, borderColor: T.b1 }}>
        {!tree?.length ? (
          <div className="p-8 text-center" style={{ color: T.t3 }}>
            <p className="text-sm mb-3">Aucune catégorie.</p>
            <button
              type="button"
              onClick={handleInitCategories}
              className="text-sm underline underline-offset-2 hover:opacity-90"
              style={{ color: T.acc }}
            >
              Initialiser l&apos;arborescence par défaut
            </button>
          </div>
        ) : (
          <div className="p-2">
            {tree.map((cat) => (
              <TreeNode key={cat.id} cat={cat} depth={0} onMutate={() => mutate()} />
            ))}
          </div>
        )}
      </div>
    </div>
    </AdminPageGate>
  );
}
