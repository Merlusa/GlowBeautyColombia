"""Persistent local review; browser tests use a separate ephemeral copy and port."""
import argparse
import json
import re
from pathlib import Path
import uvicorn
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session
from alembic.config import Config
from alembic.script import ScriptDirectory
from app.main import app
from app.database import get_db, engine as source_engine
from tests.support import isolated_database

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--port', type=int, default=8011)
    parser.add_argument('--test-run', default=None)
    args = parser.parse_args()
    if args.test_run and args.port == 8011:
        raise SystemExit('Las pruebas no pueden utilizar el puerto de revisión del usuario.')
    pointer = Path(__file__).with_name('.review-db.json')
    if not args.test_run and pointer.exists():
        name = json.loads(pointer.read_text(encoding='utf-8'))['database']
        if source_engine.url.host not in ('localhost','127.0.0.1','::1') or not re.fullmatch(r'glow_test_[0-9a-f]{12}', name):
            raise SystemExit('Se rechaza una base de revisión no local o no aislada.')
        isolated_engine = create_engine(source_engine.url.set(database=name), pool_pre_ping=True)
        with isolated_engine.connect() as connection:
            head = ScriptDirectory.from_config(Config(str(Path(__file__).with_name('alembic.ini')))).get_current_head()
            if connection.scalar(text('SELECT version_num FROM alembic_version')) != head:
                raise SystemExit('La base de revisión necesita revisión de su versión; no se modificó.')
    else:
        isolated_engine, _, _ = isolated_database()
        if not args.test_run:
            pointer.write_text(json.dumps({'database':isolated_engine.url.database}), encoding='utf-8')
    assert isolated_engine.url.database.startswith('glow_test_')
    def dependency():
        with Session(isolated_engine) as session:
            yield session
    app.dependency_overrides[get_db] = dependency
    # Only local review: log authentication outcomes without credentials or tokens.
    app.state.local_review = True
    app.state.allowed_origins = ['http://localhost:5174', 'http://127.0.0.1:5174', 'http://localhost:5173']
    app.add_middleware(CORSMiddleware, allow_origins=app.state.allowed_origins, allow_credentials=True, allow_methods=['*'], allow_headers=['*'])
    @app.get('/__review', include_in_schema=False)
    def review_status():
        return {'isolated': True, 'database': isolated_engine.url.database, 'mode': 'test' if args.test_run else 'review', 'run_id': args.test_run}
    print(f'Revisión aislada disponible en http://localhost:{args.port}; la base configurada no se modifica.')
    try:
        uvicorn.run(app, host='127.0.0.1', port=args.port)
    finally:
        isolated_engine.dispose()
