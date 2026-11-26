"""
Module : database (FICHIER OBSOLÈTE — NE PAS IMPORTER)

Ce fichier n'est plus utilisé. Le moteur de production, la factory de sessions et le
dependency FastAPI `get_db` sont définis dans :
  - backend/db/session.py          (engine, AsyncSessionLocal, init_db)
  - backend/app/dependencies.py    (get_db, DBSession)

Ce fichier est conservé pour référence historique uniquement. Si vous l'importez
accidentellement, vous obtiendrez un second moteur SQLAlchemy sans configuration
de pool (defaults : size=5, overflow=10) — source de fuites de connexions.
"""
raise ImportError(
    "app.core.database est obsolète. Utilisez db.session et app.dependencies à la place."
)
