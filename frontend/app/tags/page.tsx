"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import useSWR from "swr";
import { tagsApi, adminApi } from "@/lib/api";
import { isAdminUser } from "@/lib/user-role";
import { useAuthMe } from "@/hooks/useAuthMe";
import type { Tag } from "@/lib/types";
import { T } from "@/lib/theme";
import { Btn, IconBtn } from "@/components/ui";
import { Icons } from "@/components/ui/icons";
import { AdminPageGate } from "@/components/admin/AdminPageGate";
import { useAdminPageAccess } from "@/hooks/useAdminPageAccess";

const GROUP_LABELS: Record<string, { label: string; color: string }> = {
  qualite:  { label: "Qualité",       color: T.greenText },
  contact:  { label: "Contact",       color: T.blueText },
  pays:     { label: "Pays",          color: T.orangeText },
  secteur:  { label: "Secteur",       color: T.acc },
  tech:     { label: "Technologies",  color: T.purpleText },
  custom:   { label: "Tags manuels",  color: T.t2 },
};

const GROUP_ORDER = ["qualite", "contact", "pays", "secteur", "tech", "custom"];

// Détection du groupe d'un tag auto (basé sur les slugs)
const SLUG_TO_GROUP: Record<string, string> = {
  "haute-qualite": "qualite", "qualite-moyenne": "qualite", "faible-qualite": "qualite",
  "avec-email": "contact", "avec-telephone": "contact", "contact-complet": "contact", "sans-contact": "contact",
  "france": "pays", "belgique": "pays", "suisse": "pays", "allemagne": "pays", "international": "pays",
  "restauration": "secteur", "hotellerie": "secteur", "immobilier": "secteur", "automobile": "secteur",
  "batiment": "secteur", "beaute": "secteur", "sante": "secteur", "e-commerce": "secteur",
  "tourisme": "secteur", "services": "secteur",
  "wordpress": "tech", "shopify": "tech", "wix": "tech", "squarespace": "tech",
  "react-next-js": "tech", "woocommerce": "tech",
};

function getGroup(tag: Tag): string {
  if (!tag.is_auto) return "custom";
  return SLUG_TO_GROUP[tag.slug] ?? "custom";
}

/* ── Tag card ───────────────────────────────────────────────────────────── */
function TagCard({
  tag,
  maxCount,
  onEdit,
  onDelete,
}: {
  tag: Tag;
  maxCount: number;
  onEdit: (t: Tag) => void;
  onDelete: (id: number) => void;
}) {
  return (
    <div
      className="rounded-[10px] border p-3.5 flex flex-col gap-2 group"
      style={{ background: T.bg2, borderColor: T.b1 }}
    >
      <div className="flex items-start gap-2">
        <div className="w-2 h-2 rounded-full shrink-0 mt-1" style={{ background: tag.color }} />
        <div className="flex-1 min-w-0">
          <p className="font-syne font-bold text-[12.5px] truncate" style={{ color: T.t1 }}>
            {tag.name}
          </p>
          {tag.description && (
            <p className="text-[11px] leading-snug mt-0.5" style={{ color: T.t3 }}>
              {tag.description}
            </p>
          )}
        </div>
        <span
          className="font-mono text-[11px] font-semibold rounded px-1.5 py-0.5 shrink-0"
          style={{ color: tag.color, background: tag.color + "22" }}
        >
          {tag.lead_count ?? 0}
        </span>
      </div>

      {/* Barre de proportion */}
      <div className="rounded-full h-0.5 overflow-hidden" style={{ background: T.bg4 }}>
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{
            width: `${maxCount ? ((tag.lead_count ?? 0) / maxCount) * 100 : 0}%`,
            background: tag.color,
          }}
        />
      </div>

      {/* Actions */}
      <div className="flex gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
        <Link
          href={`/leads?tag_id=${tag.id}`}
          className="flex-1 flex items-center justify-center gap-1 py-1 rounded text-[11px] border hover:opacity-90 transition-opacity"
          style={{ borderColor: T.b2, color: T.t2 }}
        >
          {Icons.arrow} Voir les leads
        </Link>
        <button
          type="button"
          onClick={() => onEdit(tag)}
          className="px-2 py-1 rounded text-[11px] border hover:opacity-90"
          style={{ borderColor: T.b2, color: T.acc }}
        >
          {Icons.edit}
        </button>
        <IconBtn icon={Icons.trash} danger onClick={() => onDelete(tag.id)} />
      </div>
    </div>
  );
}

/* ── Main ───────────────────────────────────────────────────────────────── */
export default function TagsPage() {
  const { phase, retry } = useAdminPageAccess();
  const { data: me } = useAuthMe();
  const isAdmin = useMemo(() => isAdminUser(me ?? undefined), [me]);
  const { data: tags, mutate } = useSWR<Tag[]>("all-tags", tagsApi.list);
  const [showForm, setShowForm] = useState(false);
  const [editTag, setEditTag] = useState<Tag | null>(null);
  const [name, setName] = useState("");
  const [color, setColor] = useState<string>(T.acc);
  const [description, setDescription] = useState("");
  const [initLoading, setInitLoading] = useState(false);
  const [autoLoading, setAutoLoading] = useState(false);
  const [notice, setNotice] = useState("");

  const openCreate = () => { setName(""); setColor(T.acc); setDescription(""); setEditTag(null); setShowForm(true); };
  const openEdit = (tag: Tag) => {
    setName(tag.name); setColor(tag.color); setDescription(tag.description ?? "");
    setEditTag(tag); setShowForm(true);
  };

  const handleSave = async () => {
    if (!name.trim()) return;
    try {
      if (editTag) {
        await tagsApi.update(editTag.id, { name: name.trim(), color, description: description.trim() || null });
      } else {
        await tagsApi.create({ name: name.trim(), color, description: description.trim() || null });
      }
      setShowForm(false);
      await mutate();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Erreur lors de l’enregistrement");
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Supprimer ce tag ?")) return;
    await tagsApi.delete(id);
    await mutate();
  };

  const handleInitTags = async () => {
    if (!confirm("Créer tous les tags par défaut (qualité, contact, pays, secteur, tech) ?")) return;
    setInitLoading(true);
    try {
      const res = await adminApi.initTags();
      setNotice(res.message);
      await mutate();
    } finally {
      setInitLoading(false);
    }
  };

  const handleAutoTag = async () => {
    if (!confirm("Analyser tous les leads et leur assigner les tags correspondants ?")) return;
    setAutoLoading(true);
    try {
      const res = await adminApi.autoTag();
      setNotice(`${res.leads_processed} leads traités.`);
      await mutate();
    } finally {
      setAutoLoading(false);
    }
  };

  // Grouper les tags
  const grouped = GROUP_ORDER.reduce<Record<string, Tag[]>>((acc, g) => {
    acc[g] = [];
    return acc;
  }, {});
  tags?.forEach((t) => {
    const g = getGroup(t);
    if (!grouped[g]) grouped[g] = [];
    grouped[g].push(t);
  });

  const maxCount = Math.max(1, ...(tags?.map((t) => t.lead_count ?? 0) ?? []));
  const total = tags?.length ?? 0;
  const totalLeads = tags?.reduce((a, t) => a + (t.lead_count ?? 0), 0) ?? 0;

  return (
    <AdminPageGate phase={phase} onRetry={retry}>
    <div className="flex flex-col gap-4">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-syne font-bold text-lg" style={{ color: T.t1 }}>
            Tags ({total})
          </h2>
          {totalLeads > 0 && (
            <p className="text-xs mt-0.5" style={{ color: T.t3 }}>
              {totalLeads} associations leads ↔ tags
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {isAdmin && (
            <>
              <button
                type="button"
                onClick={handleInitTags}
                disabled={initLoading}
                className="text-xs px-3 py-1.5 rounded-md border transition-opacity hover:opacity-90 disabled:opacity-50"
                style={{ borderColor: T.b2, color: T.t2 }}
              >
                {initLoading ? "Chargement…" : "Initialiser par défaut"}
              </button>
              <button
                type="button"
                onClick={handleAutoTag}
                disabled={autoLoading}
                className="text-xs px-3 py-1.5 rounded-md border transition-opacity hover:opacity-90 disabled:opacity-50"
                style={{ borderColor: T.b2, color: T.blueText }}
              >
                {autoLoading ? "En cours…" : "Auto-tagger les leads"}
              </button>
            </>
          )}
          <Btn variant="primary" onClick={openCreate} icon={Icons.plus}>
            Nouveau tag
          </Btn>
        </div>
      </div>

      {/* Notice */}
      {notice && (
        <div
          className="text-xs px-3 py-2 rounded-md border animate-fade-in"
          style={{ background: T.bg3, borderColor: T.b2, color: T.greenText }}
        >
          ✓ {notice}
        </div>
      )}

      {/* Form */}
      {showForm && (
        <div
          className="rounded-xl border p-5 animate-fade-in"
          style={{ background: T.bg2, borderColor: T.acc + "44" }}
        >
          <h3 className="font-syne font-bold text-[13px] mb-3" style={{ color: T.t1 }}>
            {editTag ? "Modifier" : "Créer"} un tag
          </h3>
          <div className="flex flex-wrap gap-3 items-end">
            <div className="flex-1 min-w-[140px]">
              <label className="block text-[10.5px] font-semibold uppercase tracking-wider mb-1" style={{ color: T.t3 }}>Nom</label>
              <input
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") handleSave(); }}
                placeholder="ex: Prioritaire"
                className="w-full rounded-md border px-2.5 py-2 text-sm outline-none"
                style={{ background: T.bg3, borderColor: T.b2, color: T.t1 }}
              />
            </div>
            <div className="flex-1 min-w-[200px]">
              <label className="block text-[10.5px] font-semibold uppercase tracking-wider mb-1" style={{ color: T.t3 }}>Description</label>
              <input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Description courte..."
                className="w-full rounded-md border px-2.5 py-2 text-sm outline-none"
                style={{ background: T.bg3, borderColor: T.b2, color: T.t1 }}
              />
            </div>
            <div>
              <label className="block text-[10.5px] font-semibold uppercase tracking-wider mb-1" style={{ color: T.t3 }}>Couleur</label>
              <input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="w-10 h-9 rounded-md border cursor-pointer p-0.5"
                style={{ borderColor: T.b2, background: T.bg3 }}
              />
            </div>
            <Btn variant="primary" onClick={handleSave}>{editTag ? "Sauvegarder" : "Créer"}</Btn>
            <Btn onClick={() => setShowForm(false)}>Annuler</Btn>
          </div>
        </div>
      )}

      {/* État vide */}
      {!tags?.length && !showForm && (
        <div className="rounded-xl border p-8 text-center" style={{ background: T.bg2, borderColor: T.b1 }}>
          <p className="text-sm mb-3" style={{ color: T.t3 }}>Aucun tag.</p>
          <button
            type="button"
            onClick={handleInitTags}
            className="text-sm underline underline-offset-2 hover:opacity-90"
            style={{ color: T.acc }}
          >
            Initialiser les tags par défaut
          </button>
        </div>
      )}

      {/* Tags groupés */}
      {GROUP_ORDER.map((group) => {
        const groupTags = grouped[group] ?? [];
        if (!groupTags.length) return null;
        const meta = GROUP_LABELS[group];
        return (
          <div key={group} className="flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-[0.12em]" style={{ color: meta.color }}>
                {meta.label}
              </span>
              <span className="text-[10px]" style={{ color: T.t3 }}>
                ({groupTags.length})
              </span>
              <div className="flex-1 h-px" style={{ background: T.b1 }} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2">
              {groupTags.map((tag) => (
                <TagCard
                  key={tag.id}
                  tag={tag}
                  maxCount={maxCount}
                  onEdit={openEdit}
                  onDelete={handleDelete}
                />
              ))}
            </div>
          </div>
        );
      })}
    </div>
    </AdminPageGate>
  );
}
