import json
import logging
import os
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

import io
import pandas as pd
from sqlalchemy import Boolean, Column, DateTime, String, Text, create_engine, text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import settings

logger = logging.getLogger(__name__)


class Base(DeclarativeBase):
    pass


class StoredDataset(Base):
    """Persists dataset contents, pristine originals (for revert), and audit logs."""

    __tablename__ = "datasets"

    id = Column(String(255), primary_key=True, index=True)
    name = Column(String(255), nullable=False)
    category = Column(String(120), nullable=False, default="User Upload")
    description = Column(Text, nullable=False, default="")
    filename = Column(String(255), nullable=False)
    is_sample = Column(Boolean, nullable=False, default=False)
    current_csv = Column(Text, nullable=False)
    original_csv = Column(Text, nullable=False)
    audit_logs_json = Column(Text, nullable=False, default="[]")
    updated_at = Column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )


def _normalize_sync_db_url(raw_url: str) -> str:
    """Convert platform DB URLs (e.g. Render postgres://, asyncpg) to sync SQLAlchemy URL."""
    url = (raw_url or "").strip()
    if not url:
        return "sqlite:///./insightiq.db"
    if url.startswith("postgres://"):
        return "postgresql+psycopg2://" + url[len("postgres://"):]
    if url.startswith("postgresql://"):
        return "postgresql+psycopg2://" + url[len("postgresql://"):]
    if url.startswith("postgresql+asyncpg://"):
        return "postgresql+psycopg2://" + url[len("postgresql+asyncpg://"):]
    if url.startswith("sqlite+aiosqlite://"):
        return "sqlite://" + url[len("sqlite+aiosqlite://"):]
    return url


def _build_engine() -> Tuple[Engine, str]:
    """Create a working SQLAlchemy engine, preferring PostgreSQL when reachable."""
    env_db_url = os.getenv("DATABASE_URL_SYNC") or os.getenv("DATABASE_URL")
    configured_url = _normalize_sync_db_url(env_db_url or settings.DATABASE_URL_SYNC)
    is_production = settings.ENVIRONMENT.lower() == "production"

    # Attempt configured database first
    if configured_url.startswith("postgresql"):
        try:
            connect_args = {"connect_timeout": 5}
            engine = create_engine(
                configured_url,
                pool_pre_ping=True,
                connect_args=connect_args,
            )
            with engine.connect() as conn:
                conn.execute(text("SELECT 1"))
            logger.info("Connected to PostgreSQL persistence backend.")
            return engine, "postgresql"
        except Exception as exc:
            if is_production and env_db_url:
                raise RuntimeError(
                    f"Failed to connect to configured production PostgreSQL database: {exc}"
                ) from exc
            logger.warning(
                "PostgreSQL unavailable (%s). Falling back to local SQLite persistence.",
                exc,
            )

    sqlite_path = os.getenv("SQLITE_DB_PATH", "./insightiq.db")
    sqlite_url = f"sqlite:///{sqlite_path}"
    engine = create_engine(
        sqlite_url,
        connect_args={"check_same_thread": False},
    )
    logger.info("Using SQLite persistence backend at %s.", sqlite_path)
    return engine, "sqlite"


_engine: Optional[Engine] = None
_SessionLocal: Optional[sessionmaker] = None
storage_backend: str = "uninitialized"


def init_db() -> str:
    """Initialize engine, create tables if needed, and return active backend name."""
    global _engine, _SessionLocal, storage_backend
    if _engine is None:
        _engine, storage_backend = _build_engine()
        _SessionLocal = sessionmaker(bind=_engine, autoflush=False, autocommit=False)
        Base.metadata.create_all(bind=_engine)
    return storage_backend


def _get_session() -> Session:
    if _SessionLocal is None:
        init_db()
    assert _SessionLocal is not None
    return _SessionLocal()


def df_to_csv_text(df: pd.DataFrame) -> str:
    return df.to_csv(index=False)


def csv_text_to_df(csv_text: str) -> pd.DataFrame:
    return pd.read_csv(io.StringIO(csv_text))


def save_dataset(
    dataset_id: str,
    meta: Dict[str, Any],
    current_df: pd.DataFrame,
    original_df: pd.DataFrame,
    audit_logs: List[Dict[str, Any]],
    is_sample: bool = False,
) -> None:
    """Upsert a dataset (current data, original data, metadata, audit logs)."""
    session = _get_session()
    try:
        record = session.get(StoredDataset, dataset_id)
        current_csv = df_to_csv_text(current_df)
        original_csv = df_to_csv_text(original_df)
        audit_json = json.dumps(audit_logs)

        if record is None:
            record = StoredDataset(
                id=dataset_id,
                name=meta["name"],
                category=meta.get("category", "User Upload"),
                description=meta.get("description", ""),
                filename=meta.get("filename", f"{dataset_id}.csv"),
                is_sample=is_sample,
                current_csv=current_csv,
                original_csv=original_csv,
                audit_logs_json=audit_json,
            )
            session.add(record)
        else:
            record.name = meta["name"]
            record.category = meta.get("category", record.category)
            record.description = meta.get("description", record.description)
            record.filename = meta.get("filename", record.filename)
            record.current_csv = current_csv
            record.original_csv = original_csv
            record.audit_logs_json = audit_json
            record.updated_at = datetime.now(timezone.utc)

        session.commit()
    except Exception:
        session.rollback()
        raise
    finally:
        session.close()


def update_dataset_state(
    dataset_id: str,
    current_df: pd.DataFrame,
    audit_logs: List[Dict[str, Any]],
) -> None:
    """Update only current CSV state and audit log after cleaning or revert."""
    session = _get_session()
    try:
        record = session.get(StoredDataset, dataset_id)
        if record is not None:
            record.current_csv = df_to_csv_text(current_df)
            record.audit_logs_json = json.dumps(audit_logs)
            record.updated_at = datetime.now(timezone.utc)
            session.commit()
    except Exception:
        session.rollback()
        raise
    finally:
        session.close()


def load_all_datasets() -> List[Dict[str, Any]]:
    """Load all persisted datasets from the database."""
    session = _get_session()
    try:
        records = session.query(StoredDataset).order_by(StoredDataset.is_sample.desc(), StoredDataset.id.asc()).all()
        result: List[Dict[str, Any]] = []
        for rec in records:
            try:
                audit_logs = json.loads(rec.audit_logs_json) if rec.audit_logs_json else []
            except json.JSONDecodeError:
                audit_logs = []
            result.append({
                "id": rec.id,
                "meta": {
                    "id": rec.id,
                    "name": rec.name,
                    "category": rec.category,
                    "description": rec.description,
                    "filename": rec.filename,
                    "is_sample": rec.is_sample,
                },
                "current_df": csv_text_to_df(rec.current_csv),
                "original_df": csv_text_to_df(rec.original_csv),
                "audit_logs": audit_logs,
            })
        return result
    finally:
        session.close()


def delete_dataset(dataset_id: str) -> bool:
    """Delete a persisted dataset by ID. Returns True if a row was removed."""
    session = _get_session()
    try:
        record = session.get(StoredDataset, dataset_id)
        if record is None:
            return False
        session.delete(record)
        session.commit()
        return True
    except Exception:
        session.rollback()
        raise
    finally:
        session.close()

