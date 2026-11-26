import { useState } from 'react'
import { Calendar, Clock, Link } from 'lucide-react'
import { mockAppointments, users } from '../data'
import { Btn, SectionLabel } from '../components'
import type { Page } from '../types'

interface AgendaProps { onNavigate: (page: Page, leadId?: string) => void }

export function Agenda({ onNavigate }: AgendaProps) {
  const [closerId, setCloserId] = useState('')
  const [newDate, setNewDate] = useState('')
  const [newLead, setNewLead] = useState('')
  const [newCloser, setNewCloser] = useState('u2')

  const closers = users.filter(u => u.role === 'closer')

  const grouped = mockAppointments.reduce<Record<string, typeof mockAppointments>>((acc, appt) => {
    const day = new Date(appt.scheduled_at).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
    if (!acc[day]) acc[day] = []
    acc[day].push(appt)
    return acc
  }, {})

  const statusColor: Record<string, string> = {
    confirmed: '#EF9F27', pending: '#378ADD', done: '#1D9E75', no_show: '#E24B4A', cancelled: '#5f5e5a',
  }
  const statusLabel: Record<string, string> = {
    confirmed: 'Confirmé', pending: 'En attente', done: 'Terminé', no_show: 'No-show', cancelled: 'Annulé',
  }

  return (
    <div style={{ padding: '24px 28px', height: '100%', overflowY: 'auto', display: 'grid', gridTemplateColumns: '1fr 300px', gap: 24 }}>
      {/* Left: appointments */}
      <div>
        <SectionLabel>RDV planifiés</SectionLabel>
        {Object.entries(grouped).map(([day, appts]) => (
          <div key={day} style={{ marginBottom: 24 }}>
            <div style={{ fontSize: 12, fontWeight: 500, color: '#9c9a92', marginBottom: 12, textTransform: 'capitalize', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Calendar size={12} style={{ color: '#EF9F27' }} />
              {day}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {appts.map(appt => {
                const time = new Date(appt.scheduled_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
                const color = statusColor[appt.status] ?? '#5f5e5a'
                return (
                  <div key={appt.id} style={{ display: 'flex', gap: 12, alignItems: 'stretch' }}>
                    <div style={{ fontSize: 12, color: '#9c9a92', paddingTop: 6, width: 40, textAlign: 'right', flexShrink: 0, fontWeight: 500 }}>{time}</div>
                    <div style={{ width: 3, background: color, borderRadius: 2, flexShrink: 0, margin: '2px 0' }} />
                    <div style={{ flex: 1, background: '#1a1917', border: `1px solid ${appt.status === 'confirmed' ? '#854F0B' : '#333330'}`, borderRadius: 10, padding: '12px 16px' }}>
                      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 6 }}>
                        <div>
                          <div style={{ fontSize: 14, fontWeight: 500, color: '#e8e6df', marginBottom: 2 }}>{appt.lead_name}</div>
                          <div style={{ fontSize: 12, color: '#9c9a92', display: 'flex', alignItems: 'center', gap: 6 }}>
                            <Clock size={11} />
                            {appt.duration_minutes} min · Closer : {appt.closer_name}
                          </div>
                        </div>
                        <span style={{ fontSize: 10, fontWeight: 600, letterSpacing: '.05em', padding: '3px 8px', borderRadius: 10, background: `${color}18`, color, border: `1px solid ${color}33` }}>
                          {statusLabel[appt.status]}
                        </span>
                      </div>
                      {appt.notes && <div style={{ fontSize: 12, color: '#9c9a92', marginBottom: 8, fontStyle: 'italic' }}>{appt.notes}</div>}
                      <div style={{ display: 'flex', gap: 6 }}>
                        {appt.meeting_link && (
                          <Btn size="sm" variant="primary">
                            <Link size={11} /> Rejoindre
                          </Btn>
                        )}
                        <Btn size="sm" onClick={() => onNavigate('lead-detail', appt.lead_id)}>Fiche lead</Btn>
                        {appt.status === 'confirmed' && <Btn size="sm" variant="danger">No-show</Btn>}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Right: new appointment form */}
      <div>
        <SectionLabel>Poser un RDV</SectionLabel>
        <div style={{ background: '#1a1917', border: '1px solid #333330', borderRadius: 10, padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: 14 }}>
          {[
            { label: 'Entreprise / Lead', content: <input value={newLead} onChange={e => setNewLead(e.target.value)} placeholder="Nom de l'entreprise..." style={{ width: '100%', padding: '8px 10px', background: '#232220', border: '1px solid #333330', borderRadius: 7, color: '#e8e6df', fontSize: 12, outline: 'none' }} /> },
            { label: 'Closer assigné', content: (
              <select value={newCloser} onChange={e => setNewCloser(e.target.value)}
                style={{ width: '100%', padding: '8px 10px', background: '#232220', border: '1px solid #333330', borderRadius: 7, color: '#e8e6df', fontSize: 12, outline: 'none' }}>
                {closers.map(c => <option key={c.id} value={c.id}>{c.full_name}</option>)}
              </select>
            )},
            { label: 'Date & heure', content: <input type="datetime-local" value={newDate} onChange={e => setNewDate(e.target.value)} style={{ width: '100%', padding: '8px 10px', background: '#232220', border: '1px solid #333330', borderRadius: 7, color: '#e8e6df', fontSize: 12, outline: 'none' }} /> },
            { label: 'Type', content: (
              <select style={{ width: '100%', padding: '8px 10px', background: '#232220', border: '1px solid #333330', borderRadius: 7, color: '#e8e6df', fontSize: 12, outline: 'none' }}>
                <option value="closing_call">Appel de closing</option>
                <option value="qualification">Qualification</option>
                <option value="follow_up">Follow-up</option>
              </select>
            )},
            { label: 'Lien de réunion', content: <input placeholder="https://meet.google.com/..." style={{ width: '100%', padding: '8px 10px', background: '#232220', border: '1px solid #333330', borderRadius: 7, color: '#e8e6df', fontSize: 12, outline: 'none' }} /> },
          ].map(f => (
            <div key={f.label}>
              <div style={{ fontSize: 10, fontWeight: 600, letterSpacing: '.07em', textTransform: 'uppercase', color: '#5f5e5a', marginBottom: 6 }}>{f.label}</div>
              {f.content}
            </div>
          ))}
          <Btn variant="primary" style={{ justifyContent: 'center', marginTop: 4 }}>Confirmer le RDV</Btn>
        </div>

        <div style={{ marginTop: 20 }}>
          <SectionLabel>Filtrer par closer</SectionLabel>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <button onClick={() => setCloserId('')}
              style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px', borderRadius: 7, border: closerId === '' ? '1px solid #854F0B' : '1px solid transparent', background: closerId === '' ? '#1e1800' : 'transparent', cursor: 'pointer', color: closerId === '' ? '#EF9F27' : '#9c9a92', fontSize: 12 }}>
              Tous les closers
            </button>
            {closers.map(c => (
              <button key={c.id} onClick={() => setCloserId(c.id)}
                style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px', borderRadius: 7, border: closerId === c.id ? '1px solid #854F0B' : '1px solid transparent', background: closerId === c.id ? '#1e1800' : 'transparent', cursor: 'pointer', color: closerId === c.id ? '#EF9F27' : '#9c9a92', fontSize: 12 }}>
                <div style={{ width: 24, height: 24, borderRadius: '50%', background: '#1e1800', border: '1px solid #854F0B', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 600, color: '#EF9F27' }}>{c.initials}</div>
                {c.full_name}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
