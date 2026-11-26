"""
Module: db/repositories/job_repo
Description: CRUD async pour les jobs de scraping.
             Gestion des statuts: pending, running, done, failed.
"""
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from db.models.scrape_job import ScrapeJob
from db.base import utcnow


async def create_job(db: AsyncSession, url: str, source: str = "manual") -> ScrapeJob:
    job = ScrapeJob(url=url, source=source)
    db.add(job)
    await db.flush()
    return job


async def get_pending_jobs(db: AsyncSession, limit: int = 50) -> list[ScrapeJob]:
    result = await db.execute(
        select(ScrapeJob)
        .where(ScrapeJob.status == "pending")
        .order_by(ScrapeJob.created_at)
        .limit(limit)
    )
    return list(result.scalars().all())


async def mark_job_running(db: AsyncSession, job_id: int) -> None:
    job = await db.get(ScrapeJob, job_id)
    if job:
        job.status = "running"
        job.started_at = utcnow()
        job.attempts += 1
        await db.flush()


async def mark_job_done(db: AsyncSession, job_id: int, lead_id: int) -> None:
    job = await db.get(ScrapeJob, job_id)
    if job:
        job.status = "done"
        job.completed_at = utcnow()
        job.lead_id = lead_id
        await db.flush()


async def mark_job_failed(db: AsyncSession, job_id: int, error_type: str, error_msg: str) -> None:
    job = await db.get(ScrapeJob, job_id)
    if job:
        job.status = "failed"
        job.completed_at = utcnow()
        job.error_type = error_type
        job.error_message = error_msg
        await db.flush()


async def get_jobs(
    db: AsyncSession, status: str | None = None, page: int = 1, size: int = 50
) -> tuple[list[ScrapeJob], int]:
    stmt = select(ScrapeJob)
    if status:
        stmt = stmt.where(ScrapeJob.status == status)
    total = (await db.execute(
        select(func.count(ScrapeJob.id)).where(ScrapeJob.status == status) if status
        else select(func.count(ScrapeJob.id))
    )).scalar_one()
    stmt = stmt.order_by(ScrapeJob.created_at.desc()).offset((page - 1) * size).limit(size)
    result = await db.execute(stmt)
    return list(result.scalars().all()), total


async def count_jobs_by_status(db: AsyncSession) -> dict[str, int]:
    result = await db.execute(
        select(ScrapeJob.status, func.count(ScrapeJob.id)).group_by(ScrapeJob.status)
    )
    return {row[0]: row[1] for row in result}
