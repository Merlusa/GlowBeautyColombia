"""Store uploaded product photographs durably without modifying existing data."""
from alembic import op
import sqlalchemy as sa

revision = '0005'
down_revision = '0004'
branch_labels = depends_on = None


def upgrade():
    if sa.inspect(op.get_bind()).has_table('imagenes_producto'):
        return
    op.create_table('imagenes_producto',
        sa.Column('id', sa.String(36), primary_key=True),
        sa.Column('contenido', sa.LargeBinary(), nullable=False),
        sa.Column('tipo_mime', sa.String(32), nullable=False),
        sa.Column('subido_por', sa.Integer(), sa.ForeignKey('usuarios.id', ondelete='RESTRICT'), nullable=False),
        sa.Column('creado_en', sa.DateTime(), nullable=False),
    )


def downgrade():
    # Logical rollback preserves existing photographs and their ownership.
    pass
