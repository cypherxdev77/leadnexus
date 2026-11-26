import { useState, useEffect, useRef } from "react";

// ── DESIGN TOKENS ─────────────────────────────────────────────────────────────
const T = {
  // Backgrounds
  bg0: "#0a0a0a",       // page bg
  bg1: "#111111",       // sidebar
  bg2: "#161616",       // cards
  bg3: "#1c1c1c",       // elevated
  bg4: "#242424",       // inputs
  // Borders
  b1: "#1f1f1f",
  b2: "#2a2a2a",
  b3: "#333333",
  // Text
  t1: "#f0ede8",        // primary
  t2: "#888580",        // secondary
  t3: "#4a4845",        // tertiary/disabled
  // Accent — warm amber/gold
  acc: "#c9a96e",
  accDim: "#c9a96e22",
  accBright: "#e8c589",
  // Semantic
  green: "#3d8f5f",
  greenBg: "#0f2418",
  greenText: "#6dc48a",
  red: "#8f3d3d",
  redBg: "#240f0f",
  redText: "#c46d6d",
  blue: "#3d6a8f",
  blueBg: "#0f1824",
  blueText: "#6da8c4",
  orange: "#8f6a3d",
  orangeBg: "#241a0f",
  orangeText: "#c4986d",
  purple: "#6a3d8f",
  purpleBg: "#1a0f24",
  purpleText: "#a86dc4",
};

// ── DATA ──────────────────────────────────────────────────────────────────────
const LEADS = [
  { id: 1, company: "Maison Dupont", email: "contact@maisondupont.fr", sector: "Restauration", country: "FR", score: 87, status: "Nouveau", tags: ["Sans site", "PME"] },
  { id: 2, company: "Atelier Renard", email: "info@atelierrenard.fr", sector: "Artisanat", country: "FR", score: 72, status: "Contacté", tags: ["Site obsolète"] },
  { id: 3, company: "Clinic Santé Plus", email: "rdv@clinicsante.fr", sector: "Santé", country: "FR", score: 91, status: "Qualifié", tags: ["Non conforme", "PME"] },
  { id: 4, company: "Garage Moreau", email: "contact@garagemoreau.fr", sector: "Automobile", country: "FR", score: 65, status: "Nouveau", tags: ["Sans site"] },
  { id: 5, company: "Studio Créatif", email: "hello@studiocreati.fr", sector: "Design", country: "FR", score: 78, status: "Négociation", tags: ["Site obsolète"] },
  { id: 6, company: "BTP Martin", email: "devis@btpmartin.fr", sector: "Construction", country: "FR", score: 83, status: "Nouveau", tags: ["Sans site", "TPE"] },
  { id: 7, company: "École des Arts", email: "admin@ecoledesarts.fr", sector: "Éducation", country: "BE", score: 69, status: "Contacté", tags: ["Non conforme"] },
  { id: 8, company: "Ferme Bio Laurent", email: "contact@fermebio.fr", sector: "Agriculture", country: "FR", score: 94, status: "Qualifié", tags: ["Sans site", "PME"] },
  { id: 9, company: "Cabinet Leblanc", email: "leblanc@avocat.fr", sector: "Juridique", country: "FR", score: 88, status: "Nouveau", tags: ["Non conforme"] },
  { id: 10, company: "Hotel Riviera", email: "reservation@hotelriviera.fr", sector: "Hôtellerie", country: "FR", score: 76, status: "Négociation", tags: ["Site obsolète"] },
  { id: 11, company: "Pâtisserie Savio", email: "commande@patisseriesavio.fr", sector: "Alimentaire", country: "CH", score: 82, status: "Nouveau", tags: ["Sans site"] },
  { id: 12, company: "Plomberie Joly", email: "urgence@plomberiejoly.fr", sector: "Artisanat", country: "FR", score: 71, status: "Contacté", tags: ["TPE"] },
];

const TAGS = [
  { id: 1, name: "Sans site", color: T.redText, bg: T.redBg, count: 28, desc: "Aucune présence web détectée" },
  { id: 2, name: "Site obsolète", color: T.orangeText, bg: T.orangeBg, count: 19, desc: "Site datant de plus de 5 ans" },
  { id: 3, name: "Non conforme", color: "#c4b46d", bg: "#24200f", count: 14, desc: "Non-conformité RGPD détectée" },
  { id: 4, name: "PME", color: T.blueText, bg: T.blueBg, count: 31, desc: "10–250 salariés" },
  { id: 5, name: "TPE", color: T.purpleText, bg: T.purpleBg, count: 17, desc: "Moins de 10 salariés" },
  { id: 6, name: "Artisan", color: "#6dc4c4", bg: "#0f2424", count: 9, desc: "Statut artisan confirmé" },
  { id: 7, name: "E-commerce", color: T.greenText, bg: T.greenBg, count: 6, desc: "Boutique en ligne active" },
  { id: 8, name: "Prioritaire", color: T.acc, bg: T.accDim, count: 4, desc: "Fort potentiel — contact urgent" },
];

const LOGS = [
  { t: "09:14:02", type: "info", msg: "Pipeline démarrée — moteur actif" },
  { t: "09:14:03", type: "ok", msg: 'Requête #1 → "plombier paris sans site" — 12 résultats' },
  { t: "09:14:04", type: "ok", msg: "URL enfilée : garagemoreau.fr" },
  { t: "09:14:05", type: "ok", msg: "URL enfilée : plomberiejoly.fr" },
  { t: "09:14:06", type: "warn", msg: "Rate limit détecté — pause 3s" },
  { t: "09:14:09", type: "ok", msg: 'Requête #2 → "artisan menuisier bordeaux" — 9 résultats' },
  { t: "09:14:10", type: "ok", msg: "Analyse : garagemoreau.fr — score 65 — [Sans site]" },
  { t: "09:14:11", type: "ok", msg: "Analyse : plomberiejoly.fr — score 71 — [TPE, Sans site]" },
  { t: "09:14:12", type: "info", msg: "File d'analyse : 4 URLs en attente" },
  { t: "09:14:13", type: "ok", msg: 'Requête #3 → "restaurant sans site web lyon" — 14 résultats' },
  { t: "09:14:14", type: "ok", msg: "Nouveau lead : maisondupont.fr — score 87" },
  { t: "09:14:15", type: "ok", msg: "Email extrait : contact@maisondupont.fr" },
  { t: "09:14:16", type: "warn", msg: "SSL expiré sur maisondupont.fr" },
  { t: "09:14:17", type: "ok", msg: 'Requête #4 → "cabinet médical non conforme RGPD" — 7 résultats' },
  { t: "09:14:18", type: "ok", msg: "Analyse : clinicsante.fr — score 91 — [Non conforme]" },
  { t: "09:14:19", type: "err", msg: "fermebio.fr — timeout connexion (>10s)" },
  { t: "09:14:20", type: "ok", msg: "Retry fermebio.fr — succès — score 94" },
  { t: "09:14:21", type: "info", msg: "Quota journalier : 287 / 500 requêtes" },
];

const KANBAN = [
  {
    id: "contacted", title: "Contacté", count: 12, color: T.blueText,
    cards: [
      { name: "ByteBridge", desc: "Protection données sur clé en main", date: "18 Avr", comments: 2, files: 1, score: 74, manager: "S. Perry" },
      { name: "AI Synergy", desc: "Solutions basées sur l'IA générative", date: "21 Mar", comments: 1, files: 3, score: 81, manager: "A. Cardenas" },
      { name: "LeadBoost Agency", desc: "Automatisation marketing PME", date: null, comments: 4, files: 7, score: 67, manager: "S. Perry" },
    ],
  },
  {
    id: "negotiation", title: "Négociation", count: 17, color: T.orangeText,
    cards: [
      { name: "SkillUp Hub", desc: "Formation professionnelle continue", date: "09 Mar", comments: 4, files: 1, score: 78, manager: "J. Connolly" },
      { name: "Thera Well", desc: "Plateforme de soutien psychologique", date: null, comments: 7, files: 2, score: 85, manager: "A. Cardenas" },
      { name: "SwiftCargo", desc: "Transport international B2B", date: "23 Avr", comments: 2, files: 5, score: 69, manager: "C. Carr" },
    ],
  },
  {
    id: "offer", title: "Offre envoyée", count: 13, color: "#c4b46d",
    cards: [
      { name: "FitLife Nutrition", desc: "Nutraceutiques et nutrition saine", date: "10 Mar", comments: 1, files: 3, score: 92, manager: "S. Perry" },
      { name: "Prime Estate", desc: "Promotion immobilière résidentielle", date: "16 Avr", comments: 1, files: 1, score: 88, manager: "A. Cardenas" },
      { name: "NextGen University", desc: "Programmes éducatifs innovants", date: null, comments: 3, files: 2, score: 76, manager: "J. Connolly" },
    ],
  },
  {
    id: "closed", title: "Deal conclu", count: 12, color: T.greenText,
    cards: [
      { name: "CloudSphere", desc: "Cloud & stockage haute disponibilité", date: "24 Mar", comments: 2, files: 1, score: 95, manager: "C. Carr" },
      { name: "Advantage Medi", desc: "Marketing digital et réseaux sociaux", date: "05 Avr", comments: 1, files: 3, score: 83, manager: "S. Perry" },
      { name: "Safebank Solutions", desc: "Fintech & paiements numériques", date: "30 Mar", comments: 4, files: 7, score: 90, manager: "A. Cardenas" },
    ],
  },
];

const CAMPAIGNS = [
  { id: 1, name: "Artisans Île-de-France", status: "Brouillon", total: 45, created: "10 Mar" },
  { id: 2, name: "Restaurateurs sans site", status: "Planifiée", total: 28, created: "12 Mar" },
  { id: 3, name: "PME Non-conformes RGPD", status: "Brouillon", total: 17, created: "13 Mar" },
];

// ── ICONS ─────────────────────────────────────────────────────────────────────
const I = {
  dash: <svg width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>,
  acq: <svg width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>,
  leads: <svg width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24"><circle cx="9" cy="7" r="4"/><path d="M3 21v-2a4 4 0 014-4h4a4 4 0 014 4v2"/><path d="M16 3.13a4 4 0 010 7.75M21 21v-2a4 4 0 00-3-3.87"/></svg>,
  crm: <svg width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24"><rect x="2" y="3" width="6" height="18" rx="1"/><rect x="9" y="7" width="6" height="14" rx="1"/><rect x="16" y="11" width="6" height="10" rx="1"/></svg>,
  camp: <svg width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>,
  tags: <svg width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24"><path d="M20.59 13.41l-7.17 7.17a2 2 0 01-2.83 0L2 12V2h10l8.59 8.59a2 2 0 010 2.82z"/><circle cx="7" cy="7" r="1" fill="currentColor"/></svg>,
  settings: <svg width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z"/></svg>,
  search: <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>,
  plus: <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>,
  dots: <svg width="15" height="15" fill="currentColor" viewBox="0 0 24 24"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>,
  play: <svg width="13" height="13" fill="currentColor" viewBox="0 0 24 24"><polygon points="5 3 19 12 5 21 5 3"/></svg>,
  stop: <svg width="13" height="13" fill="currentColor" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2"/></svg>,
  eye: <svg width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>,
  trash: <svg width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6M9 6V4h6v2"/></svg>,
  edit: <svg width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>,
  cal: <svg width="11" height="11" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>,
  msg: <svg width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/></svg>,
  file: <svg width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>,
  arrow: <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24"><path d="M5 12h14M12 5l7 7-7 7"/></svg>,
  logout: <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24"><path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9"/></svg>,
  globe: <svg width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 014 10 15.3 15.3 0 01-4 10 15.3 15.3 0 01-4-10 15.3 15.3 0 014-10z"/></svg>,
  mail: <svg width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 01-2.06 0L2 7"/></svg>,
  filter: <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24"><line x1="4" y1="6" x2="20" y2="6"/><line x1="8" y1="12" x2="16" y2="12"/><line x1="11" y1="18" x2="13" y2="18"/></svg>,
};

// ── SHARED ATOMS ──────────────────────────────────────────────────────────────
const css = `
  @import url('https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=Syne:wght@400;600;700;800&display=swap');
  * { box-sizing: border-box; margin: 0; padding: 0; }
  ::-webkit-scrollbar { width: 4px; height: 4px; }
  ::-webkit-scrollbar-track { background: transparent; }
  ::-webkit-scrollbar-thumb { background: ${T.b3}; border-radius: 4px; }
  @keyframes pulse-dot { 0%,100%{opacity:1;transform:scale(1)} 50%{opacity:.5;transform:scale(0.8)} }
  @keyframes blink { 0%,100%{opacity:1} 50%{opacity:0} }
  @keyframes fadeIn { from{opacity:0;transform:translateY(4px)} to{opacity:1;transform:translateY(0)} }
  .blink { animation: blink 1s steps(1) infinite; }
  .pulse { animation: pulse-dot 2s ease-in-out infinite; }
`;

function ScorePill({ score }: { score: number }) {
  const color = score >= 85 ? T.greenText : score >= 70 ? T.orangeText : T.redText;
  const bg = score >= 85 ? T.greenBg : score >= 70 ? T.orangeBg : T.redBg;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "2px 8px", borderRadius: 4, background: bg, fontSize: 11, fontWeight: 600, color, fontFamily: "'DM Mono', monospace", letterSpacing: "0.02em" }}>
      {score}
    </span>
  );
}

function StatusPill({ status }: { status: string }) {
  const map: any = {
    "Nouveau": { c: T.blueText, bg: T.blueBg },
    "Contacté": { c: T.orangeText, bg: T.orangeBg },
    "Qualifié": { c: T.greenText, bg: T.greenBg },
    "Négociation": { c: T.purpleText, bg: T.purpleBg },
    "Brouillon": { c: T.t2, bg: T.bg3 },
    "Planifiée": { c: T.acc, bg: T.accDim },
  };
  const s = map[status] ?? { c: T.t2, bg: T.bg3 };
  return <span style={{ padding: "2px 8px", borderRadius: 4, fontSize: 10.5, fontWeight: 600, color: s.c, background: s.bg, letterSpacing: "0.03em", whiteSpace: "nowrap" }}>{status}</span>;
}

function Btn({ children, onClick, variant = "ghost", icon, small }: any) {
  const v: any = {
    primary: { bg: T.acc, color: "#0a0a0a", border: "none" },
    ghost: { bg: "transparent", color: T.t2, border: `1px solid ${T.b2}` },
    danger: { bg: T.redBg, color: T.redText, border: `1px solid ${T.red}55` },
    success: { bg: T.greenBg, color: T.greenText, border: `1px solid ${T.green}55` },
    subtle: { bg: T.bg3, color: T.t2, border: `1px solid ${T.b2}` },
  };
  const s = v[variant];
  return (
    <button onClick={onClick} style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: small ? "4px 10px" : "7px 14px", borderRadius: 6, fontSize: small ? 11 : 12.5, fontWeight: 600, cursor: "pointer", transition: "opacity 0.15s", letterSpacing: "0.02em", ...s }}>
      {icon}{children}
    </button>
  );
}

function StatBlock({ label, value, sub, accent, mono }: any) {
  return (
    <div style={{ background: T.bg2, borderRadius: 10, padding: "16px 18px", border: `1px solid ${T.b1}`, flex: 1 }}>
      <div style={{ fontSize: 10, fontWeight: 700, color: T.t3, textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 8 }}>{label}</div>
      <div style={{ fontSize: 26, fontWeight: 800, color: accent ?? T.t1, letterSpacing: "-1.5px", fontFamily: mono ? "'DM Mono', monospace" : "'Syne', sans-serif" }}>{value}</div>
      {sub && <div style={{ fontSize: 11, color: T.t3, marginTop: 4 }}>{sub}</div>}
    </div>
  );
}

function IconBtn({ icon, onClick, danger }: any) {
  return (
    <button onClick={onClick} style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 28, height: 28, borderRadius: 6, background: "transparent", border: `1px solid ${T.b2}`, cursor: "pointer", color: danger ? T.redText : T.t2, transition: "border-color 0.15s" }}>
      {icon}
    </button>
  );
}

// ── SIDEBAR ───────────────────────────────────────────────────────────────────
const NAV = [
  { id: "dashboard", label: "Dashboard", icon: I.dash },
  { id: "pipeline", label: "Acquisition", icon: I.acq, dot: true },
  { id: "leads", label: "Leads", icon: I.leads },
  { id: "crm", label: "CRM", icon: I.crm },
  { id: "campaigns", label: "Campagnes", icon: I.camp },
  { id: "tags", label: "Tags", icon: I.tags },
  { id: "settings", label: "Paramètres", icon: I.settings },
];

const STATUSES = [
  { id: "Nouveau", color: T.blueText, count: 6 },
  { id: "Contacté", color: T.orangeText, count: 3 },
  { id: "Qualifié", color: T.greenText, count: 2 },
  { id: "Négociation", color: T.purpleText, count: 1 },
];

const SECTORS = [
  { id: "Restauration", icon: "🍽", count: 14 },
  { id: "Hôtellerie", icon: "🏨", count: 9 },
  { id: "Bijouterie", icon: "💎", count: 7 },
  { id: "Artisanat", icon: "🔧", count: 11 },
  { id: "Santé", icon: "🏥", count: 8 },
  { id: "Juridique", icon: "⚖️", count: 5 },
  { id: "Construction", icon: "🏗", count: 6 },
  { id: "Agriculture", icon: "🌾", count: 4 },
];

function Av({ initials, color, size = 26 }: any) {
  return (
    <div style={{ width: size, height: size, borderRadius: "50%", background: color + "33", border: `1px solid ${color}66`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: size * 0.34, fontWeight: 700, color: color, letterSpacing: "0.02em", flexShrink: 0 }}>
      {initials}
    </div>
  );
}

function Sidebar({ active, setActive, filterStatus, setFilterStatus, filterSector, setFilterSector }: any) {
  return (
    <div style={{ width: 210, background: T.bg1, borderRight: `1px solid ${T.b1}`, display: "flex", flexDirection: "column", padding: "0 0 16px", flexShrink: 0 }}>
      {/* Logo */}
      <div style={{ padding: "20px 18px 16px", borderBottom: `1px solid ${T.b1}` }}>
        <div style={{ fontFamily: "'Syne', sans-serif", fontWeight: 800, fontSize: 15, color: T.t1, letterSpacing: "0.08em", textTransform: "uppercase" }}>Biz<span style={{ color: T.acc }}>Link</span></div>
        <div style={{ fontSize: 9.5, color: T.t3, marginTop: 3, letterSpacing: "0.12em", textTransform: "uppercase" }}>Lead Intelligence</div>
      </div>

      {/* Nav */}
      <div style={{ padding: "10px 8px" }}>
        {NAV.map((n) => {
          const isActive = active === n.id;
          return (
            <button key={n.id} onClick={() => setActive(n.id)} style={{ display: "flex", alignItems: "center", gap: 9, width: "100%", padding: "8px 10px", borderRadius: 6, border: "none", background: isActive ? T.bg3 : "transparent", color: isActive ? T.t1 : T.t2, fontWeight: isActive ? 600 : 400, fontSize: 13, cursor: "pointer", marginBottom: 1, letterSpacing: "0.01em", borderLeft: isActive ? `2px solid ${T.acc}` : "2px solid transparent", transition: "all 0.12s" }}>
              <span style={{ opacity: isActive ? 1 : 0.5 }}>{n.icon}</span>
              {n.label}
              {n.dot && <div className="pulse" style={{ marginLeft: "auto", width: 6, height: 6, borderRadius: "50%", background: T.greenText }} />}
            </button>
          );
        })}
      </div>

      {/* Scrollable filters */}
      <div style={{ flex: 1, overflowY: "auto", padding: "0 8px" }}>
        {/* Divider */}
        <div style={{ height: 1, background: T.b1, margin: "4px 0 12px" }} />

        {/* Statuses */}
        <div style={{ fontSize: 9.5, fontWeight: 700, color: T.t3, letterSpacing: "0.12em", textTransform: "uppercase", padding: "0 10px", marginBottom: 6 }}>Statut</div>
        {STATUSES.map((s) => {
          const active = filterStatus === s.id;
          return (
            <button key={s.id} onClick={() => setFilterStatus(active ? null : s.id)} style={{ display: "flex", alignItems: "center", gap: 8, width: "100%", padding: "6px 10px", borderRadius: 6, border: "none", background: active ? s.color + "15" : "transparent", color: active ? s.color : T.t2, fontSize: 12.5, cursor: "pointer", marginBottom: 1, transition: "all 0.12s", borderLeft: active ? `2px solid ${s.color}` : "2px solid transparent" }}>
              <div style={{ width: 6, height: 6, borderRadius: "50%", background: s.color, flexShrink: 0 }} />
              <span style={{ flex: 1, textAlign: "left" }}>{s.id}</span>
              <span style={{ fontFamily: "'DM Mono', monospace", fontSize: 10, color: active ? s.color : T.t3 }}>{s.count}</span>
            </button>
          );
        })}

        <div style={{ height: 1, background: T.b1, margin: "10px 0" }} />

        {/* Sectors */}
        <div style={{ fontSize: 9.5, fontWeight: 700, color: T.t3, letterSpacing: "0.12em", textTransform: "uppercase", padding: "0 10px", marginBottom: 6 }}>Secteur</div>
        {SECTORS.map((s) => {
          const isActive = filterSector === s.id;
          return (
            <button key={s.id} onClick={() => setFilterSector(isActive ? null : s.id)} style={{ display: "flex", alignItems: "center", gap: 8, width: "100%", padding: "5px 10px", borderRadius: 6, border: "none", background: isActive ? T.bg3 : "transparent", color: isActive ? T.t1 : T.t2, fontSize: 12, cursor: "pointer", marginBottom: 1, transition: "all 0.12s", borderLeft: isActive ? `2px solid ${T.acc}` : "2px solid transparent" }}>
              <span style={{ fontSize: 13, lineHeight: 1 }}>{s.icon}</span>
              <span style={{ flex: 1, textAlign: "left" }}>{s.id}</span>
              <span style={{ fontFamily: "'DM Mono', monospace", fontSize: 10, color: T.t3 }}>{s.count}</span>
            </button>
          );
        })}
      </div>

      {/* User */}
      <div style={{ padding: "12px 10px 0", borderTop: `1px solid ${T.b1}`, display: "flex", alignItems: "center", gap: 8 }}>
        <Av initials="IR" color={T.acc} size={28} />
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: T.t1 }}>Iona Rollins</div>
          <div style={{ fontSize: 10, color: T.t3 }}>Admin</div>
        </div>
        <button style={{ background: "none", border: "none", cursor: "pointer", color: T.t3, display: "flex" }}>{I.logout}</button>
      </div>
    </div>
  );
}

// ── TOPBAR ────────────────────────────────────────────────────────────────────
function Topbar({ title, sub, actions }: any) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 16, padding: "14px 24px", borderBottom: `1px solid ${T.b1}`, background: T.bg0, flexShrink: 0 }}>
      <div style={{ flex: 1 }}>
        <div style={{ fontFamily: "'Syne', sans-serif", fontWeight: 700, fontSize: 17, color: T.t1, letterSpacing: "-0.3px" }}>{title}</div>
        {sub && <div style={{ fontSize: 11.5, color: T.t3, marginTop: 1, letterSpacing: "0.02em" }}>{sub}</div>}
      </div>
      <div style={{ display: "flex", gap: 8 }}>{actions}</div>
    </div>
  );
}

// ── PAGE: DASHBOARD ───────────────────────────────────────────────────────────
function PageDashboard({ setActive }: any) {
  const bars = [3, 7, 5, 12, 9, 14, 11];
  const days = ["L", "M", "M", "J", "V", "S", "D"];
  const max = 14;

  return (
    <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column" }}>
      <Topbar title="Dashboard" sub="Vue d'ensemble" actions={<Btn variant="primary" icon={I.plus}>Nouveau lead</Btn>} />

      <div style={{ padding: 24, display: "flex", flexDirection: "column", gap: 16 }}>
        {/* KPI row */}
        <div style={{ display: "flex", gap: 10 }}>
          <StatBlock label="Leads total" value="49" sub="↑ 12 cette semaine" />
          <StatBlock label="Score moyen" value="79" accent={T.greenText} sub="Qualité élevée" />
          <StatBlock label="En négociation" value="17" sub="↑ 3 depuis hier" accent={T.orangeText} />
          <StatBlock label="Deals conclus" value="12" sub="Ce mois-ci" accent={T.acc} />
          <StatBlock label="Conversion" value="24%" sub="↑ vs 18% mois dernier" accent={T.blueText} />
        </div>

        {/* Row 2 */}
        <div style={{ display: "flex", gap: 14 }}>
          {/* Bar chart */}
          <div style={{ flex: 1.6, background: T.bg2, borderRadius: 12, border: `1px solid ${T.b1}`, padding: "20px 22px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 20 }}>
              <div>
                <div style={{ fontFamily: "'Syne', sans-serif", fontWeight: 700, fontSize: 13, color: T.t1 }}>Nouveaux leads</div>
                <div style={{ fontSize: 11, color: T.t3, marginTop: 2 }}>7 derniers jours</div>
              </div>
              <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 22, fontWeight: 500, color: T.acc }}>+14</div>
            </div>
            <div style={{ display: "flex", alignItems: "flex-end", gap: 7, height: 80 }}>
              {bars.map((v, i) => (
                <div key={i} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
                  <div style={{ position: "relative", width: "100%", height: (v / max) * 72, background: i === 5 ? T.acc : T.bg3, borderRadius: "3px 3px 0 0", transition: "height 0.4s" }}>
                    {i === 5 && <div style={{ position: "absolute", top: -18, left: "50%", transform: "translateX(-50%)", fontSize: 10, color: T.acc, fontFamily: "'DM Mono', monospace" }}>{v}</div>}
                  </div>
                  <span style={{ fontSize: 10, color: T.t3 }}>{days[i]}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Last leads */}
          <div style={{ flex: 1.2, background: T.bg2, borderRadius: 12, border: `1px solid ${T.b1}`, overflow: "hidden" }}>
            <div style={{ padding: "14px 18px", borderBottom: `1px solid ${T.b1}`, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ fontFamily: "'Syne', sans-serif", fontWeight: 700, fontSize: 13, color: T.t1 }}>Derniers leads</div>
              <button onClick={() => setActive("leads")} style={{ background: "none", border: "none", cursor: "pointer", color: T.acc, fontSize: 11, display: "flex", alignItems: "center", gap: 4 }}>Voir tout {I.arrow}</button>
            </div>
            {LEADS.slice(0, 5).map((l, i) => (
              <div key={l.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 18px", borderBottom: i < 4 ? `1px solid ${T.b1}` : "none" }}>
                <div style={{ width: 28, height: 28, borderRadius: 6, background: T.bg3, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, fontWeight: 700, color: T.t2, fontFamily: "'DM Mono', monospace", flexShrink: 0 }}>
                  {l.company.slice(0, 2).toUpperCase()}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 12, fontWeight: 600, color: T.t1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{l.company}</div>
                  <div style={{ fontSize: 10, color: T.t3 }}>{l.sector}</div>
                </div>
                <ScorePill score={l.score} />
              </div>
            ))}
          </div>

          {/* Acquisition status */}
          <div style={{ width: 200, background: T.bg2, borderRadius: 12, border: `1px solid ${T.acc}22`, padding: "18px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 16 }}>
              <div className="pulse" style={{ width: 7, height: 7, borderRadius: "50%", background: T.greenText, flexShrink: 0 }} />
              <div style={{ fontSize: 11, fontWeight: 700, color: T.t3, textTransform: "uppercase", letterSpacing: "0.1em" }}>Acquisition</div>
            </div>
            {[["Requêtes", "287"], ["Découverts", "49"], ["File d'analyse", "14"], ["Quota restant", "213"]].map(([l, v]) => (
              <div key={l} style={{ marginBottom: 14 }}>
                <div style={{ fontSize: 10, color: T.t3, marginBottom: 3 }}>{l}</div>
                <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 20, fontWeight: 500, color: T.t1, letterSpacing: "-0.5px" }}>{v}</div>
              </div>
            ))}
            <button onClick={() => setActive("pipeline")} style={{ width: "100%", marginTop: 4, padding: "7px", background: T.bg3, border: `1px solid ${T.b2}`, borderRadius: 6, color: T.t3, fontSize: 11, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 6, letterSpacing: "0.03em" }}>
              Voir l'acquisition {I.arrow}
            </button>
          </div>
        </div>

        {/* CRM mini */}
        <div style={{ background: T.bg2, borderRadius: 12, border: `1px solid ${T.b1}` }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "14px 18px", borderBottom: `1px solid ${T.b1}` }}>
            <div style={{ fontFamily: "'Syne', sans-serif", fontWeight: 700, fontSize: 13, color: T.t1 }}>Pipeline CRM</div>
            <button onClick={() => setActive("crm")} style={{ background: "none", border: "none", cursor: "pointer", color: T.acc, fontSize: 11, display: "flex", alignItems: "center", gap: 4 }}>Ouvrir {I.arrow}</button>
          </div>
          <div style={{ display: "flex", gap: 0 }}>
            {KANBAN.map((col, ci) => (
              <div key={col.id} style={{ flex: 1, padding: "14px 16px", borderRight: ci < 3 ? `1px solid ${T.b1}` : "none" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
                  <div style={{ width: 6, height: 6, borderRadius: "50%", background: col.color }} />
                  <span style={{ fontSize: 11, fontWeight: 700, color: T.t2, textTransform: "uppercase", letterSpacing: "0.08em" }}>{col.title}</span>
                  <span style={{ marginLeft: "auto", fontFamily: "'DM Mono', monospace", fontSize: 11, color: T.t3 }}>{col.count}</span>
                </div>
                {col.cards.slice(0, 2).map((c) => (
                  <div key={c.name} style={{ background: T.bg3, borderRadius: 7, padding: "8px 10px", marginBottom: 6, border: `1px solid ${T.b2}` }}>
                    <div style={{ fontSize: 11.5, fontWeight: 600, color: T.t1 }}>{c.name}</div>
                    <div style={{ fontSize: 10, color: T.t3, marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.desc}</div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── PAGE: ACQUISITION ─────────────────────────────────────────────────────────
function PagePipeline() {
  const [running, setRunning] = useState(true);
  const termRef = useRef<HTMLDivElement>(null);
  const logColor: any = { info: T.blueText, ok: T.greenText, warn: "#c4b46d", err: T.redText };

  useEffect(() => {
    if (termRef.current) termRef.current.scrollTop = termRef.current.scrollHeight;
  }, []);

  return (
    <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column" }}>
      <Topbar title="Acquisition" sub="Moteur de découverte et d'analyse"
        actions={<>
          <Btn variant="ghost" icon={I.filter}>Filtres</Btn>
          {running
            ? <Btn variant="danger" onClick={() => setRunning(false)} icon={I.stop}>Arrêter</Btn>
            : <Btn variant="success" onClick={() => setRunning(true)} icon={I.play}>Démarrer</Btn>}
        </>}
      />

      <div style={{ padding: 24, display: "flex", flexDirection: "column", gap: 14 }}>
        {/* Status + stats */}
        <div style={{ display: "flex", gap: 10 }}>
          <div style={{ background: running ? T.greenBg : T.bg2, border: `1px solid ${running ? T.green : T.b1}`, borderRadius: 10, padding: "16px 20px", width: 200, flexShrink: 0, transition: "all 0.3s" }}>
            <div style={{ fontSize: 10, fontWeight: 700, color: running ? T.green : T.t3, textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 10 }}>Statut pipeline</div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <div className={running ? "pulse" : ""} style={{ width: 8, height: 8, borderRadius: "50%", background: running ? T.greenText : T.t3, flexShrink: 0 }} />
              <span style={{ fontFamily: "'Syne', sans-serif", fontSize: 17, fontWeight: 700, color: running ? T.greenText : T.t2 }}>{running ? "Active" : "Inactive"}</span>
            </div>
            <div style={{ fontSize: 11, color: running ? T.green : T.t3, marginTop: 6 }}>{running ? "Découverte en cours..." : "Arrêtée"}</div>
          </div>

          <StatBlock label="Requêtes" value="287" sub="Aujourd'hui" mono />
          <StatBlock label="Sites découverts" value="49" accent={T.greenText} sub="+14 depuis hier" mono />
          <StatBlock label="File d'analyse" value="14" accent={T.orangeText} sub="URLs en attente" mono />
          <StatBlock label="Quota restant" value="213" accent={T.blueText} sub="sur 500 / jour" mono />
        </div>

        {/* Progress bar */}
        <div style={{ background: T.bg2, borderRadius: 10, padding: "14px 18px", border: `1px solid ${T.b1}` }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: T.t2 }}>Quota journalier</span>
            <span style={{ fontFamily: "'DM Mono', monospace", fontSize: 12, color: T.acc }}>287 / 500</span>
          </div>
          <div style={{ background: T.bg3, borderRadius: 20, height: 4, overflow: "hidden" }}>
            <div style={{ width: "57.4%", height: "100%", background: T.acc, borderRadius: 20 }} />
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 6 }}>
            <span style={{ fontSize: 10, color: T.t3 }}>Reset à 00h00</span>
            <span style={{ fontSize: 10, color: T.orangeText, fontWeight: 600 }}>213 restantes</span>
          </div>
        </div>

        {/* Config + Terminal */}
        <div style={{ display: "flex", gap: 14, height: 420 }}>
          {/* Config */}
          <div style={{ width: 260, flexShrink: 0, background: T.bg2, borderRadius: 12, border: `1px solid ${T.b1}`, padding: "18px", overflowY: "auto" }}>
            <div style={{ fontFamily: "'Syne', sans-serif", fontWeight: 700, fontSize: 13, color: T.t1, marginBottom: 16 }}>Configuration</div>

            {[
              { label: "Requête de recherche", value: "plombier paris site:none", mono: true },
              { label: "Délai entre requêtes", value: "3–7 secondes" },
              { label: "Max URLs / session", value: "150" },
            ].map(({ label, value, mono }) => (
              <div key={label} style={{ marginBottom: 14 }}>
                <div style={{ fontSize: 10.5, fontWeight: 600, color: T.t3, letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: 5 }}>{label}</div>
                <input defaultValue={value} style={{ width: "100%", padding: "7px 10px", background: T.bg3, border: `1px solid ${T.b2}`, borderRadius: 6, fontSize: mono ? 11 : 12.5, color: T.t1, outline: "none", fontFamily: mono ? "'DM Mono', monospace" : "inherit" }} />
              </div>
            ))}

            <div style={{ marginBottom: 14 }}>
              <div style={{ fontSize: 10.5, fontWeight: 600, color: T.t3, letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: 8 }}>Filtres d'analyse</div>
              {["Extraire les emails", "Vérifier RGPD", "Détecter CMS", "Score mobile"].map((f) => (
                <label key={f} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 7, cursor: "pointer" }}>
                  <div style={{ width: 14, height: 14, borderRadius: 3, background: T.acc, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                    <span style={{ color: "#0a0a0a", fontSize: 9, fontWeight: 700 }}>✓</span>
                  </div>
                  <span style={{ fontSize: 12, color: T.t2 }}>{f}</span>
                </label>
              ))}
            </div>

            <Btn variant={running ? "danger" : "success"} icon={running ? I.stop : I.play} onClick={() => setRunning(!running)}>
              {running ? "Arrêter" : "Démarrer"}
            </Btn>
          </div>

          {/* Terminal */}
          <div style={{ flex: 1, background: "#080808", borderRadius: 12, border: `1px solid ${T.b1}`, overflow: "hidden", display: "flex", flexDirection: "column" }}>
            <div style={{ padding: "10px 16px", borderBottom: `1px solid ${T.b1}`, display: "flex", alignItems: "center", gap: 10, background: T.bg1 }}>
              <div style={{ display: "flex", gap: 5 }}>
                {["#3d2020", "#3d352a", "#203d2a"].map((c) => <div key={c} style={{ width: 9, height: 9, borderRadius: "50%", background: c }} />)}
              </div>
              <span style={{ fontFamily: "'DM Mono', monospace", fontSize: 11, color: T.t3, flex: 1, textAlign: "center" }}>acquisition.log</span>
              {running && <span style={{ fontFamily: "'DM Mono', monospace", fontSize: 10, color: T.greenText }}>● live</span>}
            </div>
            <div ref={termRef} style={{ flex: 1, padding: "14px 18px", overflowY: "auto", fontFamily: "'DM Mono', monospace", fontSize: 11.5, lineHeight: 1.9, display: "flex", flexDirection: "column", gap: 0 }}>
              {LOGS.map((l, i) => (
                <div key={i} style={{ display: "flex", gap: 12 }}>
                  <span style={{ color: T.t3, flexShrink: 0 }}>{l.t}</span>
                  <span style={{ color: logColor[l.type], flexShrink: 0, minWidth: 40 }}>[{l.type}]</span>
                  <span style={{ color: T.t2 }}>{l.msg}</span>
                </div>
              ))}
              {running && (
                <div style={{ display: "flex", gap: 12 }}>
                  <span style={{ color: T.t3 }}>09:14:22</span>
                  <span style={{ color: T.t3 }}>[info]</span>
                  <span className="blink" style={{ color: T.acc }}>▋</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── PAGE: LEADS ───────────────────────────────────────────────────────────────
function PageLeads({ filterStatus, filterSector }: any) {
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const filtered = LEADS.filter((l) => {
    const matchSearch = l.company.toLowerCase().includes(search.toLowerCase()) || l.sector.toLowerCase().includes(search.toLowerCase());
    const matchStatus = !filterStatus || l.status === filterStatus;
    const matchSector = !filterSector || l.sector === filterSector;
    return matchSearch && matchStatus && matchSector;
  });
  const toggle = (id: number) => setSelected((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });

  const cols = ["", "Entreprise", "Email", "Secteur", "Pays", "Score", "Statut", "Tags", "Actions"];
  const grid = "24px 1fr 180px 110px 50px 64px 100px 90px 72px";

  const activeFilters = [filterStatus, filterSector].filter(Boolean);

  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
      <Topbar title="Leads" sub={filtered.length !== LEADS.length ? `${filtered.length} / ${LEADS.length} entreprises` : `${LEADS.length} entreprises`}
        actions={<>
          {activeFilters.length > 0 && (
            <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
              {activeFilters.map((f) => (
                <span key={f} style={{ padding: "3px 10px", borderRadius: 5, background: T.acc + "22", border: `1px solid ${T.acc}44`, fontSize: 11, color: T.acc, fontWeight: 600 }}>{f}</span>
              ))}
            </div>
          )}
          <Btn variant="primary" icon={I.plus}>Ajouter</Btn>
        </>}
      />

      <div style={{ padding: "16px 24px", display: "flex", flexDirection: "column", gap: 12, overflow: "hidden", flex: 1 }}>
        {/* Mini stats */}
        <div style={{ display: "flex", gap: 8 }}>
          {[
            { l: "Total", v: LEADS.length, c: T.t1 },
            { l: "Nouveaux", v: LEADS.filter(x => x.status === "Nouveau").length, c: T.blueText },
            { l: "Contactés", v: LEADS.filter(x => x.status === "Contacté").length, c: T.orangeText },
            { l: "Qualifiés", v: LEADS.filter(x => x.status === "Qualifié").length, c: T.greenText },
            { l: "Score moy.", v: Math.round(LEADS.reduce((a, b) => a + b.score, 0) / LEADS.length), c: T.acc },
          ].map(({ l, v, c }) => (
            <div key={l} style={{ background: T.bg2, border: `1px solid ${T.b1}`, borderRadius: 8, padding: "10px 14px", flex: 1 }}>
              <div style={{ fontSize: 9.5, fontWeight: 700, color: T.t3, textTransform: "uppercase", letterSpacing: "0.1em" }}>{l}</div>
              <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 20, fontWeight: 500, color: c, marginTop: 4 }}>{v}</div>
            </div>
          ))}
        </div>

        {/* Search */}
        <div style={{ display: "flex", alignItems: "center", gap: 10, background: T.bg2, border: `1px solid ${T.b2}`, borderRadius: 8, padding: "8px 14px" }}>
          <span style={{ color: T.t3 }}>{I.search}</span>
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Rechercher..." style={{ background: "transparent", border: "none", outline: "none", fontSize: 13, color: T.t1, flex: 1 }} />
        </div>

        {/* Table */}
        <div style={{ background: T.bg2, borderRadius: 12, border: `1px solid ${T.b1}`, overflow: "hidden", flex: 1, display: "flex", flexDirection: "column" }}>
          <div style={{ display: "grid", gridTemplateColumns: grid, padding: "9px 16px", background: T.bg1, borderBottom: `1px solid ${T.b1}`, gap: 10 }}>
            {cols.map((h) => <div key={h} style={{ fontSize: 9.5, fontWeight: 700, color: T.t3, textTransform: "uppercase", letterSpacing: "0.08em" }}>{h}</div>)}
          </div>
          <div style={{ overflowY: "auto", flex: 1 }}>
            {filtered.map((l, i) => (
              <div key={l.id} style={{ display: "grid", gridTemplateColumns: grid, padding: "10px 16px", gap: 10, borderBottom: i < filtered.length - 1 ? `1px solid ${T.b1}` : "none", alignItems: "center", background: selected.has(l.id) ? T.bg3 : "transparent", animation: "fadeIn 0.2s ease" }}>
                <input type="checkbox" checked={selected.has(l.id)} onChange={() => toggle(l.id)} style={{ accentColor: T.acc, cursor: "pointer" }} />
                <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
                  <div style={{ width: 28, height: 28, borderRadius: 6, background: T.bg3, border: `1px solid ${T.b2}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 9.5, fontWeight: 700, color: T.t2, fontFamily: "'DM Mono', monospace", flexShrink: 0 }}>
                    {l.company.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <div style={{ fontSize: 12.5, fontWeight: 600, color: T.t1 }}>{l.company}</div>
                    <div style={{ fontSize: 10, color: T.t3, display: "flex", alignItems: "center", gap: 3 }}>{I.globe}{l.email.split("@")[1]}</div>
                  </div>
                </div>
                <div style={{ fontSize: 11.5, color: T.t3, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", display: "flex", alignItems: "center", gap: 4 }}>{I.mail}<span>{l.email}</span></div>
                <div style={{ fontSize: 12, color: T.t2 }}>{l.sector}</div>
                <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 11, color: T.t3 }}>{l.country}</div>
                <ScorePill score={l.score} />
                <StatusPill status={l.status} />
                <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                  {l.tags.slice(0, 1).map((t) => {
                    const tag = TAGS.find(tg => tg.name === t);
                    return <span key={t} style={{ padding: "1px 6px", borderRadius: 3, fontSize: 10, fontWeight: 600, color: tag?.color ?? T.t2, background: tag?.bg ?? T.bg3 }}>{t}</span>;
                  })}
                  {l.tags.length > 1 && <span style={{ fontSize: 10, color: T.t3 }}>+{l.tags.length - 1}</span>}
                </div>
                <div style={{ display: "flex", gap: 5 }}>
                  <IconBtn icon={I.eye} />
                  <IconBtn icon={I.trash} danger />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── PAGE: CRM ─────────────────────────────────────────────────────────────────
function KanbanCard({ card, colColor }: any) {
  const [hovered, setHovered] = useState(false);
  return (
    <div onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)} style={{ borderRadius: 10, padding: "12px 14px 10px", cursor: "pointer", background: hovered ? T.bg3 : T.bg2, border: hovered ? `1px solid ${T.b3}` : `1px solid ${T.b1}`, boxShadow: hovered ? `0 4px 20px rgba(0,0,0,0.4)` : "none", transform: hovered ? "translateY(-2px)" : "translateY(0)", transition: "all 0.18s ease" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div style={{ fontSize: 12.5, fontWeight: 700, color: hovered ? T.t1 : T.t1 }}>{card.name}</div>
        <span style={{ color: T.t3 }}>{I.dots}</span>
      </div>
      <div style={{ fontSize: 11, color: T.t3, marginTop: 3, lineHeight: 1.5 }}>{card.desc}</div>

      {/* Hover reveal */}
      <div style={{ maxHeight: hovered ? 60 : 0, opacity: hovered ? 1 : 0, overflow: "hidden", transition: "all 0.22s ease", marginTop: hovered ? 10 : 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 10px", background: T.bg4, borderRadius: 7, border: `1px solid ${T.b2}` }}>
          <div style={{ width: 20, height: 20, borderRadius: "50%", background: colColor + "22", border: `1px solid ${colColor}44`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 8, fontWeight: 700, color: colColor }}>
            {card.manager.split(" ").map((n: string) => n[0]).join("")}
          </div>
          <span style={{ fontSize: 11, color: T.t2 }}>{card.manager}</span>
          <div style={{ marginLeft: "auto" }}><ScorePill score={card.score} /></div>
        </div>
      </div>

      <div style={{ marginTop: 10, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 10.5, color: T.t3 }}>
          {I.cal}<span>{card.date ?? "—"}</span>
        </div>
        <div style={{ display: "flex", gap: 8, fontSize: 10.5, color: T.t3 }}>
          <span style={{ display: "flex", alignItems: "center", gap: 3 }}>{I.msg}{card.comments}</span>
          <span style={{ display: "flex", alignItems: "center", gap: 3 }}>{I.file}{card.files}</span>
        </div>
      </div>
    </div>
  );
}

function PageCRM() {
  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
      <Topbar title="CRM" sub="Pipeline commercial"
        actions={<>
          <Btn variant="ghost" icon={I.filter}>Filtrer</Btn>
          <Btn variant="primary" icon={I.plus}>Nouveau client</Btn>
        </>}
      />

      {/* Stats row */}
      <div style={{ display: "flex", margin: "16px 24px 0", background: T.bg2, borderRadius: 12, border: `1px solid ${T.b1}`, overflow: "hidden" }}>
        {[
          { l: "Opportunités", v: "54" },
          { l: "Valeur pipeline", v: "€42.3k" },
          { l: "Taux de closing", v: "22%" },
          { l: "Durée moy. cycle", v: "18j" },
        ].map(({ l, v }, i) => (
          <div key={l} style={{ flex: 1, padding: "14px 18px", borderRight: i < 3 ? `1px solid ${T.b1}` : "none" }}>
            <div style={{ fontSize: 9.5, fontWeight: 700, color: T.t3, textTransform: "uppercase", letterSpacing: "0.1em" }}>{l}</div>
            <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 22, fontWeight: 500, color: T.t1, marginTop: 4 }}>{v}</div>
          </div>
        ))}
      </div>

      {/* Kanban */}
      <div style={{ flex: 1, display: "flex", gap: 12, padding: "14px 24px 20px", overflowX: "auto", overflowY: "hidden" }}>
        {KANBAN.map((col) => (
          <div key={col.id} style={{ flex: "0 0 225px", display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: 10, padding: "0 2px" }}>
              <div style={{ width: 7, height: 7, borderRadius: "50%", background: col.color }} />
              <span style={{ fontFamily: "'Syne', sans-serif", fontWeight: 700, fontSize: 12.5, color: T.t1 }}>{col.title}</span>
              <span style={{ fontFamily: "'DM Mono', monospace", marginLeft: "auto", fontSize: 11, color: T.t3 }}>{col.count}</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8, overflowY: "auto" }}>
              {col.cards.map((c) => <KanbanCard key={c.name} card={c} colColor={col.color} />)}
              <div style={{ border: `1px dashed ${T.b2}`, borderRadius: 10, padding: "10px", display: "flex", alignItems: "center", justifyContent: "center", gap: 6, cursor: "pointer", color: T.t3, fontSize: 11 }}>
                {I.plus} Ajouter
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── PAGE: CAMPAIGNS ───────────────────────────────────────────────────────────
function PageCampaigns() {
  return (
    <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column" }}>
      <Topbar title="Campagnes" sub="Emailing automatisé" actions={<Btn variant="primary" icon={I.plus}>Nouvelle campagne</Btn>} />
      <div style={{ padding: 24, display: "flex", flexDirection: "column", gap: 14 }}>

        {/* Banner */}
        <div style={{ background: T.bg2, border: `1px solid ${T.acc}33`, borderRadius: 12, padding: "16px 20px", display: "flex", alignItems: "center", gap: 14 }}>
          <div style={{ width: 36, height: 36, borderRadius: 9, background: T.accDim, border: `1px solid ${T.acc}33`, display: "flex", alignItems: "center", justifyContent: "center", color: T.acc, flexShrink: 0 }}>{I.camp}</div>
          <div>
            <div style={{ fontFamily: "'Syne', sans-serif", fontWeight: 700, fontSize: 13.5, color: T.t1 }}>Campagnes d'emailing — En développement</div>
            <div style={{ fontSize: 11.5, color: T.t3, marginTop: 2 }}>Créez des séquences automatisées pour contacter vos leads qualifiés.</div>
          </div>
          <span style={{ marginLeft: "auto", padding: "3px 10px", borderRadius: 5, background: T.orangeBg, border: `1px solid ${T.orange}55`, fontSize: 10.5, fontWeight: 700, color: T.orangeText, letterSpacing: "0.06em", textTransform: "uppercase" }}>Bientôt</span>
        </div>

        {/* Stats */}
        <div style={{ display: "flex", gap: 10 }}>
          <StatBlock label="Campagnes" value="3" sub="Créées" />
          <StatBlock label="Destinataires" value="90" sub="Prêts à envoyer" />
          <StatBlock label="Taux ouverture" value="—" sub="Pas de données" />
          <StatBlock label="Réponses" value="—" sub="Pas de données" />
        </div>

        {/* List */}
        <div style={{ background: T.bg2, borderRadius: 12, border: `1px solid ${T.b1}`, overflow: "hidden" }}>
          <div style={{ padding: "12px 18px", borderBottom: `1px solid ${T.b1}`, fontFamily: "'Syne', sans-serif", fontWeight: 700, fontSize: 13, color: T.t1 }}>Campagnes</div>
          {CAMPAIGNS.map((c, i) => (
            <div key={c.id} style={{ display: "flex", alignItems: "center", gap: 14, padding: "12px 18px", borderBottom: i < CAMPAIGNS.length - 1 ? `1px solid ${T.b1}` : "none" }}>
              <div style={{ width: 34, height: 34, borderRadius: 8, background: T.bg3, border: `1px solid ${T.b2}`, display: "flex", alignItems: "center", justifyContent: "center", color: T.t3, flexShrink: 0 }}>{I.camp}</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: T.t1 }}>{c.name}</div>
                <div style={{ fontSize: 10.5, color: T.t3, marginTop: 1 }}>Créée le {c.created} · {c.total} destinataires</div>
              </div>
              <StatusPill status={c.status} />
              <div style={{ display: "flex", gap: 6 }}>
                <IconBtn icon={I.edit} />
                <IconBtn icon={I.trash} danger />
              </div>
            </div>
          ))}
          <div style={{ padding: "12px 18px", display: "flex", alignItems: "center", gap: 10, cursor: "pointer", opacity: 0.4 }}>
            <div style={{ width: 34, height: 34, borderRadius: 8, border: `1px dashed ${T.b3}`, display: "flex", alignItems: "center", justifyContent: "center", color: T.t3 }}>{I.plus}</div>
            <span style={{ fontSize: 12.5, color: T.t3 }}>Créer une nouvelle campagne</span>
          </div>
        </div>

        {/* Sequence */}
        <div style={{ background: T.bg2, borderRadius: 12, border: `1px solid ${T.b1}`, padding: "18px 20px" }}>
          <div style={{ fontFamily: "'Syne', sans-serif", fontWeight: 700, fontSize: 13, color: T.t1, marginBottom: 14 }}>Séquence automatisée — Aperçu</div>
          <div style={{ display: "flex", alignItems: "center" }}>
            {[
              { step: "J+0", label: "Email initial", desc: "Présentation services" },
              { step: "J+3", label: "Relance #1", desc: "Cas clients + témoignages" },
              { step: "J+7", label: "Relance #2", desc: "Offre personnalisée" },
              { step: "J+14", label: "Clôture", desc: "Dernière tentative" },
            ].map((s, i) => (
              <div key={i} style={{ display: "flex", alignItems: "center", flex: 1 }}>
                <div style={{ flex: 1, background: T.bg3, borderRadius: 8, padding: "10px 14px", border: `1px solid ${T.b2}` }}>
                  <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 9.5, fontWeight: 600, color: T.acc, marginBottom: 3 }}>{s.step}</div>
                  <div style={{ fontSize: 12, fontWeight: 600, color: T.t1 }}>{s.label}</div>
                  <div style={{ fontSize: 10.5, color: T.t3 }}>{s.desc}</div>
                </div>
                {i < 3 && <div style={{ width: 20, height: 1, background: T.b3, flexShrink: 0 }} />}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── PAGE: TAGS ────────────────────────────────────────────────────────────────
function PageTags() {
  const [showNew, setShowNew] = useState(false);
  return (
    <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column" }}>
      <Topbar title="Tags" sub="Qualification des leads" actions={<Btn variant="primary" onClick={() => setShowNew(t => !t)} icon={I.plus}>Nouveau tag</Btn>} />
      <div style={{ padding: 24, display: "flex", flexDirection: "column", gap: 14 }}>

        {showNew && (
          <div style={{ background: T.bg2, border: `1px solid ${T.acc}44`, borderRadius: 12, padding: "18px 20px", animation: "fadeIn 0.2s ease" }}>
            <div style={{ fontFamily: "'Syne', sans-serif", fontWeight: 700, fontSize: 13, color: T.t1, marginBottom: 14 }}>Créer un tag</div>
            <div style={{ display: "flex", gap: 10, alignItems: "flex-end" }}>
              {[
                { label: "Nom", ph: "ex: Prioritaire", w: "1" },
                { label: "Description", ph: "Description courte...", w: "2" },
              ].map(({ label, ph, w }) => (
                <div key={label} style={{ flex: w }}>
                  <div style={{ fontSize: 10.5, fontWeight: 600, color: T.t3, letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: 5 }}>{label}</div>
                  <input placeholder={ph} style={{ width: "100%", padding: "7px 10px", background: T.bg3, border: `1px solid ${T.b2}`, borderRadius: 6, fontSize: 12.5, color: T.t1, outline: "none" }} />
                </div>
              ))}
              <div>
                <div style={{ fontSize: 10.5, fontWeight: 600, color: T.t3, letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: 5 }}>Couleur</div>
                <input type="color" defaultValue="#c9a96e" style={{ width: 42, height: 34, border: `1px solid ${T.b2}`, borderRadius: 6, cursor: "pointer", background: T.bg3, padding: 2 }} />
              </div>
              <Btn variant="primary">Créer</Btn>
              <Btn onClick={() => setShowNew(false)}>Annuler</Btn>
            </div>
          </div>
        )}

        {/* Grid */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 10 }}>
          {TAGS.map((tag) => (
            <div key={tag.id} style={{ background: T.bg2, borderRadius: 10, border: `1px solid ${T.b1}`, padding: "14px 16px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                <div style={{ width: 8, height: 8, borderRadius: "50%", background: tag.color, flexShrink: 0 }} />
                <span style={{ fontFamily: "'Syne', sans-serif", fontWeight: 700, fontSize: 13, color: T.t1, flex: 1 }}>{tag.name}</span>
                <span style={{ fontFamily: "'DM Mono', monospace", fontSize: 11, color: tag.color, background: tag.bg, borderRadius: 4, padding: "1px 7px", fontWeight: 600 }}>{tag.count}</span>
              </div>
              <div style={{ fontSize: 11.5, color: T.t3, marginBottom: 10, lineHeight: 1.5 }}>{tag.desc}</div>

              {/* Mini bar */}
              <div style={{ background: T.bg3, borderRadius: 20, height: 3, overflow: "hidden", marginBottom: 10 }}>
                <div style={{ width: `${(tag.count / 35) * 100}%`, height: "100%", background: tag.color, borderRadius: 20 }} />
              </div>

              <div style={{ display: "flex", gap: 6 }}>
                <button style={{ flex: 1, padding: "5px", border: `1px solid ${T.b2}`, borderRadius: 6, background: "none", cursor: "pointer", fontSize: 11, color: T.t2, display: "flex", alignItems: "center", justifyContent: "center", gap: 5 }}>{I.edit} Modifier</button>
                <button style={{ padding: "5px 10px", border: `1px solid ${T.red}55`, borderRadius: 6, background: T.redBg, cursor: "pointer", color: T.redText, display: "flex", alignItems: "center" }}>{I.trash}</button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── PAGE: SETTINGS ────────────────────────────────────────────────────────────
function PageSettings() {
  const [tab, setTab] = useState("Général");
  const tabs = ["Général", "Acquisition", "Notifications", "Équipe", "Intégrations"];
  return (
    <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column" }}>
      <Topbar title="Paramètres" sub="Configuration de l'application" />
      <div style={{ padding: 24, display: "flex", gap: 18 }}>
        <div style={{ width: 190, flexShrink: 0, background: T.bg2, borderRadius: 12, border: `1px solid ${T.b1}`, padding: "10px 8px" }}>
          {tabs.map((t) => (
            <button key={t} onClick={() => setTab(t)} style={{ display: "flex", width: "100%", padding: "8px 10px", borderRadius: 6, border: "none", background: tab === t ? T.bg3 : "transparent", color: tab === t ? T.t1 : T.t2, fontWeight: tab === t ? 600 : 400, fontSize: 13, cursor: "pointer", marginBottom: 1, borderLeft: tab === t ? `2px solid ${T.acc}` : "2px solid transparent" }}>
              {t}
            </button>
          ))}
        </div>

        <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ background: T.bg2, borderRadius: 12, border: `1px solid ${T.b1}`, padding: "20px 22px" }}>
            <div style={{ fontFamily: "'Syne', sans-serif", fontWeight: 700, fontSize: 13.5, color: T.t1, marginBottom: 18 }}>Général</div>
            {[["Nom de l'organisation", "BizLink Corp"], ["Email de contact", "admin@bizlink.fr"], ["Fuseau horaire", "Europe/Paris"]].map(([l, v]) => (
              <div key={l} style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 14 }}>
                <label style={{ width: 200, fontSize: 12, fontWeight: 600, color: T.t2 }}>{l}</label>
                <input defaultValue={v} style={{ flex: 1, padding: "7px 12px", background: T.bg3, border: `1px solid ${T.b2}`, borderRadius: 7, fontSize: 12.5, color: T.t1, outline: "none" }} />
              </div>
            ))}
          </div>

          <div style={{ background: T.bg2, borderRadius: 12, border: `1px solid ${T.b1}`, padding: "20px 22px" }}>
            <div style={{ fontFamily: "'Syne', sans-serif", fontWeight: 700, fontSize: 13.5, color: T.t1, marginBottom: 18 }}>Clés API</div>
            {[["Google Search API", "AIza••••••••••••••••"], ["SMTP — Mailgun", "mg_key_••••••••••••"]].map(([l, v]) => (
              <div key={l} style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 14 }}>
                <label style={{ width: 200, fontSize: 12, fontWeight: 600, color: T.t2 }}>{l}</label>
                <input defaultValue={v} type="password" style={{ flex: 1, padding: "7px 12px", background: T.bg3, border: `1px solid ${T.b2}`, borderRadius: 7, fontSize: 12.5, color: T.t1, outline: "none", fontFamily: "'DM Mono', monospace" }} />
                <Btn small>Modifier</Btn>
              </div>
            ))}
          </div>

          <div style={{ background: T.redBg, borderRadius: 12, border: `1px solid ${T.red}55`, padding: "18px 22px" }}>
            <div style={{ fontFamily: "'Syne', sans-serif", fontWeight: 700, fontSize: 13, color: T.redText, marginBottom: 6 }}>Zone dangereuse</div>
            <div style={{ fontSize: 11.5, color: T.red, marginBottom: 14 }}>Ces actions sont irréversibles.</div>
            <div style={{ display: "flex", gap: 10 }}>
              <Btn variant="danger" icon={I.trash}>Vider tous les leads</Btn>
              <Btn variant="danger" icon={I.trash}>Réinitialiser l'acquisition</Btn>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── APP ───────────────────────────────────────────────────────────────────────
export default function App() {
  const [active, setActive] = useState("dashboard");
  const [filterStatus, setFilterStatus] = useState<string | null>(null);
  const [filterSector, setFilterSector] = useState<string | null>(null);

  const pages: any = {
    dashboard: <PageDashboard setActive={setActive} />,
    pipeline: <PagePipeline />,
    leads: <PageLeads filterStatus={filterStatus} filterSector={filterSector} />,
    crm: <PageCRM />,
    campaigns: <PageCampaigns />,
    tags: <PageTags />,
    settings: <PageSettings />,
  };

  return (
    <>
      <style>{css}</style>
      <div style={{ display: "flex", height: "100vh", background: T.bg0, fontFamily: "'Syne', 'Helvetica Neue', sans-serif", fontSize: 14, color: T.t1, overflow: "hidden" }}>
        <Sidebar
          active={active} setActive={setActive}
          filterStatus={filterStatus} setFilterStatus={(s: string | null) => { setFilterStatus(s); setActive("leads"); }}
          filterSector={filterSector} setFilterSector={(s: string | null) => { setFilterSector(s); setActive("leads"); }}
        />
        <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
          {pages[active]}
        </div>
      </div>
    </>
  );
}
