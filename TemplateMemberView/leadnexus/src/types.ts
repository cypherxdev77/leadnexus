export type LeadStatus = 'nc' | 'ct' | 'pm' | 'rdv' | 'kol'
export type TaskStatus = 'todo' | 'in_progress' | 'done'
export type TaskPriority = 'low' | 'normal' | 'high' | 'urgent'
export type UserRole = 'setter' | 'closer' | 'admin'
export type ContactType = 'call' | 'vm' | 'email' | 'sms'
export type ContactOutcome = 'answered' | 'vm' | 'no_answer' | 'refused' | 'interested'
export type AppointmentStatus = 'pending' | 'confirmed' | 'no_show' | 'done' | 'cancelled'

export interface User {
  id: string
  full_name: string
  role: UserRole
  initials: string
}

export interface ContactAttempt {
  id: string
  lead_id: string
  user_id: string
  user_name: string
  type: ContactType
  outcome: ContactOutcome
  notes: string
  created_at: string
}

export interface Appointment {
  id: string
  lead_id: string
  lead_name: string
  setter_id: string
  closer_id: string
  closer_name: string
  scheduled_at: string
  duration_minutes: number
  status: AppointmentStatus
  meeting_link?: string
  notes?: string
}

export interface Lead {
  id: string
  company_name: string
  url: string
  phone: string
  email: string
  sector: string
  size_estimate: string
  source: string
  score: number
  status: LeadStatus
  assigned_to: string | null
  assigned_name: string | null
  contact_attempts: ContactAttempt[]
  appointments: Appointment[]
  created_at: string
  updated_at: string
}

export interface Task {
  id: string
  title: string
  description: string
  lead_id: string | null
  lead_name: string | null
  assigned_to: string
  status: TaskStatus
  priority: TaskPriority
  due_date: string | null
  created_at: string
}

export type Page = 'dashboard' | 'leads' | 'agenda' | 'taches' | 'lead-detail'
