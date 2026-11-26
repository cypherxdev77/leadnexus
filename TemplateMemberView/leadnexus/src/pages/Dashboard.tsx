import { TrendingUp, Calendar, Phone, AlertCircle } from 'lucide-react'
import { mockLeads, mockAppointments, currentUser } from '../data'
import { StatusBadge, ScoreDots, Btn, SectionLabel } from '../components'
import type { Page } from '../types'

interface DashboardProps { onNavigate: (page: Page, leadId?: string) => void }

export function Dashboard({ onNavigate }: DashboardProps) {
  const myLeads = mockLeads.filter(l => l.assigned_to === currentUser.id)
  const rdvLeads = myLeads.filter(l => l.status === 'rdv').length
  const contacted = myLeads.filter(l => l.contact_attempts.length > 0)
  const answered = contacted.filter(l => l.contact_attempts.some(a => a.outcome === 'answered' || a.outcome === 'interested'))
  const contactRate = contacted.length > 0 ? Math.round((answered.length / contacted.length) * 100) : 0
  const noShows = mockAppointments.filter(a => a.status === 'no_show').length
  const todayAppts = mockAppointments.filter(a => {
    const d = new Date(a.scheduled_at)
    const today = new Date()
    return d.toDateString() === today.toDateString()
  })
  const priorityLeads = myLeads
    .filter(l => l.status !== 'kol' && l.status !== 'nc')
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)

  const stats = [
    { label: 'Leads assignés', value: myLeads.length, sub: 'À traiter', color: '#EF9F27', icon: <TrendingUp size={14} /> },
    { label: 'RDV posés', value: rdvLeads, sub: 'Cette semaine', color: '#1D9E75', icon: <Calendar size={14} /> },
    { label: 'Taux de contact', value: `${contactRate}%`, sub: 'Tentatives abouties', color: '#378ADD', icon: <Phone size={14} /> },
    { label: 'No-shows', value: noShows, sub: 'Ce mois', color: '#E24B4A', icon: <AlertCircle size={14} /> },
  ]

  return (
    <div style={{ padding: '24px 28px', overflowY: 'auto', height: '100%' }}>
      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0,1fr))', gap: 12, marginBottom: 28 }}>
        {stats.map(s => (
          <div key={s.label} style={{ background: '#1a1917', border: '1px solid #333330', borderRadius: 10, padding: '16px 18px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 10, fontWeight: 600, letterSpacing: '.07em', textTransform: 'uppercase', color: '#5f5e5a', marginBottom: 10 }}>
              <span style={{ color: s.color }}>{s.icon}</span>
              {s.label}
            </div>
            <div style={{ fontSize: 28, fontWeight: 600, color: s.color, lineHeight: 1, marginBottom: 4 }}>{s.value}</div>
            <div style={{ fontSize: 11, color: '#5f5e5a' }}>{s.sub}</div>
          </div>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: 20 }}>
        {/* Priority leads */}
        <div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
            <SectionLabel>Leads prioritaires</SectionLabel>
            <Btn size="sm" variant="ghost" onClick={() => onNavigate('leads')} style={{ fontSize: 11, color: '#EF9F27' }}>Voir tous →</Btn>
          </div>
          <div style={{ background: '#1a1917', border: '1px solid #333330', borderRadius: 10, overflow: 'hidden' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  {['Entreprise', 'Statut', 'Score', 'Dernière action', ''].map(h => (
                    <th key={h} style={{ padding: '10px 14px', textAlign: 'left', fontSize: 10, fontWeight: 600, letterSpacing: '.07em', textTransform: 'uppercase', color: '#5f5e5a', borderBottom: '1px solid #333330' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {priorityLeads.map((lead, i) => {
                  const lastAttempt = lead.contact_attempts[0]
                  return (
                    <tr key={lead.id} style={{ borderBottom: i < priorityLeads.length - 1 ? '1px solid #333330' : 'none', transition: 'background .1s', cursor: 'pointer' }}
                      onMouseEnter={e => (e.currentTarget.style.background = '#232220')}
                      onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                      onClick={() => onNavigate('lead-detail', lead.id)}>
                      <td style={{ padding: '12px 14px' }}>
                        <div style={{ fontWeight: 500, fontSize: 13, color: '#e8e6df' }}>{lead.company_name}</div>
                        <div style={{ fontSize: 11, color: '#5f5e5a', marginTop: 1 }}>{lead.url || '—'}</div>
                      </td>
                      <td style={{ padding: '12px 14px' }}><StatusBadge status={lead.status} /></td>
                      <td style={{ padding: '12px 14px' }}><ScoreDots value={lead.score} /></td>
                      <td style={{ padding: '12px 14px', fontSize: 12, color: '#9c9a92' }}>
                        {lastAttempt ? `${lastAttempt.type === 'call' ? 'Appel' : lastAttempt.type === 'vm' ? 'VM' : lastAttempt.type} — ${lastAttempt.outcome === 'interested' ? 'intéressé' : lastAttempt.outcome === 'vm' ? 'VM laissé' : lastAttempt.outcome}` : 'Aucune tentative'}
                      </td>
                      <td style={{ padding: '12px 14px' }}>
                        <Btn size="sm" variant="primary" onClick={e => { e.stopPropagation(); onNavigate('lead-detail', lead.id) }}>Fiche →</Btn>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Today's agenda */}
        <div>
          <SectionLabel>RDV du jour</SectionLabel>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {todayAppts.length === 0 && (
              <div style={{ background: '#1a1917', border: '1px solid #333330', borderRadius: 10, padding: '20px 16px', textAlign: 'center', color: '#5f5e5a', fontSize: 13 }}>
                Aucun RDV aujourd'hui
              </div>
            )}
            {todayAppts.map(appt => {
              const time = new Date(appt.scheduled_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
              const accentColor = appt.status === 'confirmed' ? '#EF9F27' : '#378ADD'
              return (
                <div key={appt.id} style={{ display: 'flex', gap: 12, alignItems: 'stretch' }}>
                  <div style={{ fontSize: 11, color: '#9c9a92', paddingTop: 4, minWidth: 36, textAlign: 'right', flexShrink: 0 }}>{time}</div>
                  <div style={{ width: 3, background: accentColor, borderRadius: 2, flexShrink: 0 }} />
                  <div style={{ flex: 1, background: '#1a1917', border: `1px solid ${appt.status === 'confirmed' ? '#854F0B' : '#333330'}`, borderRadius: 8, padding: '10px 13px', cursor: 'pointer' }}
                    onClick={() => onNavigate('lead-detail', appt.lead_id)}>
                    <div style={{ fontWeight: 500, fontSize: 13, marginBottom: 3 }}>{appt.lead_name}</div>
                    <div style={{ fontSize: 11, color: '#9c9a92', marginBottom: 8 }}>Closer : {appt.closer_name} · {appt.duration_minutes} min</div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      {appt.meeting_link && <Btn size="sm" variant="primary" onClick={e => e.stopPropagation()}>Rejoindre</Btn>}
                      <Btn size="sm" onClick={e => { e.stopPropagation(); onNavigate('lead-detail', appt.lead_id) }}>Fiche</Btn>
                    </div>
                  </div>
                </div>
              )
            })}
            <Btn variant="ghost" style={{ marginTop: 4, justifyContent: 'center', color: '#5f5e5a', fontSize: 12 }} onClick={() => onNavigate('agenda')}>
              Voir l'agenda complet →
            </Btn>
          </div>
        </div>
      </div>
    </div>
  )
}
