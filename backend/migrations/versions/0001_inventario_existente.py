"""Adopt the existing inventory schema without changing its rows."""
from alembic import op
import sqlalchemy as sa

revision = '0001'
down_revision = None
branch_labels = depends_on = None

def upgrade():
    inspector = sa.inspect(op.get_bind())
    tables = set(inspector.get_table_names())
    if {'productos', 'movimientos_inventario'} <= tables:
        required = {'id', 'nombre', 'categoria', 'precio', 'stock', 'creado_en'}
        if not required <= {c['name'] for c in inspector.get_columns('productos')}:
            raise RuntimeError('La estructura existente no corresponde a la versión inicial. No se modificó ningún dato.')
        if not {'id','producto_id','tipo','cantidad','observacion','fecha'} <= {c['name'] for c in inspector.get_columns('movimientos_inventario')}:
            raise RuntimeError('La estructura del historial requiere revisión antes de migrar.')
        return
    if tables & {'productos', 'movimientos_inventario'}:
        raise RuntimeError('Esquema parcial detectado. Se requiere revisión antes de migrar.')
    op.create_table('productos', sa.Column('id', sa.Integer, primary_key=True), sa.Column('nombre', sa.String(120), nullable=False), sa.Column('categoria', sa.String(80), nullable=False), sa.Column('precio', sa.Numeric(12,2), nullable=False), sa.Column('stock', sa.Integer, nullable=False), sa.Column('creado_en', sa.DateTime, nullable=False), sa.CheckConstraint('stock >= 0'), sa.CheckConstraint('precio >= 0'))
    op.create_table('movimientos_inventario', sa.Column('id', sa.Integer, primary_key=True), sa.Column('producto_id', sa.Integer, sa.ForeignKey('productos.id'), nullable=False), sa.Column('tipo', sa.String(10), nullable=False), sa.Column('cantidad', sa.Integer, nullable=False), sa.Column('observacion', sa.String(300)), sa.Column('fecha', sa.DateTime, nullable=False), sa.CheckConstraint('cantidad > 0'))

def downgrade():
    # Baseline adoption is deliberately non-destructive.
    pass
