"use client";

/**
 * LeadSelector — sélection multi-leads avec recherche en temps réel.
 * Utilisé dans la création de campagnes (mode sélection) et l'Agent IA.
 */

import { useState, useEffect, useRef } from "react";
import { leadsApi } from "@/lib/api";
import type { Lead } from "@/lib/types";
import { T, statusToLabel } from "@/lib/theme";

interface Props {
  selectedIds: number[];
  onChange: (ids: number[]) => void;
  /** Filtre supplémentaire : n'affiche que les leads avec email */
  requireEmail?: boolean;
  /** Filtre : exclure les leads déjà contactés */
  excludeContacted?: boolean;
  maxHeight?: string;
  placeholder?: string;
}

export function LeadSelector({
  selectedIds,
  onChange,
  requireEmail = false,
  excludeContacted = false,
  maxHeight = "320px",
  placeholder = "Rechercher un lead (nom, email, URL)…",
}: Props) {
  const [search, setSearch] = useState("");
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      setLoading(true);
      try {
        const params: Record<string, unknown> = { size: 80, page: 1 };
        if (search.trim()) params.search = search.trim();
        if (excludeContacted) params.exclude_status = "ct";
        const res = await leadsApi.list(params);
        let items = res.items;
        if (requireEmail) items = items.filter((l) => !!l.primary_email);
        if (excludeContacted) {
          items = items.filter(
            (l) => l.status === "nc"
          );
        }
        setLeads(items);
      } finally {
        setLoading(false);
      }
    }, 280);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [search, requireEmail, excludeContacted]);

  const toggle = (id: number) => {
    onChange(
      selectedIds.includes(id) ? selectedIds.filter((x) => x !== id) : [...selectedIds, id]
    );
  };

  const toggleAll = () => {
    const allIds = leads.map((l) => l.id);
    const allSelected = allIds.every((id) => selectedIds.includes(id));
    if (allSelected) {
      onChange(selectedIds.filter((id) => !allIds.includes(id)));
    } else {
      const newIds = new Set([...selectedIds, ...allIds]);
      onChange(Array.from(newIds));
    }
  };

  const allSelected = leads.length > 0 && leads.every((l) => selectedIds.includes(l.id));
  const someSelected = leads.some((l) => selectedIds.includes(l.id)) && !allSelected;

  return (
    <div className="flex flex-col gap-2">
      {/* Barre de recherche */}
      <div className="relative">
        <span
          className="absolute left-3 top-1/2 -translate-y-1/2 text-[12px] pointer-events-none"
          style={{ color: T.t3 }}
        >
          🔍
        </span>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={placeholder}
          className="w-full rounded-md border pl-8 pr-3 py-2 text-sm outline-none"
          style={{ background: T.bg3, borderColor: T.b2, color: T.t1 }}
        />
        {loading && (
          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px]" style={{ color: T.t3 }}>
            …
          </span>
        )}
      </div>

      {/* Compteur + tout sélectionner */}
      <div className="flex items-center justify-between text-[11.5px]" style={{ color: T.t3 }}>
        <button
          type="button"
          onClick={toggleAll}
          className="hover:opacity-80 transition-opacity"
          style={{ color: someSelected || allSelected ? T.acc : T.t3 }}
        >
          {allSelected ? "✓ Tout désélectionner" : someSelected ? "⊡ Sélectionner tous les résultats" : "Sélectionner tous les résultats"}
        </button>
        <span>
          {selectedIds.length > 0 && (
            <span style={{ color: T.acc, fontWeight: 600 }}>{selectedIds.length} sélectionné{selectedIds.length > 1 ? "s" : ""}</span>
          )}
          {selectedIds.length > 0 && leads.length > 0 && " · "}
          {leads.length} résultat{leads.length !== 1 ? "s" : ""}
        </span>
      </div>

      {/* Liste */}
      <div
        className="rounded-lg border overflow-y-auto flex flex-col"
        style={{ background: T.bg3, borderColor: T.b2, maxHeight }}
      >
        {leads.length === 0 && !loading && (
          <div className="py-6 text-center text-[12px]" style={{ color: T.t3 }}>
            Aucun lead trouvé
          </div>
        )}
        {leads.map((lead) => {
          const checked = selectedIds.includes(lead.id);
          return (
            <label
              key={lead.id}
              className="flex items-center gap-3 px-3 py-2.5 cursor-pointer transition-colors hover:bg-white/[0.03] border-b last:border-b-0"
              style={{ borderColor: T.b2 }}
            >
              <input
                type="checkbox"
                checked={checked}
                onChange={() => toggle(lead.id)}
                className="accent-current w-3.5 h-3.5 shrink-0"
                style={{ accentColor: T.acc }}
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-[12.5px] font-medium truncate" style={{ color: T.t1 }}>
                    {lead.company_name || lead.url}
                  </span>
                  {lead.quality_score > 0 && (
                    <span
                      className="text-[10px] font-mono shrink-0"
                      style={{ color: lead.quality_score >= 7 ? T.greenText : lead.quality_score >= 4 ? T.orangeText : T.redText }}
                    >
                      {lead.quality_score.toFixed(1)}
                    </span>
                  )}
                  {lead.status === "ct" && (
                    <span
                      className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-full shrink-0"
                      style={{
                        background: T.orangeBg,
                        color: T.orangeText,
                      }}
                    >
                      {statusToLabel(lead.status)}
                    </span>
                  )}
                </div>
                {lead.primary_email && (
                  <div className="text-[11px] truncate mt-0.5" style={{ color: T.t3 }}>
                    {lead.primary_email}
                  </div>
                )}
              </div>
              {lead.sector && (
                <span className="text-[10px] shrink-0 hidden sm:block" style={{ color: T.t3 }}>
                  {lead.sector}
                </span>
              )}
            </label>
          );
        })}
      </div>
    </div>
  );
}
