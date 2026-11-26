"""
Module: db/json_type
Description: Type SQLAlchemy personnalisé pour stocker du JSON dans SQLite.
"""
import json
from typing import Any
from sqlalchemy import String
from sqlalchemy.types import TypeDecorator


class JSONType(TypeDecorator[Any]):
    """Stocke n'importe quelle valeur sérialisable JSON sous forme de TEXT."""
    impl = String
    cache_ok = True

    def process_bind_param(self, value: Any, dialect: Any) -> str | None:
        if value is None:
            return None
        return json.dumps(value, ensure_ascii=False)

    def process_result_value(self, value: str | None, dialect: Any) -> Any:
        if value is None:
            return None
        return json.loads(value)
