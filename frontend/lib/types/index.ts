// Module: types
// Description: Types TypeScript partagés (Lead, Tag, Category, Campaign, Job)

export interface Lead {
  id: number;
  domain: string;
  url: string;
  sector: string;
  region: string;
  emails: string[];
  phones: string[];
  quality_score: number;
  tags: Tag[];
  category_id: number | null;
  scraped_at: string;
  created_at: string;
  updated_at: string;
}

export interface Tag {
  id: number;
  name: string;
  color: string;
  created_at: string;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  parent_id: number | null;
  children: Category[];
  leads_count: number;
}

export interface EmailCampaign {
  id: number;
  name: string;
  subject: string;
  template: string;
  status: "draft" | "scheduled" | "running" | "completed" | "failed";
  sent_count: number;
  created_at: string;
}

export interface ScrapeJob {
  id: number;
  status: "pending" | "running" | "completed" | "failed";
  progress: number;
  total: number;
  started_at: string | null;
  completed_at: string | null;
}
