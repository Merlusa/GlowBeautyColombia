from alembic import context
from app.database import engine, Base
from app import models  # register metadata
from app import identity_models  # register account/cart/order metadata
from app import image_models  # register durable uploaded photographs

config = context.config
target_metadata = Base.metadata

def ejecutar(connection):
    if connection.dialect.name != 'postgresql':
        raise RuntimeError('Las migraciones se prueban y ejecutan en PostgreSQL.')
    if connection.engine.url.host not in ('localhost', '127.0.0.1', '::1') and context.get_x_argument(as_dictionary=True).get('autorizar_remoto') != 'si':
        raise RuntimeError('Destino remoto bloqueado. Se requiere respaldo y autorización explícita.')
    context.configure(connection=connection, target_metadata=target_metadata, transactional_ddl=True)
    with context.begin_transaction():
        context.run_migrations()

provided = config.attributes.get('connection')
if provided is not None:
    ejecutar(provided)
else:
    with engine.connect() as connection:
        ejecutar(connection)
