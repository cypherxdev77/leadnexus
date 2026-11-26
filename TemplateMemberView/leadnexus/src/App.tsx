import { useState } from 'react'
import { LayoutDashboard, Users, Calendar, CheckSquare, ChevronRight } from 'lucide-react'
import { currentUser, mockLeads } from './data'
import { Avatar, STATUS_CONFIG } from './components'
import { Dashboard } from './pages/Dashboard'
import { Leads } from './pages/Leads'
import { LeadDetail } from './pages/LeadDetail'
import { Agenda } from './pages/Agenda'
import { Taches } from './pages/Taches'
import type { Page, LeadStatus } from './types'

const PAGE_TITLES: Record<Page, { title: string; sub: string }> = {
  dashboard:   { title: 'Dashboard', sub: 'Vue personnelle — tâches & productivité' },
  leads:       { title: 'Leads', sub: '56 052 leads dans la base' },
  'lead-detail': { title: 'Fiche lead', sub: 'Détail, historique et actions' },
  agenda:      { title: 'Agenda & RDV', sub: 'Vos rendez-vous et planification' },
  taches:      { title: 'Tâches', sub: 'Kanban — glissez les cartes entre colonnes' },
}

const STATUS_COUNTS: Record<LeadStatus, number> = {
  nc: mockLeads.filter(l => l.status === 'nc').length,
  ct: mockLeads.filter(l => l.status === 'ct').length,
  pm: mockLeads.filter(l => l.status === 'pm').length,
  rdv: mockLeads.filter(l => l.status === 'rdv').length,
  kol: mockLeads.filter(l => l.status === 'kol').length,
}

export default function App() {
  const [page, setPage] = useState<Page>('dashboard')
  const [leadId, setLeadId] = useState<string | undefined>()
  const [filterStatus, setFilterStatus] = useState<LeadStatus | undefined>()

  function navigate(p: Page, id?: string, status?: LeadStatus) {
    setPage(p); setLeadId(id); setFilterStatus(status)
  }

  const navItems = [
    { id: 'dashboard' as Page, label: 'Dashboard', icon: <LayoutDashboard size={14} /> },
    { id: 'leads' as Page, label: 'Leads', icon: <Users size={14} /> },
    { id: 'agenda' as Page, label: 'Agenda & RDV', icon: <Calendar size={14} /> },
    { id: 'taches' as Page, label: 'Tâches', icon: <CheckSquare size={14} /> },
  ]

  const info = PAGE_TITLES[page]

  return (
    <div style={{ display: 'flex', height: '100vh', overflow: 'hidden', background: '#111110', color: '#e8e6df', fontFamily: "'DM Sans','Segoe UI',system-ui,sans-serif" }}>
      {/* SIDEBAR */}
      <div style={{ width: 196, flexShrink: 0, background: '#1a1917', borderRight: '1px solid #2a2926', display: 'flex', flexDirection: 'column' }}>
        <div style={{ padding: '18px 18px 14px', borderBottom: '1px solid #2a2926', marginBottom: 8 }}>
          <div style={{ fontSize: 15, fontWeight: 700, letterSpacing: '.01em', color: '#e8e6df' }}>LEAD<span style={{ color: '#EF9F27' }}>NEXUS</span></div>
          <div style={{ fontSize: 10, color: '#5f5e5a', letterSpacing: '.1em', marginTop: 2, textTransform: 'uppercase' }}>Espace membre</div>
        </div>
        <div style={{ padding: '0 8px' }}>
          {navItems.map(item => {
            const active = page === item.id || (item.id === 'leads' && page === 'lead-detail')
            return (
              <button key={item.id} onClick={() => navigate(item.id)}
                style={{ display: 'flex', alignItems: 'center', gap: 9, width: '100%', padding: '8px 12px', borderRadius: 7, border: 'none', background: active ? '#232220' : 'transparent', color: active ? '#e8e6df' : '#9c9a92', fontSize: 13, cursor: 'pointer', marginBottom: 2, textAlign: 'left', borderLeft: active ? '2px solid #EF9F27' : '2px solid transparent', transition: 'all .12s', fontFamily: 'inherit' }}>
                <span style={{ color: active ? '#EF9F27' : '#5f5e5a', display: 'flex' }}>{item.icon}</span>
                {item.label}
              </button>
            )
          })}
        </div>
        <div style={{ padding: '16px 16px 8px', marginTop: 8 }}>
          <div style={{ fontSize: 10, fontWeight: 600, letterSpacing: '.09em', textTransform: 'uppercase', color: '#5f5e5a', marginBottom: 8 }}>Leads classement</div>
          {(Object.keys(STATUS_CONFIG) as LeadStatus[]).map(s => {
            const cfg = STATUS_CONFIG[s]
            const count = STATUS_COUNTS[s]
            return (
              <button key={s} onClick={() => navigate('leads', undefined, s)}
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', padding: '6px 8px', borderRadius: 6, border: 'none', background: 'transparent', cursor: 'pointer', marginBottom: 1, transition: 'background .12s', fontFamily: 'inherit' }}
                onMouseEnter={e => (e.currentTarget.style.background = '#232220')}
                onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}>
                <span style={{ fontSize: 12, color: '#9c9a92', display: 'flex', alignItems: 'center', gap: 7 }}>
                  <div style={{ width: 6, height: 6, borderRadius: '50%', background: cfg.color, flexShrink: 0 }} />
                  {cfg.label}
                </span>
                <span style={{ fontSize: 11, color: s === 'rdv' ? '#EF9F27' : s === 'kol' ? '#E24B4A' : '#5f5e5a', fontWeight: s === 'rdv' ? 600 : 400 }}>{count}</span>
              </button>
            )
          })}
        </div>
        <div style={{ marginTop: 'auto', padding: 12, borderTop: '1px solid #2a2926' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 9, padding: '8px 10px', borderRadius: 8, background: '#232220' }}>
            <Avatar initials={currentUser.initials} size={30} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 12, fontWeight: 500, color: '#e8e6df', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{currentUser.full_name}</div>
              <div style={{ fontSize: 10, color: '#5f5e5a', textTransform: 'capitalize' }}>{currentUser.role}</div>
            </div>
            <ChevronRight size={12} style={{ color: '#5f5e5a', flexShrink: 0 }} />
          </div>
        </div>
      </div>

      {/* MAIN */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 24px', borderBottom: '1px solid #2a2926', background: '#1a1917', flexShrink: 0 }}>
          <div>
            <div style={{ fontSize: 16, fontWeight: 500, color: '#e8e6df' }}>{info.title}</div>
            <div style={{ fontSize: 12, color: '#5f5e5a', marginTop: 1 }}>{info.sub}</div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '6px 12px', borderRadius: 7, border: '1px solid #2a2926', fontSize: 12, color: '#9c9a92' }}>
              <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#1D9E75' }} />
              En ligne
            </div>
            <button onClick={() => navigate('leads')}
              style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '7px 14px', borderRadius: 7, border: '1px solid #EF9F27', background: '#EF9F27', color: '#1a1200', fontFamily: 'inherit', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>
              + Nouveau lead
            </button>
          </div>
        </div>
        <div style={{ flex: 1, overflow: 'hidden' }}>
          {page === 'dashboard'   && <Dashboard onNavigate={navigate} />}
          {page === 'leads'       && <Leads onNavigate={navigate} filterStatus={filterStatus} />}
          {page === 'lead-detail' && leadId && <LeadDetail leadId={leadId} onNavigate={navigate} />}
          {page === 'agenda'      && <Agenda onNavigate={navigate} />}
          {page === 'taches'      && <Taches onNavigate={navigate} />}
        </div>
      </div>
    </div>
  )
}
