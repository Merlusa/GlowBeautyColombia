"""Allow a real seller role without changing existing accounts or business records."""
from alembic import op
import sqlalchemy as sa

revision = '0004'
down_revision = '0003'
branch_labels = depends_on = None


def upgrade():
    # Replace only the validation constraint; no account/stock/history is rewritten.
    op.execute(sa.text('ALTER TABLE usuarios DROP CONSTRAINT ck_usuario_rol'))
    op.create_check_constraint('ck_usuario_rol', 'usuarios', "rol IN ('cliente','administrador','vendedor')")


def downgrade():
    # Preserve sellers and their history. A logical downgrade does not erase roles.
    pass
