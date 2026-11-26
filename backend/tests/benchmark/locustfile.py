"""
Charge HTTP (Locust) — lecture dominante (GET) après login.

Exemple centaine d’utilisateurs simulés :

  cd backend && .venv/bin/python tests/benchmark/seed_bench_users.py --n 100
  .venv/bin/locust -f tests/benchmark/locustfile.py \\
    --headless -u 100 -r 10 --run-time 120s --host http://127.0.0.1:8000 \\
    --html tests/benchmark/report.html

Pas d’écriture métier aléatoire (pas de delegate/claim) : évite de corrompre la DB pendant le bench.
"""
from __future__ import annotations

import json
from pathlib import Path

from locust import HttpUser, between, task

_CRED_PATH = Path(__file__).resolve().parent / "bench_credentials.json"


def _load_creds() -> dict:
    if not _CRED_PATH.is_file():
        raise RuntimeError(
            f"Fichier manquant: {_CRED_PATH} — exécutez tests/benchmark/seed_bench_users.py",
        )
    return json.loads(_CRED_PATH.read_text(encoding="utf-8"))


_CREDS = _load_creds()
_PASSWORD = "<remplacer>"


def _tok_from_response(resp) -> str | None:
    try:
        data = resp.json()
    except Exception:
        return None
    t = data.get("access_token")
    return t if isinstance(t, str) else None


class SetterUser(HttpUser):
    wait_time = between(0.3, 1.5)
    weight = 3

    def on_start(self) -> None:
        import random

        emails = [x["email"] for x in _CREDS.get("setters", [])]
        self._email = random.choice(emails) if emails else "setter_bench_0@test.local"
        self.token: str | None = None
        self.login()

    def login(self) -> None:
        with self.client.post(
            "/auth/login",
            json={"email": self._email, "password": _PASSWORD},
            catch_response=True,
            name="/auth/login",
        ) as r:
            if r.status_code == 200:
                self.token = _tok_from_response(r)
                r.success()
            else:
                r.failure(f"login {r.status_code}")

    def _headers(self) -> dict[str, str]:
        h: dict[str, str] = {}
        if self.token:
            h["Authorization"] = f"Bearer {self.token}"
        return h

    @task(4)
    def classement_list(self) -> None:
        self.client.get("/member/classement?filtre=non_contacte&page=1&size=50", headers=self._headers())

    @task(3)
    def classement_counts(self) -> None:
        self.client.get("/member/classement/counts", headers=self._headers())

    @task(2)
    def dashboard(self) -> None:
        self.client.get("/member/dashboard", headers=self._headers())

    @task(1)
    def auth_me(self) -> None:
        self.client.get("/auth/me", headers=self._headers())


class CloserUser(HttpUser):
    wait_time = between(0.3, 1.5)
    weight = 3

    def on_start(self) -> None:
        import random

        emails = [x["email"] for x in _CREDS.get("closers", [])]
        self._email = random.choice(emails) if emails else "closer_bench_0@test.local"
        self.token: str | None = None
        self.login()

    def login(self) -> None:
        with self.client.post(
            "/auth/login",
            json={"email": self._email, "password": _PASSWORD},
            catch_response=True,
            name="/auth/login",
        ) as r:
            if r.status_code == 200:
                self.token = _tok_from_response(r)
                r.success()
            else:
                r.failure(f"login {r.status_code}")

    def _headers(self) -> dict[str, str]:
        h: dict[str, str] = {}
        if self.token:
            h["Authorization"] = f"Bearer {self.token}"
        return h

    @task(4)
    def classement_prometteur(self) -> None:
        self.client.get("/member/classement?filtre=prometteur&page=1&size=50", headers=self._headers())

    @task(2)
    def classement_counts(self) -> None:
        self.client.get("/member/classement/counts", headers=self._headers())

    @task(2)
    def dashboard(self) -> None:
        self.client.get("/member/dashboard", headers=self._headers())

    @task(1)
    def auth_me(self) -> None:
        self.client.get("/auth/me", headers=self._headers())


class SetterCloserUser(HttpUser):
    wait_time = between(0.25, 1.2)
    weight = 2

    def on_start(self) -> None:
        import random

        emails = [x["email"] for x in _CREDS.get("duals", [])]
        self._email = random.choice(emails) if emails else "dual_bench_0@test.local"
        self.token: str | None = None
        self.login()

    def login(self) -> None:
        with self.client.post(
            "/auth/login",
            json={"email": self._email, "password": _PASSWORD},
            catch_response=True,
            name="/auth/login",
        ) as r:
            if r.status_code == 200:
                self.token = _tok_from_response(r)
                r.success()
            else:
                r.failure(f"login {r.status_code}")

    def _headers(self) -> dict[str, str]:
        h: dict[str, str] = {}
        if self.token:
            h["Authorization"] = f"Bearer {self.token}"
        return h

    @task(3)
    def classement_nc(self) -> None:
        self.client.get("/member/classement?filtre=non_contacte&page=1&size=50", headers=self._headers())

    @task(3)
    def classement_pm(self) -> None:
        self.client.get("/member/classement?filtre=prometteur&page=1&size=50", headers=self._headers())

    @task(2)
    def dashboard(self) -> None:
        self.client.get("/member/dashboard", headers=self._headers())

    @task(2)
    def counts(self) -> None:
        self.client.get("/member/classement/counts", headers=self._headers())

    @task(1)
    def auth_me(self) -> None:
        self.client.get("/auth/me", headers=self._headers())
