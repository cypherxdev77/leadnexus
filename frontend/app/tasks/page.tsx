"use client";

import { useCallback, useMemo, useState } from "react";
import useSWR from "swr";
import { tasksApi } from "@/lib/api";
import type { KanbanTask, TaskColumn, TaskPriority } from "@/lib/api";
import { T } from "@/lib/theme";
import { Icons } from "@/components/ui/icons";

const COLUMNS: { id: TaskColumn; label: string; dot: string }[] = [
  { id: "todo", label: "À faire", dot: "#f59e0b" },
  { id: "doing", label: "En cours", dot: "#3b82f6" },
  { id: "done", label: "Terminées", dot: "#22c55e" },
];

function fmtCreated(iso: string): string {
  try {
    return new Date(iso).toLocaleString("fr-FR", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "—";
  }
}

function fmtDeadline(iso: string | null | undefined): string | null {
  if (!iso) return null;
  try {
    return new Date(iso).toLocaleDateString("fr-FR", {
      weekday: "short",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  } catch {
    return null;
  }
}

function isoToDateInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function dateInputToIso(ymd: string): string | null {
  const t = ymd.trim();
  if (!t) return null;
  const d = new Date(`${t}T12:00:00`);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function priorityStyle(p: string): { bg: string; color: string; border: string } {
  if (p === "high") {
    return {
      bg: "rgba(249, 115, 22, 0.12)",
      color: "#fb923c",
      border: "rgba(249, 115, 22, 0.25)",
    };
  }
  if (p === "low") {
    return { bg: T.bg3, color: T.t3, border: T.b2 };
  }
  return {
    bg: "rgba(59, 130, 246, 0.09)",
    color: "#3b82f6",
    border: "rgba(59, 130, 246, 0.19)",
  };
}

function priorityLabel(p: string): string {
  if (p === "high") return "Haute";
  if (p === "low") return "Basse";
  return "Normale";
}

/** Tags séparés par virgules (y compris typographique U+FF0C), `;` ou sauts de ligne — aligné backend. */
function parseTagsInput(input: string): string[] {
  const parts = input
    .split(/[,，;；\r\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  return parts.slice(0, 20);
}

function taskTags(task: KanbanTask): string[] {
  const raw = task.tags;
  if (Array.isArray(raw) && raw.length > 0) return raw;
  const legacy = task.tag;
  if (legacy != null && String(legacy).trim()) return parseTagsInput(String(legacy));
  return [];
}

const emptyForm = () => ({
  title: "",
  description: "",
  tagsStr: "",
  due: "",
  priority: "normal" as TaskPriority,
});

export default function TasksKanbanPage() {
  const { data: tasks = [], mutate, isLoading } = useSWR("kanban-tasks", tasksApi.list, {
    refreshInterval: 30_000,
  });

  const byColumn = useMemo(() => {
    const m: Record<TaskColumn, KanbanTask[]> = { todo: [], doing: [], done: [] };
    for (const t of tasks) {
      const c = t.column in m ? t.column : "todo";
      m[c].push(t);
    }
    for (const c of Object.keys(m) as TaskColumn[]) {
      m[c].sort((a, b) => a.position - b.position || a.id - b.id);
    }
    return m;
  }, [tasks]);

  const [dragTaskId, setDragTaskId] = useState<number | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm());
    setModalOpen(true);
  };

  const openEdit = (task: KanbanTask) => {
    setEditingId(task.id);
    const tags = taskTags(task);
    setForm({
      title: task.title,
      description: task.description ?? "",
      tagsStr: tags.join(", "),
      due: isoToDateInput(task.due_date),
      priority: task.priority,
    });
    setModalOpen(true);
  };

  const onDragStart = useCallback((e: React.DragEvent, id: number) => {
    setDragTaskId(id);
    e.dataTransfer.setData("text/task-id", String(id));
    e.dataTransfer.effectAllowed = "move";
  }, []);

  const onDragEnd = useCallback(() => setDragTaskId(null), []);

  const onDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  }, []);

  const moveToColumn = useCallback(
    async (taskId: number, column: TaskColumn) => {
      const colTasks = byColumn[column].filter((x) => x.id !== taskId);
      const pos = colTasks.length ? Math.max(...colTasks.map((x) => x.position)) + 1 : 0;
      try {
        await tasksApi.patch(taskId, { column, position: pos });
        await mutate();
      } catch (e) {
        alert(e instanceof Error ? e.message : "Erreur");
      }
    },
    [byColumn, mutate],
  );

  const onDropCol = useCallback(
    (e: React.DragEvent, column: TaskColumn) => {
      e.preventDefault();
      const raw = e.dataTransfer.getData("text/task-id");
      const id = Number(raw);
      if (!id) return;
      void moveToColumn(id, column);
      setDragTaskId(null);
    },
    [moveToColumn],
  );

  const handleDelete = async (id: number, e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (!confirm("Supprimer cette tâche ?")) return;
    try {
      await tasksApi.delete(id);
      await mutate();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Erreur");
    }
  };

  const handleSave = async () => {
    const title = form.title.trim();
    if (!title) return;
    const dueIso = dateInputToIso(form.due);
    setSaving(true);
    try {
      const payload = {
        title,
        description: form.description.trim() || null,
        tags: parseTagsInput(form.tagsStr),
        due_date: dueIso,
        priority: form.priority,
      };
      if (editingId != null) {
        await tasksApi.patch(editingId, payload);
      } else {
        await tasksApi.create({
          ...payload,
          column: "todo",
        });
      }
      setModalOpen(false);
      setEditingId(null);
      setForm(emptyForm());
      await mutate();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Erreur");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-5 min-h-0 flex-1" style={{ maxHeight: "calc(100vh - 8rem)" }}>
      <div className="flex flex-row items-start justify-between gap-3 shrink-0">
        <div className="min-w-0">
          <h1 className="font-syne font-bold text-base md:text-[17px]" style={{ color: T.t1 }}>
            Tâches
          </h1>
          <p className="text-[12px] mt-1" style={{ color: T.t3 }}>
            Kanban complet : titre, description, dates, tags — glissez les cartes entre les colonnes
          </p>
        </div>
        <button
          type="button"
          className="rounded-lg px-3.5 py-2 text-xs font-semibold shrink-0 transition-opacity hover:opacity-90"
          style={{ background: T.t1, color: T.bg0 }}
          onClick={openCreate}
        >
          Nouvelle tâche
        </button>
      </div>

      {isLoading && (
        <p className="text-sm" style={{ color: T.t3 }}>
          Chargement des tâches…
        </p>
      )}

      <div className="flex gap-4 overflow-x-auto pb-2 flex-1 min-h-0 items-stretch">
        {COLUMNS.map((col) => {
          const list = byColumn[col.id];
          return (
            <div
              key={col.id}
              className="w-[min(100%,320px)] shrink-0 flex flex-col min-h-[240px]"
              onDragOver={onDragOver}
              onDrop={(e) => onDropCol(e, col.id)}
            >
              <div className="flex items-center justify-between gap-2 pb-3">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-2 h-2 rounded-full shrink-0" style={{ background: col.dot }} />
                  <span className="text-[12px] font-semibold tracking-wide" style={{ color: T.t1 }}>
                    {col.label}
                  </span>
                  <span
                    className="text-[10px] font-bold px-1.5 py-0.5 rounded border"
                    style={{
                      background: T.bg3,
                      borderColor: T.b2,
                      color: T.t3,
                    }}
                  >
                    {list.length}
                  </span>
                </div>
              </div>
              <div
                className="h-px mb-0 rounded-full opacity-50"
                style={{
                  background: `linear-gradient(90deg, transparent, ${T.b2}, transparent)`,
                }}
              />

              <div
                className="flex flex-col gap-3 min-h-[140px] py-1.5 rounded-[10px] flex-1 overflow-y-auto max-h-[calc(100vh-14rem)]"
                style={
                  dragTaskId != null
                    ? { outline: `1px dashed ${T.b3}`, outlineOffset: 2 }
                    : undefined
                }
              >
                {list.map((task) => {
                  const ps = priorityStyle(task.priority);
                  const deadlineLabel = fmtDeadline(task.due_date);
                  const cardTags = taskTags(task);
                  return (
                    <div
                      key={task.id}
                      draggable
                      onDragStart={(e) => onDragStart(e, task.id)}
                      onDragEnd={onDragEnd}
                      className="rounded-xl border p-4 pl-5 relative flex flex-col gap-3 cursor-grab active:cursor-grabbing select-none shrink-0"
                      style={{
                        background: T.bg2,
                        borderColor: T.b1,
                        opacity: dragTaskId === task.id ? 0.85 : 1,
                      }}
                    >
                      <div
                        className="absolute left-0 top-[8%] bottom-[8%] w-[3px] rounded-r"
                        style={{ background: col.dot, opacity: 0.75 }}
                      />
                      <div className="flex justify-between gap-2 items-start pl-1">
                        <span
                          className="text-[14px] font-semibold leading-snug break-words flex-1"
                          style={{ color: T.t1 }}
                        >
                          {task.title}
                        </span>
                      </div>

                      {cardTags.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5 ml-1">
                          {cardTags.map((tg, i) => (
                            <span
                              key={`${tg}-${i}`}
                              className="rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider border"
                              style={{
                                background: T.accDim,
                                borderColor: T.acc + "44",
                                color: T.acc,
                              }}
                            >
                              {tg}
                            </span>
                          ))}
                        </div>
                      ) : null}

                      {task.description ? (
                        <p
                          className="text-[12px] m-0 leading-relaxed line-clamp-6 pl-1"
                          style={{ color: T.t2 }}
                        >
                          {task.description}
                        </p>
                      ) : (
                        <p className="text-[11px] m-0 pl-1 italic" style={{ color: T.t3 }}>
                          Aucune description
                        </p>
                      )}

                      <div
                        className="flex flex-col gap-2 pt-2 border-t pl-1"
                        style={{ borderColor: T.b1 }}
                      >
                        <div className="flex items-start gap-2 text-[11px]" style={{ color: T.t3 }}>
                          <span className="shrink-0 mt-0.5 opacity-70">{Icons.globe}</span>
                          <span>
                            <span style={{ color: T.t3 }}>Création · </span>
                            <span style={{ color: T.t2 }}>{fmtCreated(task.created_at)}</span>
                          </span>
                        </div>
                        <div className="flex items-start gap-2 text-[11px]" style={{ color: T.t3 }}>
                          <span className="shrink-0 mt-0.5 opacity-70">
                            <svg width={12} height={12} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
                              <circle cx={12} cy={12} r={10} />
                              <path d="M12 6v6l4 2" />
                            </svg>
                          </span>
                          <span>
                            <span style={{ color: T.t3 }}>Échéance · </span>
                            <span style={{ color: deadlineLabel ? T.acc : T.t3 }}>
                              {deadlineLabel ?? "Non définie"}
                            </span>
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pl-1 pt-1">
                        <span
                          className="rounded-full px-2.5 py-1 text-[11px] font-semibold border"
                          style={{
                            background: ps.bg,
                            color: ps.color,
                            borderColor: ps.border,
                          }}
                        >
                          {priorityLabel(task.priority)}
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            className="text-[11px] font-semibold px-2 py-1 rounded-md border transition-opacity hover:opacity-90"
                            style={{ borderColor: T.b2, color: T.t2 }}
                            onClick={() => openEdit(task)}
                          >
                            Modifier
                          </button>
                          <button
                            type="button"
                            className="text-[11px] font-semibold px-2 py-1 rounded-md transition-opacity hover:opacity-90"
                            style={{ background: T.redBg, color: T.redText, border: `1px solid ${T.redText}33` }}
                            onClick={(e) => void handleDelete(task.id, e)}
                          >
                            Supprimer
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
                {list.length === 0 && (
                  <div
                    className="min-h-[88px] rounded-[10px] border border-dashed flex items-center justify-center text-[11px] text-center px-2"
                    style={{ borderColor: T.b2, color: T.t3 }}
                  >
                    Glisser une tâche ici
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto"
          style={{ background: "rgba(0,0,0,0.65)" }}
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-xl border p-5 flex flex-col gap-3 my-8"
            style={{ background: T.bg2, borderColor: T.b1 }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-syne font-bold text-sm" style={{ color: T.t1 }}>
              {editingId != null ? "Modifier la tâche" : "Nouvelle tâche"}
            </h3>
            <label className="flex flex-col gap-1">
              <span className="text-[10px] font-bold uppercase" style={{ color: T.t3 }}>
                Titre *
              </span>
              <input
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                className="rounded-lg border px-3 py-2 text-sm outline-none"
                style={{ background: T.bg3, borderColor: T.b2, color: T.t1 }}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[10px] font-bold uppercase" style={{ color: T.t3 }}>
                Description
              </span>
              <textarea
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                rows={5}
                className="rounded-lg border px-3 py-2 text-sm outline-none resize-y"
                style={{ background: T.bg3, borderColor: T.b2, color: T.t1 }}
                placeholder="Détails, contexte, liens…"
              />
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1">
                <span className="text-[10px] font-bold uppercase" style={{ color: T.t3 }}>
                  Tags
                </span>
                <input
                  value={form.tagsStr}
                  onChange={(e) => setForm((f) => ({ ...f, tagsStr: e.target.value }))}
                  className="rounded-lg border px-3 py-2 text-sm outline-none"
                  style={{ background: T.bg3, borderColor: T.b2, color: T.t1 }}
                  placeholder="ex. Média, Urgent, Suivi (séparés par des virgules)"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[10px] font-bold uppercase" style={{ color: T.t3 }}>
                  Échéance (deadline)
                </span>
                <input
                  type="date"
                  value={form.due}
                  onChange={(e) => setForm((f) => ({ ...f, due: e.target.value }))}
                  className="rounded-lg border px-3 py-2 text-sm outline-none"
                  style={{ background: T.bg3, borderColor: T.b2, color: T.t1 }}
                />
              </label>
            </div>
            <label className="flex flex-col gap-1">
              <span className="text-[10px] font-bold uppercase" style={{ color: T.t3 }}>
                Priorité
              </span>
              <select
                value={form.priority}
                onChange={(e) =>
                  setForm((f) => ({ ...f, priority: e.target.value as TaskPriority }))
                }
                className="rounded-lg border px-3 py-2 text-sm outline-none cursor-pointer"
                style={{ background: T.bg3, borderColor: T.b2, color: T.t1 }}
              >
                <option value="low">Basse</option>
                <option value="normal">Normale</option>
                <option value="high">Haute</option>
              </select>
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                className="text-sm font-semibold px-3 py-2"
                style={{ color: T.t3 }}
                onClick={() => setModalOpen(false)}
              >
                Annuler
              </button>
              <button
                type="button"
                className="text-sm font-semibold px-4 py-2 rounded-lg disabled:opacity-50"
                style={{ background: T.acc, color: "#0a0a0a" }}
                disabled={saving || !form.title.trim()}
                onClick={() => void handleSave()}
              >
                {saving ? "…" : editingId != null ? "Enregistrer" : "Créer"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
