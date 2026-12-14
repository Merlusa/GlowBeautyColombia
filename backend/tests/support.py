"""Create isolated PostgreSQL databases. Never change DATABASE_URL or remove a database."""
from datetime import datetime
from pathlib import Path
from uuid import uuid4
import psycopg
from psycopg import sql
from sqlalchemy import create_engine, text
from alembic.config import Config
from alembic import command
from app.database import DATABASE_URL

def migration(engine, target='head', downgrade=False):
    config = Config(str(Path(__file__).resolve().parents[1] / 'alembic.ini'))
    with engine.begin() as connection:
        config.attributes['connection'] = connection
        (command.downgrade if downgrade else command.upgrade)(config, target)

def isolated_database():
    source = create_engine(DATABASE_URL, connect_args={'connect_timeout': 3})
    if source.url.host not in ('localhost', '127.0.0.1', '::1'):
        raise RuntimeError('Pruebas bloqueadas: la conexión configurada no es local.')
    name = 'glow_test_' + uuid4().hex[:12]
    # Read-only snapshot of the current local legacy schema.
    with source.connect() as connection:
        connection.execute(text('SET TRANSACTION READ ONLY'))
        products = [dict(r) for r in connection.execute(text('SELECT id,nombre,categoria,precio,stock,creado_en FROM productos')).mappings()]
        movements = [dict(r) for r in connection.execute(text('SELECT id,producto_id,tipo,cantidad,observacion,fecha FROM movimientos_inventario')).mappings()]
    with psycopg.connect(source.url.render_as_string(hide_password=False).replace('postgresql+psycopg://','postgresql://',1), autocommit=True) as connection:
        connection.execute(sql.SQL('CREATE DATABASE {}').format(sql.Identifier(name)))
    engine = create_engine(source.url.set(database=name), pool_pre_ping=True)
    migration(engine, '0001')
    with engine.begin() as connection:
        for row in products:
            connection.execute(text('INSERT INTO productos(id,nombre,categoria,precio,stock,creado_en) VALUES (:id,:nombre,:categoria,:precio,:stock,:creado_en)'), row)
        for row in movements:
            connection.execute(text('INSERT INTO movimientos_inventario(id,producto_id,tipo,cantidad,observacion,fecha) VALUES (:id,:producto_id,:tipo,:cantidad,:observacion,:fecha)'), row)
        for table in ('productos','movimientos_inventario'):
            connection.execute(text("SELECT setval(pg_get_serial_sequence(:table,'id'), GREATEST(COALESCE((SELECT MAX(id) FROM " + table + "),0),1), EXISTS(SELECT 1 FROM " + table + '))'), {'table': table})
    migration(engine)
    source.dispose()
    return engine, products, movements
