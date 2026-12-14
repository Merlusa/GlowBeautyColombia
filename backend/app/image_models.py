"""Product photographs stored durably in PostgreSQL, not an ephemeral web disk."""
from datetime import datetime
from sqlalchemy import DateTime, ForeignKey, LargeBinary, String
from sqlalchemy.orm import Mapped, mapped_column
from .database import Base
from .models import utcnow


class ImagenProducto(Base):
    __tablename__ = 'imagenes_producto'
    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    contenido: Mapped[bytes] = mapped_column(LargeBinary)
    tipo_mime: Mapped[str] = mapped_column(String(32))
    subido_por: Mapped[int] = mapped_column(ForeignKey('usuarios.id', ondelete='RESTRICT'))
    creado_en: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
