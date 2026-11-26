import { useState, useMemo } from 'react'
import { Search, Filter } from 'lucide-react'
import { mockLeads } from '../data'
import { StatusBadge, ScoreDots, Btn } from '../components'
import { STATUS_CONFIG } from '../components'
import type { LeadStatus, Page } from '../types'

const PAGE_SIZE = 5

interface LeadsProps { onNavigate: (page: Page, leadId?: string) => void; filterStatus?: LeadStatus }

export function Leads({ onNavigate, filterStatus }: LeadsProps) {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<LeadStatus | ''>(filterStatus ?? '')
  const [sector, setSector] = useState('')
  const [minScore, setMinScore] = useState(0)
  const [assignFilter, setAssignFilter] = useState<'all' | 'mine' | 'unassigned'>('all')
  const [page, setPage] = useState(1)

  const sectors = [...new Set(mockLeads.map(l => l.sector).filter(Boolean))]

  const filtered = useMemo(() => {
    return mockLeads.filter(l => {
      if (search && !l.company_name.toLowerCase().includes(search.toLowerCase()) && !l.url.toLowerCase().includes(search.toLowerCase()) && !l.phone.includes(search)) return false
      if (status && l.status !== status) return false
      if (sector && l.sector !== sector) return false
      if (l.score < minScore) return false
      if (assignFilter === 'mine' && l.assigned_to !== 'u1') return false
      if (assignFilter === 'unassigned' && l.assigned_to !== null) return false
      return true
    })
  }, [search, status, sector, minScore, assignFilter])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  const statusOptions: { value: LeadStatus | ''; label: string }[] = [
    { value: '', label: 'Tous les statuts' },
    ...Object.entries(STATUS_CONFIG).map(([k, v]) => ({ value: k as LeadStatus, label: v.label }))
  ]

  return (
    <div style={{ padding: '24px 28px', overflowY: 'auto', height: '100%', display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Filters */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: '0 0 220px' }}>
          <Search size={13} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#5f5e5a' }} />
          <input
            value={search} onChange={e => { setSearch(e.target.value); setPage(1) }}
            placeholder="Rechercher..."
            style={{ width: '100%', paddingLeft: 30, paddingRight: 10, paddingTop: 8, paddingBottom: 8, background: '#232220', border: '1px solid #333330', borderRadius: 7, color: '#e8e6df', fontSize: 12, outline: 'none' }}
          />
        </div>
        <select value={status} onChange={e => { setStatus(e.target.value as LeadStatus | ''); setPage(1) }}
          style={{ padding: '8px 10px', background: '#232220', border: '1px solid #333330', borderRadius: 7, color: '#9c9a92', fontSize: 12, outline: 'none', cursor: 'pointer' }}>
          {statusOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <select value={sector} onChange={e => { setSector(e.target.value); setPage(1) }}
          style={{ padding: '8px 10px', background: '#232220', border: '1px solid #333330', borderRadius: 7, color: '#9c9a92', fontSize: 12, outline: 'none', cursor: 'pointer' }}>
          <option value="">Tous les secteurs</option>
          {sectors.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        <select value={minScore} onChange={e => { setMinScore(Number(e.target.value)); setPage(1) }}
          style={{ padding: '8px 10px', background: '#232220', border: '1px solid #333330', borderRadius: 7, color: '#9c9a92', fontSize: 12, outline: 'none', cursor: 'pointer' }}>
          <option value={0}>Score : tous</option>
          <option value={3}>Score ≥ 3</option>
          <option value={4}>Score ≥ 4</option>
          <option value={5}>Score = 5</option>
        </select>
        <div style={{ display: 'flex', gap: 0, border: '1px solid #333330', borderRadius: 7, overflow: 'hidden' }}>
          {[['all', 'Tous'], ['mine', 'Mes leads'], ['unassigned', 'Non assignés']].map(([v, l]) => (
            <button key={v} onClick={() => { setAssignFilter(v as typeof assignFilter); setPage(1) }}
              style={{ padding: '7px 12px', background: assignFilter === v ? '#2a2926' : 'transparent', border: 'none', color: assignFilter === v ? '#EF9F27' : '#9c9a92', fontSize: 12, cursor: 'pointer', borderRight: v !== 'unassigned' ? '1px solid #333330' : 'none' }}>
              {l}
            </button>
          ))}
        </div>
        <div style={{ marginLeft: 'auto', fontSize: 12, color: '#5f5e5a' }}>
          <Filter size={12} style={{ display: 'inline', marginRight: 4 }} />
          {filtered.length} leads
        </div>
      </div>

      {/* Table */}
      <div style={{ background: '#1a1917', border: '1px solid #333330', borderRadius: 10, overflow: 'hidden', flex: 1 }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              {['Entreprise', 'Téléphone', 'Secteur', 'Statut', 'Score', 'Tentatives', 'Actions'].map(h => (
                <th key={h} style={{ padding: '10px 14px', textAlign: 'left', fontSize: 10, fontWeight: 600, letterSpacing: '.07em', textTransform: 'uppercase', color: '#5f5e5a', borderBottom: '1px solid #333330' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {paginated.map((lead, i) => (
              <tr key={lead.id}
                style={{ borderBottom: i < paginated.length - 1 ? '1px solid #333330' : 'none', cursor: 'pointer', transition: 'background .1s' }}
                onMouseEnter={e => (e.currentTarget.style.background = '#232220')}
                onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                onClick={() => onNavigate('lead-detail', lead.id)}>
                <td style={{ padding: '12px 14px' }}>
                  <div style={{ fontWeight: 500, fontSize: 13, color: '#e8e6df' }}>{lead.company_name}</div>
                  <div style={{ fontSize: 11, color: '#5f5e5a', marginTop: 1 }}>{lead.url || '—'}</div>
                </td>
                <td style={{ padding: '12px 14px', fontSize: 12, color: '#9c9a92' }}>{lead.phone || '—'}</td>
                <td style={{ padding: '12px 14px', fontSize: 12, color: '#9c9a92' }}>{lead.sector || '—'}</td>
                <td style={{ padding: '12px 14px' }}><StatusBadge status={lead.status} /></td>
                <td style={{ padding: '12px 14px' }}><ScoreDots value={lead.score} /></td>
                <td style={{ padding: '12px 14px', fontSize: 12, color: '#9c9a92' }}>
                  {lead.contact_attempts.length === 0 ? '0 tentative' : `${lead.contact_attempts.length} × ${lead.contact_attempts[0].type === 'call' ? 'appel' : lead.contact_attempts[0].type}`}
                </td>
                <td style={{ padding: '12px 14px' }}>
                  <div style={{ display: 'flex', gap: 5 }}>
                    <Btn size="sm" onClick={e => { e.stopPropagation(); onNavigate('lead-detail', lead.id) }}>Fiche</Btn>
                    {lead.status !== 'kol' && <Btn size="sm" variant="primary" onClick={e => e.stopPropagation()}>Appeler</Btn>}
                  </div>
                </td>
              </tr>
            ))}
            {paginated.length === 0 && (
              <tr><td colSpan={7} style={{ padding: '32px', textAlign: 'center', color: '#5f5e5a', fontSize: 13 }}>Aucun lead trouvé</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12, color: '#5f5e5a' }}>
        <span>{mockLeads.length.toLocaleString()} leads au total</span>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <Btn size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>← Préc.</Btn>
          <span style={{ padding: '5px 12px', background: '#232220', borderRadius: 6, border: '1px solid #333330' }}>Page {page} / {totalPages}</span>
          <Btn size="sm" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}>Suiv. →</Btn>
        </div>
      </div>
    </div>
  )
}
