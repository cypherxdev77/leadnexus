"""
Module: scraping/worker
Description: Worker Playwright asynchrone. Un worker = une instance Chromium.
             Scrape une URL et retourne RawLeadData.
             Max 500 lignes.
"""
from __future__ import annotations
import asyncio
import logging
from datetime import datetime, timezone
from playwright.async_api import async_playwright, Browser, BrowserContext, Page, TimeoutError as PWTimeout
from scraping.models import RawLeadData
from scraping.anti_ban import get_random_context_config, random_delay
from scraping.extractor import extract_all, find_contact_page_urls, extract_emails
from scraping.normalizer import normalize_url

logger = logging.getLogger("leadsqg.scraping.worker")

SCRAPE_TIMEOUT_MS = 30_000
WAIT_FOR_TIMEOUT_MS = 10_000
CONTACT_TIMEOUT_MS = 15_000   # plus court pour les pages contact (secondaire)


class ScrapingWorker:
    """Worker Playwright — scrape une URL à la fois."""

    def __init__(self, worker_id: int, delay_min: float = 1.0, delay_max: float = 3.0) -> None:
        self.worker_id = worker_id
        self.delay_min = delay_min
        self.delay_max = delay_max
        self._browser: Browser | None = None
        self._playwright = None
        self._busy = False

    @property
    def is_busy(self) -> bool:
        return self._busy

    async def start(self) -> None:
        self._playwright = await async_playwright().start()
        self._browser = await self._playwright.chromium.launch(
            headless=True,
            args=[
                "--no-sandbox",
                "--disable-setuid-sandbox",
                "--disable-blink-features=AutomationControlled",
                "--disable-infobars",
            ],
        )
        logger.info("Worker %d started.", self.worker_id)

    async def stop(self) -> None:
        if self._browser:
            await self._browser.close()
        if self._playwright:
            await self._playwright.stop()
        logger.info("Worker %d stopped.", self.worker_id)

    async def scrape(self, url: str, source: str = "manual") -> RawLeadData:
        if not self._browser:
            raise RuntimeError("Worker not started. Call start() first.")
        self._busy = True
        ctx_config = get_random_context_config()
        context: BrowserContext | None = None
        page: Page | None = None
        try:
            context = await self._browser.new_context(
                user_agent=ctx_config.user_agent,
                viewport=ctx_config.viewport,
                locale=ctx_config.locale,
                timezone_id=ctx_config.timezone,
                java_script_enabled=True,
            )
            page = await context.new_page()
            await page.set_extra_http_headers({"Accept-Language": ctx_config.locale})

            await random_delay(self.delay_min, self.delay_max)

            response = await page.goto(url, timeout=SCRAPE_TIMEOUT_MS, wait_until="domcontentloaded")
            status_code = response.status if response else None
            final_url = page.url

            try:
                await page.wait_for_load_state("networkidle", timeout=WAIT_FOR_TIMEOUT_MS)
            except PWTimeout:
                pass  # Acceptable — on prend ce qu'on a

            html = await page.content()
            response_headers: dict[str, str] = {}
            if response:
                response_headers = dict(response.headers)

            extracted = extract_all(html, url, final_url, response_headers)

            # ── Enrichissement : scrape des pages contact si peu d'emails trouvés ──
            if len(extracted["emails"]) < 2:
                contact_urls = find_contact_page_urls(html, final_url)
                extra_emails: set[str] = set()

                for contact_url in contact_urls[:3]:  # max 3 pages contact
                    try:
                        contact_page = await context.new_page()
                        try:
                            await contact_page.goto(
                                contact_url,
                                timeout=CONTACT_TIMEOUT_MS,
                                wait_until="domcontentloaded",
                            )
                            try:
                                await contact_page.wait_for_load_state(
                                    "networkidle", timeout=5_000
                                )
                            except PWTimeout:
                                pass
                            contact_html = await contact_page.content()
                            for e in extract_emails(contact_html, contact_url):
                                extra_emails.add(e)
                            logger.info(
                                "Contact page %s → %d email(s) trouvé(s)",
                                contact_url, len(extra_emails),
                            )
                        finally:
                            await contact_page.close()
                    except Exception as exc:
                        logger.debug("Échec contact page %s : %s", contact_url, exc)

                if extra_emails:
                    merged = sorted(set(extracted["emails"]) | extra_emails)
                    extracted = {**extracted, "emails": merged}

            return RawLeadData(
                url=normalize_url(url),
                final_url=normalize_url(final_url),
                html_content=html[:50_000],  # Limite mémoire
                scraped_at=datetime.now(timezone.utc),
                source=source,
                status_code=status_code,
                **extracted,
            )
        except PWTimeout as exc:
            return RawLeadData(url=url, error=f"Timeout: {exc}", source=source)
        except Exception as exc:
            logger.warning("Worker %d scrape error on %s: %s", self.worker_id, url, exc)
            return RawLeadData(url=url, error=str(exc), source=source)
        finally:
            if page:
                await page.close()
            if context:
                await context.close()
            self._busy = False
