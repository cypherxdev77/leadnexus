"""Tests unitaires pour analysis/deduplicator.py"""
import pytest
from scraping.models import RawLeadData
from scraping.normalizer import compute_url_hash
from analysis.deduplicator import filter_duplicates


@pytest.mark.asyncio
async def test_filter_duplicates_no_db_dups(db_session):
    raws = [
        RawLeadData(url="https://a.fr", emails=["a@a.fr"]),
        RawLeadData(url="https://b.fr", emails=["b@b.fr"]),
    ]
    unique, dup_count = await filter_duplicates(db_session, raws)
    assert len(unique) == 2
    assert dup_count == 0


@pytest.mark.asyncio
async def test_filter_duplicates_same_url(db_session):
    raws = [
        RawLeadData(url="https://a.fr", emails=["a@a.fr"]),
        RawLeadData(url="https://a.fr", emails=["a@a.fr"]),  # Doublon
    ]
    unique, dup_count = await filter_duplicates(db_session, raws)
    assert len(unique) == 1
    assert dup_count == 1
