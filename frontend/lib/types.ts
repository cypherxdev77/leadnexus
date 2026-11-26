export interface Tag {
  id: number;
  name: string;
  slug: string;
  color: string;
  description: string | null;
  is_auto: boolean;
  lead_count?: number;
  created_at: string;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  parent_id: number | null;
  description: string | null;
  color: string;
  icon: string | null;
  order_index: number;
  children: Category[];
  lead_count: number;
  created_at: string;
}

export interface CategoryFlat {
  id: number;
  name: string;
  slug: string;
  parent_id: number | null;
  color: string;
  icon: string | null;
  depth: number;
  lead_count?: number;
}

export interface Lead {
  id: number;
  url: string;
  final_url: string | null;
  company_name: string | null;
  primary_email: string | null;
  primary_phone: string | null;
  emails: string[];
  phones: string[];
  address: string | null;
  country: string | null;
  sector: string | null;
  social_links: Record<string, string>;
  detected_tech: string[];
  meta_description: string | null;
  quality_score: number;
  status: string;
  is_manual: boolean;
  is_favorite: boolean;
  /** Origine du lead (ex. SIRENE, pipeline). */
  source?: string | null;
  notes: string | null;
  scraped_at: string | null;
  created_at: string;
  tags: Tag[];
  category: { id: number; name: string; slug: string; color: string } | null;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pages: number;
}

/** Journal des transitions de statut (API `/leads/:id/status-events`). */
export interface LeadStatusEvent {
  id: number;
  lead_id: number;
  from_status: string | null;
  to_status: string;
  note: string | null;
  created_at: string;
  user_name: string | null;
}

/** Rendez-vous lié à un lead. */
export interface LeadAppointment {
  id: number;
  lead_id: number;
  user_id: number | null;
  scheduled_at: string;
  duration_minutes: number;
  notes: string | null;
  meeting_link: string | null;
  status: string;
  created_at: string;
  updated_at: string;
  lead_company_name?: string | null;
}

export interface LeadStats {
  total: number;
  avg_score: number;
  with_email: number;
  contact_rate: number;
}

export interface EmailCampaign {
  id: number;
  name: string;
  subject: string;
  body_template: string;
  mode: "template" | "ai";
  status: "draft" | "scheduled" | "running" | "paused" | "done" | "error";
  filter_query: Record<string, unknown>;
  total_recipients: number;
  sent_count: number;
  error_count: number;
  scheduled_at: string | null;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
}

export interface CampaignAiStats {
  total_analyzed: number;
  ready_to_send: number;
  skipped: number;
}

export interface EmailSend {
  id: number;
  campaign_id: number;
  lead_id: number | null;
  email_address: string;
  status: string;
  sent_at: string | null;
  error_message: string | null;
  sent_subject: string | null;
  sent_body: string | null;
}

export interface ScrapeJob {
  id: number;
  url: string;
  status: "pending" | "running" | "done" | "failed";
  attempts: number;
  error_type: string | null;
  error_message: string | null;
  created_at: string;
  started_at: string | null;
  completed_at: string | null;
  lead_id: number | null;
  source: string | null;
}

export interface DiscoveryStats {
  queries_total: number;
  queries_done: number;
  discovered: number;
  enqueued: number;
}

export interface PipelineStatus {
  is_running: boolean;
  queue_size: number;
  workers_active: number;
  jobs_done_today: number;
  jobs_failed_today: number;
  discovery: DiscoveryStats;
}

export interface LeadFilters {
  search?: string;
  sector?: string;
  country?: string;
  status?: string;
  score_min?: number;
  score_max?: number;
  category_id?: number;
  page?: number;
  size?: number;
}

export interface AiAnalysis {
  id: number;
  lead_id: number;
  status: "pending" | "running" | "done" | "error";
  synthesis: string | null;
  issues: string[];
  /** Accroches pour prospection téléphonique (4–5 phrases), générées avec l’analyse */
  call_hooks?: string[];
  email_subject: string | null;
  email_body: string | null;
  email_skipped: boolean;
  email_skip_reason: string | null;
  error_message: string | null;
  model_fast: string | null;
  model_smart: string | null;
  created_at: string;
  updated_at: string;
  // Lead info
  company_name: string | null;
  lead_url: string | null;
  quality_score: number | null;
  primary_email: string | null;
}

export interface AiBatchStatus {
  running: boolean;
  total: number;
  processed: number;
  current_lead: string;
  errors: number;
  cancelled: boolean;
  started_at: string | null;
  finished_at: string | null;
}
