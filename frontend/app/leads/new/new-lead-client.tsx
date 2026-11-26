"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import useSWR from "swr";
import { leadsApi, categoriesApi } from "@/lib/api";
import type { Category } from "@/lib/types";
import { T } from "@/lib/theme";
import { Btn } from "@/components/ui";

const inputCls = "w-full rounded-md border px-3 py-2 text-sm outline-none";
const inputStyle = { background: T.bg3, borderColor: T.b2, color: T.t1 };

function Field({ label, children, required }: { label: string; children: React.ReactNode; required?: boolean }) {
  return (
    <div>
      <label className="block text-sm font-medium mb-1" style={{ color: T.t2 }}>
        {label}
        {required && <span className="ml-0.5" style={{ color: T.redText }}>*</span>}
      </label>
      {children}
    </div>
  );
}

export default function NewLeadClient() {
  const router = useRouter();
  const [form, setForm] = useState({
    url: "",
    company_name: "",
    primary_email: "",
    primary_phone: "",
    address: "",
    notes: "",
    sector: "",
    category_id: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const { data: categories } = useSWR<Category[]>("categories-tree", categoriesApi.tree);

  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const lead = await leadsApi.create({
        ...form,
        category_id: form.category_id ? Number(form.category_id) : null,
      });
      router.push(`/leads/${lead.id}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Erreur lors de la création");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="max-w-2xl mx-auto rounded-xl border p-6"
      style={{ background: T.bg2, borderColor: T.b1 }}
    >
      <h2 className="font-syne font-bold text-lg mb-5" style={{ color: T.t1 }}>
        Ajouter un lead manuellement
      </h2>
      {error && (
        <div
          className="rounded-md px-4 py-2 mb-4 text-sm border"
          style={{ background: T.redBg, borderColor: T.red + "55", color: T.redText }}
        >
          {error}
        </div>
      )}
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Field label="URL" required>
          <input
            required
            value={form.url}
            onChange={(e) => set("url", e.target.value)}
            placeholder="https://exemple.fr"
            className={inputCls}
            style={inputStyle}
          />
        </Field>
        <Field label="Nom entreprise">
          <input
            value={form.company_name}
            onChange={(e) => set("company_name", e.target.value)}
            className={inputCls}
            style={inputStyle}
          />
        </Field>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Email principal">
            <input
              type="email"
              value={form.primary_email}
              onChange={(e) => set("primary_email", e.target.value)}
              className={inputCls}
              style={inputStyle}
            />
          </Field>
          <Field label="Téléphone">
            <input
              value={form.primary_phone}
              onChange={(e) => set("primary_phone", e.target.value)}
              className={inputCls}
              style={inputStyle}
            />
          </Field>
        </div>
        <Field label="Adresse">
          <input
            value={form.address}
            onChange={(e) => set("address", e.target.value)}
            className={inputCls}
            style={inputStyle}
          />
        </Field>
        <Field label="Secteur">
          <input
            value={form.sector}
            onChange={(e) => set("sector", e.target.value)}
            placeholder="restauration, immobilier…"
            className={inputCls}
            style={inputStyle}
          />
        </Field>
        <Field label="Catégorie">
          <select
            value={form.category_id}
            onChange={(e) => set("category_id", e.target.value)}
            className={inputCls}
            style={inputStyle}
          >
            <option value="">— Aucune —</option>
            {categories?.map((cat) => (
              <option key={cat.id} value={cat.id}>{cat.name}</option>
            ))}
          </select>
        </Field>
        <Field label="Notes">
          <textarea
            value={form.notes}
            onChange={(e) => set("notes", e.target.value)}
            rows={3}
            className={`${inputCls} resize-none`}
            style={inputStyle}
          />
        </Field>
        <div className="flex gap-3 justify-end pt-2 border-t" style={{ borderColor: T.b1 }}>
          <Btn type="button" onClick={() => router.back()}>Annuler</Btn>
          <Btn type="submit" variant="primary" disabled={loading}>
            {loading ? "Création…" : "Créer le lead"}
          </Btn>
        </div>
      </form>
    </div>
  );
}
