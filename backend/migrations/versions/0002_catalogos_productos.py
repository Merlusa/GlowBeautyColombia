"""Normalize categories; add optional brands and product metadata without losing inventory."""
from datetime import datetime, timezone
import unicodedata
from alembic import op
import sqlalchemy as sa

revision = '0002'
down_revision = '0001'
branch_labels = depends_on = None

def clean(value):
    return ' '.join(unicodedata.normalize('NFKC', value).split())

def upgrade():
    bind = op.get_bind()
    # Freeze writes for consistent backfill; PostgreSQL rolls back the entire revision on failure.
    bind.execute(sa.text('LOCK TABLE productos, movimientos_inventario IN SHARE ROW EXCLUSIVE MODE'))
    rows = bind.execute(sa.text('SELECT id, nombre FROM productos ORDER BY id')).mappings().all()
    keys = [clean(row['nombre']).casefold() for row in rows]
    if len(keys) != len(set(keys)):
        raise RuntimeError('Hay nombres de producto duplicados. Revisarlos antes de migrar; no se renombra ni elimina información.')
    tables = set(sa.inspect(bind).get_table_names())
    for table in ('categorias', 'marcas'):
        if table not in tables:
            op.create_table(table, sa.Column('id', sa.Integer, primary_key=True), sa.Column('nombre', sa.String(120), nullable=False), sa.Column('nombre_clave', sa.String(240), nullable=False, unique=True), sa.Column('descripcion', sa.Text), sa.Column('activo', sa.Boolean, nullable=False, server_default=sa.true()), sa.Column('creado_en', sa.DateTime, nullable=False))
    columns = {c['name'] for c in sa.inspect(bind).get_columns('productos')}
    if 'categoria' in columns:
        op.alter_column('productos', 'categoria', new_column_name='categoria_legacy', type_=sa.String(120), nullable=True)
    additions = [sa.Column('nombre_clave', sa.String(240)), sa.Column('categoria_id', sa.Integer), sa.Column('marca_id', sa.Integer), sa.Column('descripcion', sa.Text), sa.Column('imagen_url', sa.String(2048)), sa.Column('stock_minimo', sa.Integer, nullable=False, server_default='5'), sa.Column('activo', sa.Boolean, nullable=False, server_default=sa.true())]
    for column in additions:
        if column.name not in columns: op.add_column('productos', column)
    for row in bind.execute(sa.text('SELECT id, nombre, categoria_legacy FROM productos ORDER BY id')).mappings():
        category = clean(row['categoria_legacy'] or 'General')
        key = category.casefold()
        category_id = bind.execute(sa.text('SELECT id FROM categorias WHERE nombre_clave=:key'), {'key': key}).scalar()
        if category_id is None:
            category_id = bind.execute(sa.text('INSERT INTO categorias(nombre,nombre_clave,activo,creado_en) VALUES (:name,:key,true,:date) RETURNING id'), {'name': category, 'key': key, 'date': datetime.now(timezone.utc).replace(tzinfo=None)}).scalar()
        bind.execute(sa.text('UPDATE productos SET categoria_id=:category, nombre_clave=:key WHERE id=:id'), {'category': category_id, 'key': clean(row['nombre']).casefold(), 'id': row['id']})
    op.alter_column('productos', 'categoria_id', nullable=False)
    op.alter_column('productos', 'nombre_clave', nullable=False)
    inspector = sa.inspect(bind)
    constraints = {x['name'] for x in inspector.get_unique_constraints('productos')}
    if 'uq_productos_nombre_clave' not in constraints: op.create_unique_constraint('uq_productos_nombre_clave', 'productos', ['nombre_clave'])
    checks = {x['name'] for x in inspector.get_check_constraints('productos')}
    if 'ck_productos_stock_minimo' not in checks: op.create_check_constraint('ck_productos_stock_minimo', 'productos', 'stock_minimo >= 0')
    fks = {x['name'] for x in inspector.get_foreign_keys('productos')}
    for name, column, target in [('fk_producto_categoria','categoria_id','categorias'),('fk_producto_marca','marca_id','marcas')]:
        if name not in fks: op.create_foreign_key(name, 'productos', target, [column], ['id'], ondelete='RESTRICT')
    indexes = {x['name'] for x in inspector.get_indexes('productos')}
    for column in ('categoria_id','marca_id'):
        if 'ix_productos_' + column not in indexes: op.create_index('ix_productos_' + column, 'productos', [column])

def downgrade():
    # Logical rollback: restore the legacy column, retaining all new metadata and tables.
    # No DROP, TRUNCATE or DELETE: legacy clients can write while metadata stays recoverable.
    bind = op.get_bind()
    bind.execute(sa.text('LOCK TABLE productos IN SHARE ROW EXCLUSIVE MODE'))
    bind.execute(sa.text('UPDATE productos p SET categoria_legacy=c.nombre FROM categorias c WHERE c.id=p.categoria_id'))
    op.alter_column('productos', 'categoria_id', nullable=True)
    op.alter_column('productos', 'nombre_clave', nullable=True)
    op.alter_column('productos', 'categoria_legacy', new_column_name='categoria', nullable=False)
