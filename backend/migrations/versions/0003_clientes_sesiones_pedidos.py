"""Accounts, opaque sessions, guest/customer carts and order snapshots. No default users."""
from alembic import op
import sqlalchemy as sa

revision='0003'
down_revision='0002'
branch_labels=depends_on=None


def upgrade():
    # No inventory rows or product values are changed by this revision.
    existing=set(sa.inspect(op.get_bind()).get_table_names())
    tables=[
      ('usuarios',[
        sa.Column('id',sa.Integer,primary_key=True),sa.Column('nombre',sa.String(120),nullable=False),sa.Column('correo',sa.String(254),unique=True,nullable=False),sa.Column('password_hash',sa.String(512),nullable=False),sa.Column('rol',sa.String(20),server_default='cliente',nullable=False),sa.Column('activo',sa.Boolean,server_default=sa.true(),nullable=False),sa.Column('telefono',sa.String(30)),sa.Column('direccion',sa.String(500)),sa.Column('creado_en',sa.DateTime,nullable=False),sa.CheckConstraint("rol IN ('cliente','administrador')",name='ck_usuario_rol')]),
      ('sesiones_usuario',[
        sa.Column('id',sa.Integer,primary_key=True),sa.Column('usuario_id',sa.Integer,sa.ForeignKey('usuarios.id',ondelete='RESTRICT'),nullable=False),sa.Column('token_hash',sa.String(64),unique=True,nullable=False),sa.Column('expira_en',sa.DateTime,nullable=False),sa.Column('revocada',sa.Boolean,server_default=sa.false(),nullable=False),sa.Column('creado_en',sa.DateTime,nullable=False)]),
      ('recuperaciones_clave',[
        sa.Column('id',sa.Integer,primary_key=True),sa.Column('usuario_id',sa.Integer,sa.ForeignKey('usuarios.id',ondelete='RESTRICT'),nullable=False),sa.Column('token_hash',sa.String(64),unique=True,nullable=False),sa.Column('expira_en',sa.DateTime,nullable=False),sa.Column('usado',sa.Boolean,server_default=sa.false(),nullable=False)]),
      ('carritos',[
        sa.Column('id',sa.Integer,primary_key=True),sa.Column('usuario_id',sa.Integer,sa.ForeignKey('usuarios.id',ondelete='RESTRICT'),unique=True),sa.Column('invitado_hash',sa.String(64),unique=True),sa.Column('creado_en',sa.DateTime,nullable=False)]),
      ('carrito_items',[
        sa.Column('id',sa.Integer,primary_key=True),sa.Column('carrito_id',sa.Integer,sa.ForeignKey('carritos.id',ondelete='RESTRICT'),nullable=False),sa.Column('producto_id',sa.Integer,sa.ForeignKey('productos.id',ondelete='RESTRICT'),nullable=False),sa.Column('cantidad',sa.Integer,nullable=False),sa.UniqueConstraint('carrito_id','producto_id',name='uq_carrito_producto'),sa.CheckConstraint('cantidad > 0',name='ck_carrito_cantidad')]),
      ('pedidos',[
        sa.Column('id',sa.Integer,primary_key=True),sa.Column('usuario_id',sa.Integer,sa.ForeignKey('usuarios.id',ondelete='RESTRICT'),nullable=False),sa.Column('fecha',sa.DateTime,nullable=False),sa.Column('estado',sa.String(20),server_default='Pendiente',nullable=False),sa.Column('nombre',sa.String(120),nullable=False),sa.Column('telefono',sa.String(30),nullable=False),sa.Column('direccion',sa.String(500),nullable=False),sa.Column('observacion',sa.Text),sa.Column('total',sa.Numeric(14,2),nullable=False),sa.Column('idempotency_key',sa.String(100),nullable=False),sa.Column('confirmado_por',sa.Integer,sa.ForeignKey('usuarios.id',ondelete='RESTRICT')),sa.Column('confirmado_en',sa.DateTime),sa.UniqueConstraint('usuario_id','idempotency_key',name='uq_pedido_idempotencia'),sa.CheckConstraint('total >= 0',name='ck_pedido_total'),sa.CheckConstraint("estado IN ('Pendiente','Confirmado')",name='ck_pedido_estado')]),
      ('pedido_items',[
        sa.Column('id',sa.Integer,primary_key=True),sa.Column('pedido_id',sa.Integer,sa.ForeignKey('pedidos.id',ondelete='RESTRICT'),nullable=False),sa.Column('producto_id',sa.Integer,sa.ForeignKey('productos.id',ondelete='RESTRICT'),nullable=False),sa.Column('nombre',sa.String(120),nullable=False),sa.Column('precio',sa.Numeric(12,2),nullable=False),sa.Column('cantidad',sa.Integer,nullable=False),sa.CheckConstraint('cantidad > 0',name='ck_pedido_item_cantidad'),sa.CheckConstraint('precio >= 0',name='ck_pedido_item_precio')]),
    ]
    for name,columns in tables:
        if name not in existing: op.create_table(name,*columns)
    indexes={'sesiones_usuario':['usuario_id','expira_en'],'carrito_items':['carrito_id','producto_id'],'pedidos':['usuario_id'],'pedido_items':['pedido_id','producto_id']}
    inspector=sa.inspect(op.get_bind())
    for table,columns in indexes.items():
        names={index['name'] for index in inspector.get_indexes(table)}
        for column in columns:
            name=f'ix_{table}_{column}'
            if name not in names: op.create_index(name,table,[column])


def downgrade():
    # Logical rollback preserves customers, sessions and historical order data.
    # The previous application simply does not use these additive tables.
    pass
