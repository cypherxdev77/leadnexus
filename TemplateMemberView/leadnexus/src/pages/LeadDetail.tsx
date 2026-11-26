import { useState } from 'react'
import { ArrowLeft, Phone, Globe, Mail, Building, Clock, Calendar, Plus } from 'lucide-react'
import { mockLeads, users } from '../data'
import { StatusBadge, Btn, Avatar, Divider, SectionLabel, STATUS_CONFIG } from '../components'
import type { LeadStatus, Page, ContactType, ContactOutcome } from '../types'

interface LeadDetailProps { leadId: string; onNavigate: (page: Page, leadId?: string) => void }

const OUTCOME_LABELS: Record<ContactOutcome, string> = {
  answered: 'Décroché', vm: 'VM laissé', no_answer: 'Pas de réponse', refused: 'Refus', interested: 'Intéressé',
}
const TYPE_LABELS: Record<ContactType, string> = {
  call: 'Appel', vm: 'Messagerie', email: 'Email', sms: 'SMS',
}
const TYPE_COLORS: Record<ContactOutcome, string> = {
  answered: '#378ADD', vm: '#9c9a92', no_answer: '#5f5e5a', refused: '#E24B4A', interested: '#1D9E75',
}

export function LeadDetail({ leadId, onNavigate }: LeadDetailProps) {
  const lead = mockLeads.find(l => l.id === leadId)
  const [status, setStatus] = useState<LeadStatus>(lead?.status ?? 'nc')
  const [score, setScore] = useState(lead?.score ?? 0)
  const [note, setNote] = useState('')
  const [showRdvForm, setShowRdvForm] = useState(false)
  const [rdvCloser, setRdvCloser] = useState('u2')
  const [rdvDate, setRdvDate] = useState('')
  const [hoveredScore, setHoveredScore] = useState<number | null>(null)

  if (!lead) return <div style={{ padding: 32, color: '#5f5e5a' }}>Lead introuvable</div>

  const closers = users.filter(u => u.role === 'closer')
  const displayScore = hoveredScore !== null ? hoveredScore : score

  return (
    <div style={{ padding: '24px 28px', overflowY: 'auto', height: '100%' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 16, marginBottom: 24 }}>
        <Btn variant="ghost" size="sm" onClick={() => onNavigate('leads')} style={{ color: '#9c9a92', padding: '6px 8px' }}>
          <ArrowLeft size={14} /> Retour
        </Btn>
        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <h1 style={{ fontSize: 20, fontWeight: 600, color: '#e8e6df', margin: 0 }}>{lead.company_name}</h1>
            <StatusBadge status={status} />
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              {Array.from({ length: 5 }, (_, i) => (
                <span key={i}
                  onMouseEnter={() => setHoveredScore(i + 1)}
                  onMouseLeave={() => setHoveredScore(null)}
                  onClick={() => setScore(i + 1)}
                  style={{ width: 10, height: 10, borderRadius: '50%', cursor: 'pointer', flexShrink: 0, transition: 'background .1s, transform .1s', transform: hoveredScore !== null && i < hoveredScore ? 'scale(1.2)' : 'scale(1)', background: i < displayScore ? '#EF9F27' : '#2a2926', border: i < displayScore ? 'none' : '1px solid #3d3d3a' }}
                />
              ))}
              <span style={{ fontSize: 11, color: '#9c9a92', marginLeft: 2 }}>Score {score}/5</span>
            </div>
          </div>
          <div style={{ fontSize: 12, color: '#5f5e5a', marginTop: 4 }}>
            {lead.url && <a href={`https://${lead.url}`} target="_blank" rel="noreferrer" style={{ color: '#378ADD', marginRight: 12 }}>{lead.url}</a>}
            Assigné à {lead.assigned_name ?? 'Non assigné'} · {lead.contact_attempts.length} tentative{lead.contact_attempts.length !== 1 ? 's' : ''}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {lead.status !== 'kol' && <Btn variant="primary" onClick={() => setShowRdvForm(!showRdvForm)}><Calendar size={13} /> Poser un RDV</Btn>}
          <Btn><Phone size={13} /> Appeler</Btn>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 360px', gap: 20 }}>
        {/* Left column */}
        <div>
          {/* Info card */}
          <div style={{ background: '#1a1917', border: '1px solid #333330', borderRadius: 10, padding: '18px 20px', marginBottom: 16 }}>
            <SectionLabel>Informations</SectionLabel>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px 24px' }}>
              {[
                { icon: <Phone size={12} />, label: 'Téléphone', value: lead.phone || '—' },
                { icon: <Mail size={12} />, label: 'Email', value: lead.email || '—' },
                { icon: <Globe size={12} />, label: 'Site web', value: lead.url || '—', isLink: !!lead.url },
                { icon: <Building size={12} />, label: 'Secteur', value: lead.sector || '—' },
                { icon: <Building size={12} />, label: 'Taille', value: lead.size_estimate || '—' },
                { icon: <Clock size={12} />, label: 'Source', value: lead.source || '—' },
              ].map(f => (
                <div key={f.label} style={{ padding: '8px 0', borderBottom: '1px solid #232220' }}>
                  <div style={{ fontSize: 10, color: '#5f5e5a', fontWeight: 600, letterSpacing: '.06em', textTransform: 'uppercase', marginBottom: 3, display: 'flex', alignItems: 'center', gap: 5 }}>
                    <span style={{ color: '#3d3d3a' }}>{f.icon}</span>{f.label}
                  </div>
                  {f.isLink
                    ? <a href={`https://${f.value}`} target="_blank" rel="noreferrer" style={{ fontSize: 13, color: '#378ADD', textDecoration: 'none' }}>{f.value}</a>
                    : <div style={{ fontSize: 13, color: '#e8e6df' }}>{f.value}</div>
                  }
                </div>
              ))}
            </div>
          </div>

          {/* Timeline */}
          <div style={{ background: '#1a1917', border: '1px solid #333330', borderRadius: 10, padding: '18px 20px' }}>
            <SectionLabel>Historique des actions</SectionLabel>
            {lead.contact_attempts.length === 0 && (
              <div style={{ color: '#5f5e5a', fontSize: 13, padding: '12px 0' }}>Aucune tentative de contact</div>
            )}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
              {lead.contact_attempts.map((attempt, i) => {
                const date = new Date(attempt.created_at)
                const timeStr = date.toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
                return (
                  <div key={attempt.id} style={{ display: 'flex', gap: 12, paddingBottom: i < lead.contact_attempts.length - 1 ? 16 : 0 }}>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flexShrink: 0 }}>
                      <div style={{ width: 10, height: 10, borderRadius: '50%', background: TYPE_COLORS[attempt.outcome], marginTop: 3, flexShrink: 0 }} />
                      {i < lead.contact_attempts.length - 1 && <div style={{ width: 1, flex: 1, background: '#333330', marginTop: 4 }} />}
                    </div>
                    <div style={{ flex: 1, paddingBottom: i < lead.contact_attempts.length - 1 ? 4 : 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 3 }}>
                        <span style={{ fontSize: 12, fontWeight: 500, color: '#e8e6df' }}>{TYPE_LABELS[attempt.type]}</span>
                        <span style={{ fontSize: 11, padding: '1px 7px', borderRadius: 10, background: `${TYPE_COLORS[attempt.outcome]}18`, color: TYPE_COLORS[attempt.outcome], border: `1px solid ${TYPE_COLORS[attempt.outcome]}33` }}>
                          {OUTCOME_LABELS[attempt.outcome]}
                        </span>
                      </div>
                      {attempt.notes && <div style={{ fontSize: 12, color: '#9c9a92', marginBottom: 3 }}>{attempt.notes}</div>}
                      <div style={{ fontSize: 11, color: '#5f5e5a' }}>{timeStr} · {attempt.user_name}</div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>

        {/* Right column */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Update status */}
          <div style={{ background: '#1a1917', border: '1px solid #333330', borderRadius: 10, padding: '18px 20px' }}>
            <SectionLabel>Mettre à jour</SectionLabel>
            <div style={{ marginBottom: 10 }}>
              <div style={{ fontSize: 11, color: '#5f5e5a', marginBottom: 6 }}>Statut</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {(Object.keys(STATUS_CONFIG) as LeadStatus[]).map(s => {
                  const cfg = STATUS_CONFIG[s]
                  return (
                    <button key={s} onClick={() => setStatus(s)}
                      style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px', borderRadius: 7, border: status === s ? `1px solid ${cfg.border}` : '1px solid transparent', background: status === s ? cfg.bg : 'transparent', cursor: 'pointer', textAlign: 'left', transition: 'all .12s' }}>
                      <div style={{ width: 8, height: 8, borderRadius: '50%', background: cfg.color, flexShrink: 0 }} />
                      <span style={{ fontSize: 12, color: status === s ? cfg.color : '#9c9a92', fontWeight: status === s ? 500 : 400 }}>{cfg.label}</span>
                    </button>
                  )
                })}
              </div>
            </div>
            <Divider />
            <div>
              <div style={{ fontSize: 11, color: '#5f5e5a', marginBottom: 6 }}>Note post-appel</div>
              <textarea value={note} onChange={e => setNote(e.target.value)}
                placeholder="Objections, contexte, prochaine étape..."
                style={{ width: '100%', minHeight: 80, background: '#232220', border: '1px solid #333330', borderRadius: 7, padding: '9px 12px', color: '#e8e6df', fontSize: 12, outline: 'none', resize: 'vertical', fontFamily: 'inherit' }}
              />
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
              <Btn variant="primary" style={{ flex: 1, justifyContent: 'center' }}>Enregistrer</Btn>
            </div>
          </div>

          {/* RDV form */}
          {showRdvForm && (
            <div style={{ background: '#1a1917', border: '1px solid #854F0B', borderRadius: 10, padding: '18px 20px' }}>
              <SectionLabel>Nouveau RDV</SectionLabel>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div>
                  <div style={{ fontSize: 11, color: '#5f5e5a', marginBottom: 5 }}>Closer</div>
                  <select value={rdvCloser} onChange={e => setRdvCloser(e.target.value)}
                    style={{ width: '100%', padding: '8px 10px', background: '#232220', border: '1px solid #333330', borderRadius: 7, color: '#e8e6df', fontSize: 12, outline: 'none' }}>
                    {closers.map(c => <option key={c.id} value={c.id}>{c.full_name}</option>)}
                  </select>
                </div>
                <div>
                  <div style={{ fontSize: 11, color: '#5f5e5a', marginBottom: 5 }}>Date & heure</div>
                  <input type="datetime-local" value={rdvDate} onChange={e => setRdvDate(e.target.value)}
                    style={{ width: '100%', padding: '8px 10px', background: '#232220', border: '1px solid #333330', borderRadius: 7, color: '#e8e6df', fontSize: 12, outline: 'none' }}
                  />
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <Btn variant="primary" style={{ flex: 1, justifyContent: 'center' }} onClick={() => { setShowRdvForm(false); setStatus('rdv') }}>
                    <Plus size={12} /> Confirmer
                  </Btn>
                  <Btn onClick={() => setShowRdvForm(false)}>Annuler</Btn>
                </div>
              </div>
            </div>
          )}

          {/* Existing appointments */}
          {lead.appointments.length > 0 && (
            <div style={{ background: '#1a1917', border: '1px solid #333330', borderRadius: 10, padding: '18px 20px' }}>
              <SectionLabel>RDV planifiés</SectionLabel>
              {lead.appointments.map(appt => {
                const dt = new Date(appt.scheduled_at)
                return (
                  <div key={appt.id} style={{ background: '#1e1800', border: '1px solid #854F0B', borderRadius: 8, padding: '12px 14px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                      <span style={{ fontSize: 13, fontWeight: 500, color: '#EF9F27' }}>
                        {dt.toLocaleString('fr-FR', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                      </span>
                      <span style={{ fontSize: 10, padding: '2px 7px', borderRadius: 10, background: '#232220', color: '#1D9E75', border: '1px solid #052a1e' }}>Confirmé</span>
                    </div>
                    <div style={{ fontSize: 12, color: '#9c9a92' }}>Closer : {appt.closer_name} · {appt.duration_minutes} min</div>
                    {appt.meeting_link && <Btn size="sm" variant="primary" style={{ marginTop: 8 }}>Rejoindre le call</Btn>}
                  </div>
                )
              })}
            </div>
          )}

          {/* Assigned user */}
          <div style={{ background: '#1a1917', border: '1px solid #333330', borderRadius: 10, padding: '18px 20px' }}>
            <SectionLabel>Assigné à</SectionLabel>
            {lead.assigned_name ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Avatar initials={lead.assigned_name.split(' ').map(n => n[0]).join('').slice(0, 2)} />
                <div>
                  <div style={{ fontSize: 13, fontWeight: 500 }}>{lead.assigned_name}</div>
                  <div style={{ fontSize: 11, color: '#5f5e5a' }}>Setter</div>
                </div>
              </div>
            ) : (
              <div style={{ fontSize: 13, color: '#5f5e5a' }}>Non assigné</div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
