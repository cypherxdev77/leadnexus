import type { LeadStatus, TaskPriority } from './types'

// ─── Status config ───────────────────────────────────────────────
export const STATUS_CONFIG: Record<LeadStatus, { label: string; color: string; bg: string; border: string }> = {
  nc:  { label: 'Non contacté', color: '#5f5e5a', bg: '#1a1917', border: '#333330' },
  ct:  { label: 'Contactée',    color: '#378ADD', bg: '#061428', border: '#0c2040' },
  pm:  { label: 'Prometteur',   color: '#1D9E75', bg: '#04201a', border: '#052a1e' },
  rdv: { label: 'RDV posé',     color: '#EF9F27', bg: '#1e1800', border: '#854F0B' },
  kol: { label: 'Disqualifié',  color: '#E24B4A', bg: '#200a0a', border: '#400a0a' },
}

export const PRIORITY_CONFIG: Record<TaskPriority, { label: string; color: string }> = {
  low:    { label: 'Bas',    color: '#5f5e5a' },
  normal: { label: 'Normal', color: '#378ADD' },
  high:   { label: 'Haute',  color: '#EF9F27' },
  urgent: { label: 'Urgent', color: '#E24B4A' },
}

// ─── StatusBadge ────────────────────────────────────────────────
interface StatusBadgeProps { status: LeadStatus }
export function StatusBadge({ status }: StatusBadgeProps) {
  const cfg = STATUS_CONFIG[status]
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center',
      padding: '3px 9px', borderRadius: 12,
      fontSize: 11, fontWeight: 500, letterSpacing: '.01em',
      color: cfg.color, background: cfg.bg,
      border: `1px solid ${cfg.border}`,
      whiteSpace: 'nowrap',
    }}>{cfg.label}</span>
  )
}

// ─── ScoreDots ──────────────────────────────────────────────────
interface ScoreDotsProps { value: number; max?: number; size?: number }
export function ScoreDots({ value, max = 5, size = 8 }: ScoreDotsProps) {
  return (
    <span style={{ display: 'inline-flex', gap: 3, alignItems: 'center' }}>
      {Array.from({ length: max }, (_, i) => (
        <span key={i} style={{
          width: size, height: size, borderRadius: '50%',
          background: i < value ? '#EF9F27' : '#2a2926',
          border: i < value ? 'none' : '1px solid #3d3d3a',
          flexShrink: 0,
          transition: 'background .15s',
        }} />
      ))}
    </span>
  )
}

// ─── Avatar ─────────────────────────────────────────────────────
interface AvatarProps { initials: string; size?: number }
export function Avatar({ initials, size = 28 }: AvatarProps) {
  return (
    <span style={{
      width: size, height: size, borderRadius: '50%',
      background: '#1e1800', border: '1px solid #854F0B',
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
      fontSize: size * 0.38, fontWeight: 600, color: '#EF9F27',
      flexShrink: 0, letterSpacing: '.02em',
    }}>{initials}</span>
  )
}

// ─── PriorityTag ────────────────────────────────────────────────
interface PriorityTagProps { priority: TaskPriority }
export function PriorityTag({ priority }: PriorityTagProps) {
  const cfg = PRIORITY_CONFIG[priority]
  return (
    <span style={{
      fontSize: 10, fontWeight: 600, letterSpacing: '.06em',
      textTransform: 'uppercase', color: cfg.color,
      border: `1px solid ${cfg.color}22`,
      background: `${cfg.color}11`,
      padding: '2px 7px', borderRadius: 4,
    }}>{cfg.label}</span>
  )
}

// ─── Button ─────────────────────────────────────────────────────
interface BtnProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'primary' | 'ghost' | 'danger'
  size?: 'sm' | 'md'
}
export function Btn({ variant = 'default', size = 'md', style, children, ...props }: BtnProps) {
  const base: React.CSSProperties = {
    display: 'inline-flex', alignItems: 'center', gap: 6,
    borderRadius: 7, border: '1px solid #3d3d3a',
    background: 'transparent', color: '#e8e6df',
    fontFamily: 'inherit', cursor: 'pointer',
    transition: 'all .15s', whiteSpace: 'nowrap',
    fontSize: size === 'sm' ? 11 : 12,
    padding: size === 'sm' ? '5px 10px' : '7px 14px',
  }
  const variants: Record<string, React.CSSProperties> = {
    default: {},
    primary: { background: '#EF9F27', border: '1px solid #EF9F27', color: '#1a1200', fontWeight: 600 },
    ghost:   { border: '1px solid transparent' },
    danger:  { border: '1px solid #400a0a', color: '#E24B4A', background: '#200a0a' },
  }
  return <button style={{ ...base, ...variants[variant], ...style }} {...props}>{children}</button>
}

// ─── Divider ────────────────────────────────────────────────────
export function Divider() {
  return <div style={{ borderTop: '1px solid #333330', margin: '16px 0' }} />
}

// ─── SectionLabel ───────────────────────────────────────────────
export function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div style={{
      fontSize: 10, fontWeight: 600, letterSpacing: '.08em',
      textTransform: 'uppercase', color: '#5f5e5a', marginBottom: 8,
    }}>{children}</div>
  )
}
