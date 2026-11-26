import { useState } from 'react'
import { Plus, X } from 'lucide-react'
import { mockTasks } from '../data'
import { PriorityTag, Btn, SectionLabel } from '../components'
import type { Task, TaskStatus, TaskPriority, Page } from '../types'

interface TachesProps { onNavigate: (page: Page, leadId?: string) => void }

const COLUMNS: { key: TaskStatus; label: string; color: string }[] = [
  { key: 'todo',        label: 'À faire',   color: '#EF9F27' },
  { key: 'in_progress', label: 'En cours',  color: '#378ADD' },
  { key: 'done',        label: 'Terminées', color: '#1D9E75' },
]

export function Taches({ onNavigate }: TachesProps) {
  const [tasks, setTasks] = useState<Task[]>(mockTasks)
  const [showForm, setShowForm] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newPriority, setNewPriority] = useState<TaskPriority>('normal')
  const [newDesc, setNewDesc] = useState('')
  const [dragging, setDragging] = useState<string | null>(null)
  const [dragOver, setDragOver] = useState<TaskStatus | null>(null)

  const grouped = (status: TaskStatus) => tasks.filter(t => t.status === status)

  function moveTask(id: string, newStatus: TaskStatus) {
    setTasks(prev => prev.map(t => t.id === id ? { ...t, status: newStatus } : t))
  }

  function addTask() {
    if (!newTitle.trim()) return
    const t: Task = {
      id: `t${Date.now()}`, title: newTitle, description: newDesc,
      lead_id: null, lead_name: null, assigned_to: 'u1',
      status: 'todo', priority: newPriority, due_date: null,
      created_at: new Date().toISOString(),
    }
    setTasks(prev => [t, ...prev])
    setNewTitle(''); setNewDesc(''); setShowForm(false)
  }

  function deleteTask(id: string) {
    setTasks(prev => prev.filter(t => t.id !== id))
  }

  return (
    <div style={{ padding: '24px 28px', height: '100%', display: 'flex', flexDirection: 'column', gap: 16, overflow: 'hidden' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <SectionLabel>Kanban — {tasks.length} tâches</SectionLabel>
        <Btn variant="primary" size="sm" onClick={() => setShowForm(!showForm)}><Plus size={12} />Nouvelle tâche</Btn>
      </div>

      {showForm && (
        <div style={{ background: '#1a1917', border: '1px solid #854F0B', borderRadius: 10, padding: '16px 18px', display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <div style={{ flex: '1 1 200px' }}>
            <div style={{ fontSize: 10, fontWeight: 600, letterSpacing: '.07em', textTransform: 'uppercase', color: '#5f5e5a', marginBottom: 5 }}>Titre</div>
            <input value={newTitle} onChange={e => setNewTitle(e.target.value)} placeholder="Titre de la tâche..."
              style={{ width: '100%', padding: '8px 10px', background: '#232220', border: '1px solid #333330', borderRadius: 7, color: '#e8e6df', fontSize: 12, outline: 'none' }}
              onKeyDown={e => e.key === 'Enter' && addTask()}
            />
          </div>
          <div>
            <div style={{ fontSize: 10, fontWeight: 600, letterSpacing: '.07em', textTransform: 'uppercase', color: '#5f5e5a', marginBottom: 5 }}>Priorité</div>
            <select value={newPriority} onChange={e => setNewPriority(e.target.value as TaskPriority)}
              style={{ padding: '8px 10px', background: '#232220', border: '1px solid #333330', borderRadius: 7, color: '#e8e6df', fontSize: 12, outline: 'none' }}>
              <option value="low">Bas</option>
              <option value="normal">Normal</option>
              <option value="high">Haute</option>
              <option value="urgent">Urgent</option>
            </select>
          </div>
          <div style={{ flex: '2 1 260px' }}>
            <div style={{ fontSize: 10, fontWeight: 600, letterSpacing: '.07em', textTransform: 'uppercase', color: '#5f5e5a', marginBottom: 5 }}>Description</div>
            <input value={newDesc} onChange={e => setNewDesc(e.target.value)} placeholder="Description..."
              style={{ width: '100%', padding: '8px 10px', background: '#232220', border: '1px solid #333330', borderRadius: 7, color: '#e8e6df', fontSize: 12, outline: 'none' }}
            />
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <Btn variant="primary" onClick={addTask}>Ajouter</Btn>
            <Btn onClick={() => setShowForm(false)}>Annuler</Btn>
          </div>
        </div>
      )}

      <div style={{ display: 'flex', gap: 14, flex: 1, overflow: 'hidden' }}>
        {COLUMNS.map(col => {
          const colTasks = grouped(col.key)
          const isDragTarget = dragOver === col.key
          return (
            <div key={col.key}
              onDragOver={e => { e.preventDefault(); setDragOver(col.key) }}
              onDragLeave={() => setDragOver(null)}
              onDrop={() => { if (dragging) { moveTask(dragging, col.key); setDragging(null); setDragOver(null) } }}
              style={{ flex: 1, background: isDragTarget ? '#1e1800' : '#1a1917', border: `1px solid ${isDragTarget ? '#854F0B' : '#333330'}`, borderRadius: 10, display: 'flex', flexDirection: 'column', overflow: 'hidden', transition: 'all .15s' }}>
              <div style={{ padding: '12px 14px', borderBottom: '1px solid #333330', display: 'flex', alignItems: 'center', gap: 8 }}>
                <div style={{ width: 8, height: 8, borderRadius: '50%', background: col.color, flexShrink: 0 }} />
                <span style={{ fontSize: 13, fontWeight: 500, color: '#e8e6df' }}>{col.label}</span>
                <span style={{ fontSize: 11, background: '#232220', borderRadius: 10, padding: '1px 7px', color: '#5f5e5a', marginLeft: 'auto' }}>{colTasks.length}</span>
              </div>
              <div style={{ flex: 1, overflowY: 'auto', padding: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
                {colTasks.length === 0 && (
                  <div style={{ border: '1px dashed #333330', borderRadius: 8, padding: '20px', textAlign: 'center', color: '#5f5e5a', fontSize: 12 }}>
                    Glisser une tâche ici
                  </div>
                )}
                {colTasks.map(task => (
                  <div key={task.id}
                    draggable
                    onDragStart={() => setDragging(task.id)}
                    onDragEnd={() => { setDragging(null); setDragOver(null) }}
                    style={{ background: '#232220', border: `1px solid ${dragging === task.id ? '#854F0B' : '#333330'}`, borderRadius: 8, padding: '11px 12px', cursor: 'grab', opacity: dragging === task.id ? 0.5 : col.key === 'done' ? 0.6 : 1, transition: 'all .12s' }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, marginBottom: 5 }}>
                      <span style={{ fontSize: 13, fontWeight: 500, color: '#e8e6df', lineHeight: 1.3 }}>{task.title}</span>
                      <button onClick={() => deleteTask(task.id)}
                        style={{ background: 'none', border: 'none', color: '#5f5e5a', cursor: 'pointer', padding: 2, flexShrink: 0, lineHeight: 1 }}>
                        <X size={12} />
                      </button>
                    </div>
                    {task.description && <div style={{ fontSize: 11, color: '#9c9a92', marginBottom: 8, lineHeight: 1.4 }}>{task.description}</div>}
                    {task.lead_name && (
                      <div style={{ fontSize: 11, color: '#378ADD', marginBottom: 8, cursor: 'pointer' }}
                        onClick={() => task.lead_id && onNavigate('lead-detail', task.lead_id)}>
                        ↗ {task.lead_name}
                      </div>
                    )}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <PriorityTag priority={task.priority} />
                      {task.due_date && (
                        <span style={{ fontSize: 10, color: new Date(task.due_date) < new Date() ? '#E24B4A' : '#5f5e5a' }}>
                          {new Date(task.due_date).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })}
                        </span>
                      )}
                    </div>
                    <div style={{ display: 'flex', gap: 4, marginTop: 8 }}>
                      {COLUMNS.filter(c => c.key !== col.key).map(c => (
                        <button key={c.key} onClick={() => moveTask(task.id, c.key)}
                          style={{ fontSize: 10, padding: '3px 7px', borderRadius: 5, border: `1px solid ${c.color}33`, background: `${c.color}11`, color: c.color, cursor: 'pointer' }}>
                          → {c.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
