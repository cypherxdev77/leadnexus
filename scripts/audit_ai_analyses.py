#!/usr/bin/env python3
"""
Audit des analyses IA en base SQLite : repère les emails « fallback » (template générique)
et les sujets les plus fréquents.

Usage (stdlib uniquement ; pas besoin de .venv dans backend) :
  python3 scripts/audit_ai_analyses.py
  python3 scripts/audit_ai_analyses.py --db /chemin/vers/leadsqg.db

Depuis backend/ : python ../scripts/audit_ai_analyses.py

Variables : DATABASE_URL ou backend/.env (DATABASE_URL).
"""
from __future__ import annotations

import argparse
import os
import re
import sqlite3
import sys
from pathlib import Path

# Phrases exactes du fallback dans services/ai_service.py (ne pas renommer sans ajuster ce script)
FALLBACK_INTRO = "Nous avons analysé votre site et identifié des axes d'amélioration."
FALLBACK_SUBJECT = "Amélioration de votre site web — audit gratuit"


def _resolve_db_path(explicit: str | None) -> Path:
    if explicit:
        return Path(explicit).resolve()
    env = os.environ.get("DATABASE_URL", "").strip()
    if env:
        m = re.match(r"sqlite(?:\+aiosqlite)?:///(.+)", env)
        if m:
            p = m.group(1).strip()
            if p.startswith("./"):
                p = p[2:]
            # Chemin relatif au CWD courant (lancer depuis backend/ en général)
            return Path(p).resolve()
    return Path("data/leadsqg.db").resolve()


def main() -> int:
    ap = argparse.ArgumentParser(description="Audit ai_analyses (fallbacks, sujets, échantillons)")
    ap.add_argument("--db", help="Chemin absolu vers leadsqg.db")
    ap.add_argument("--limit", type=int, default=15, help="Lignes d'exemple par catégorie")
    args = ap.parse_args()
    db_path = _resolve_db_path(args.db)
    if not db_path.is_file():
        print(f"Base introuvable : {db_path}", file=sys.stderr)
        print("Indiquez --db ou lancez depuis backend/ avec data/leadsqg.db présent.", file=sys.stderr)
        return 1

    conn = sqlite3.connect(str(db_path))
    conn.row_factory = sqlite3.Row
    cur = conn.cursor()

    cur.execute("SELECT COUNT(*) FROM ai_analyses WHERE status = 'done'")
    total_done = cur.fetchone()[0]
    print(f"Base : {db_path}")
    print(f"Analyses terminées (status=done) : {total_done}\n")

    if total_done == 0:
        print("Aucune analyse terminée à auditer.")
        conn.close()
        return 0

    cur.execute(
        """
        SELECT COUNT(*) FROM ai_analyses
        WHERE status = 'done'
          AND email_body IS NOT NULL
          AND INSTR(email_body, ?) > 0
        """,
        (FALLBACK_INTRO,),
    )
    n_fallback = cur.fetchone()[0]
    pct = 100.0 * n_fallback / total_done if total_done else 0
    print("--- Détection template fallback (intro fixe du code) ---")
    print(f"  Lignes avec intro « {FALLBACK_INTRO[:50]}… » : {n_fallback} ({pct:.1f} % des done)\n")

    cur.execute(
        """
        SELECT email_subject, COUNT(*) AS c
        FROM ai_analyses
        WHERE status = 'done' AND email_subject IS NOT NULL
        GROUP BY email_subject
        ORDER BY c DESC
        LIMIT 12
        """
    )
    print("--- Sujets d'email les plus fréquents ---")
    for row in cur.fetchall():
        subj = (row["email_subject"] or "")[:80]
        print(f"  [{row['c']:4d}]  {subj}")
    print()

    cur.execute(
        """
        SELECT a.id, a.lead_id, l.company_name, l.url, LENGTH(a.synthesis) AS syn_len,
               LENGTH(a.issues) AS issues_len, a.email_subject,
               INSTR(a.email_body, ?) > 0 AS is_fallback
        FROM ai_analyses a
        LEFT JOIN leads l ON l.id = a.lead_id
        WHERE a.status = 'done'
        ORDER BY a.updated_at DESC
        LIMIT ?
        """,
        (FALLBACK_INTRO, args.limit),
    )
    print(f"--- {args.limit} dernières analyses (aperçu) ---")
    for row in cur.fetchall():
        fb = "FALLBACK?" if row["is_fallback"] else "json OK?"
        print(f"  analysis_id={row['id']} lead_id={row['lead_id']} {fb} | {row['company_name'] or '—'}")
        print(f"    url={row['url']}")
        print(f"    subject={row['email_subject']!r}")
        print(f"    len(synthesis)={row['syn_len']} len(issues_json)={row['issues_len']}")
        print()

    cur.execute(
        """
        SELECT a.id, a.lead_id, l.company_name, l.url, substr(a.synthesis, 1, 200) AS syn_ex
        FROM ai_analyses a
        LEFT JOIN leads l ON l.id = a.lead_id
        WHERE a.status = 'done'
          AND a.email_body IS NOT NULL
          AND INSTR(a.email_body, ?) > 0
        ORDER BY a.updated_at DESC
        LIMIT 5
        """,
        (FALLBACK_INTRO,),
    )
    rows = cur.fetchall()
    if rows:
        print("--- Exemples de synthèses (lignes en fallback email) ---")
        for row in rows:
            print(f"  lead {row['lead_id']} {row['company_name']}: {row['syn_ex']!r}…\n")

    conn.close()
    print("Interprétation : un pourcentage élevé de fallback indique que l’étape « email » Groq")
    print("ne renvoie pas un JSON valide assez souvent ; le code utilise alors le template statique.")
    print(f"Sujet typique du fallback : « {FALLBACK_SUBJECT} ».")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
