#!/usr/bin/env python3
"""
Crée en base des utilisateurs de bench (setters, closers, dual) + fiches classement.

Usage:
  cd backend && PYTHONPATH=. .venv/bin/python tests/benchmark/seed_bench_users.py
  cd backend && PYTHONPATH=. .venv/bin/python tests/benchmark/seed_bench_users.py --n 100

Sortie: `tests/benchmark/bench_credentials.json` (emails + mot de passe commun).
"""
from __future__ import annotations

import argparse
import asyncio
import hashlib
import json
import sys
from pathlib import Path

# Répertoire du script
_BENCH_DIR = Path(__file__).resolve().parent

DEFAULT_PASSWORD = "<remplacer>"
CLASSIFICATIONS_TOTAL = 100


def _pm_payload(i: int) -> dict[str, str]:
    return {
        "company_name": f"Bench PM {i}",
        "notes": "",
        "resume_premier_appel": "résumé bench",
        "closing_probleme": "problème bench",
        "closing_urgence": "faible",
        "closing_timing_rappel": "lundi",
    }


async def run(*, n: int, out_path: Path) -> None:
    from app.auth import hash_password
    from db.models.lead import Lead
    from db.models.member_classement import MemberLeadClassification
    from db.models.user import User
    from db.session import AsyncSessionLocal, init_db

    await init_db()
    pw_hash = hash_password(DEFAULT_PASSWORD)

    setters: list[User] = []
    closers: list[User] = []
    duals: list[User] = []

    async with AsyncSessionLocal() as db:
        for i in range(n):
            setters.append(
                User(
                    email=f"setter_bench_{i}@test.local",
                    name=f"Setter Bench {i}",
                    password_hash=pw_hash,
                    role="setter",
                )
            )
            closers.append(
                User(
                    email=f"closer_bench_{i}@test.local",
                    name=f"Closer Bench {i}",
                    password_hash=pw_hash,
                    role="closer",
                )
            )
            duals.append(
                User(
                    email=f"dual_bench_{i}@test.local",
                    name=f"Dual Bench {i}",
                    password_hash=pw_hash,
                    role="setter_closer",
                )
            )
        db.add_all(setters + closers + duals)
        await db.flush()

        leads: list[Lead] = []
        for j in range(CLASSIFICATIONS_TOTAL):
            url = f"https://bench-lead-{j}.test"
            h = hashlib.sha256(url.encode()).hexdigest()
            leads.append(
                Lead(
                    url=url,
                    url_hash=h,
                    company_name=f"Bench Lead {j}",
                    status="nc",
                )
            )
        db.add_all(leads)
        await db.flush()

        all_users = setters + duals
        rows: list[MemberLeadClassification] = []
        for j in range(CLASSIFICATIONS_TOTAL):
            owner = all_users[j % len(all_users)]
            lead = leads[j]
            mod = j % 4
            if mod == 0:
                rows.append(
                    MemberLeadClassification(
                        user_id=owner.id,
                        source_lead_id=lead.id,
                        filtre="non_contacte",
                        company_name=f"NC {j}",
                        url="",
                        primary_phone="",
                        sector="restauration",
                        notes="notes bench obligatoires",
                    )
                )
            elif mod == 1:
                p = _pm_payload(j)
                rows.append(
                    MemberLeadClassification(
                        user_id=owner.id,
                        source_lead_id=None,
                        filtre="prometteur",
                        company_name=p["company_name"],
                        url="",
                        primary_phone="",
                        sector="restauration",
                        notes="",
                        resume_premier_appel=p["resume_premier_appel"],
                        closing_probleme=p["closing_probleme"],
                        closing_urgence=p["closing_urgence"],
                        closing_timing_rappel=p["closing_timing_rappel"],
                    )
                )
            elif mod == 2:
                rows.append(
                    MemberLeadClassification(
                        user_id=owner.id,
                        source_lead_id=lead.id,
                        filtre="recontacter",
                        company_name=f"RC {j}",
                        url="",
                        primary_phone="",
                        sector="restauration",
                        notes="",
                        resume_premier_appel="r1",
                        info_second_appel="r2",
                    )
                )
            else:
                rows.append(
                    MemberLeadClassification(
                        user_id=owner.id,
                        source_lead_id=None,
                        filtre="leads_perdu",
                        company_name=f"LP {j}",
                        url="",
                        primary_phone="",
                        sector="restauration",
                        notes="",
                        resume_premier_appel="r1",
                        raison_perte="prix",
                    )
                )
        db.add_all(rows)
        await db.commit()

    payload = {
        "password": DEFAULT_PASSWORD,
        "host": "http://localhost:8000",
        "setters": [{"id": u.id, "email": u.email} for u in setters],
        "closers": [{"id": u.id, "email": u.email} for u in closers],
        "duals": [{"id": u.id, "email": u.email} for u in duals],
        "classifications_created": CLASSIFICATIONS_TOTAL,
    }
    out_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    print(f"Écrit {out_path} ({n} setters / {n} closers / {n} dual + {CLASSIFICATIONS_TOTAL} fiches).")


def main() -> None:
    p = argparse.ArgumentParser(description="Seed utilisateurs et fiches pour bench Locust / pytest.")
    p.add_argument("--n", type=int, default=20, help="Nombre de comptes par rôle (setter, closer, dual).")
    p.add_argument(
        "--out",
        type=Path,
        default=_BENCH_DIR / "bench_credentials.json",
        help="Fichier JSON de sortie.",
    )
    args = p.parse_args()
    if args.n < 1:
        print("--n doit être >= 1", file=sys.stderr)
        sys.exit(1)
    asyncio.run(run(n=args.n, out_path=args.out))


if __name__ == "__main__":
    main()
