from datetime import datetime, timezone
from decimal import Decimal
from sqlalchemy import String, Integer, Numeric, DateTime, ForeignKey, CheckConstraint, Boolean, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from .database import Base

def utcnow():
    return datetime.now(timezone.utc).replace(tzinfo=None)

class CatalogoBase:
    id: Mapped[int] = mapped_column(primary_key=True)
    nombre: Mapped[str] = mapped_column(String(120), nullable=False)
    nombre_clave: Mapped[str] = mapped_column(String(240), unique=True, nullable=False)
    descripcion: Mapped[str | None] = mapped_column(Text)
    activo: Mapped[bool] = mapped_column(Boolean, default=True, server_default='true')
    creado_en: Mapped[datetime] = mapped_column(DateTime, default=utcnow)

class Categoria(CatalogoBase, Base):
    __tablename__ = 'categorias'

class Marca(CatalogoBase, Base):
    __tablename__ = 'marcas'

class Producto(Base):
    __tablename__ = 'productos'
    __table_args__ = (CheckConstraint('stock >= 0'), CheckConstraint('precio >= 0'), CheckConstraint('stock_minimo >= 0'))
    id: Mapped[int] = mapped_column(primary_key=True)
    nombre: Mapped[str] = mapped_column(String(120), nullable=False)
    nombre_clave: Mapped[str] = mapped_column(String(240), unique=True, nullable=False)
    categoria_id: Mapped[int] = mapped_column(ForeignKey('categorias.id', ondelete='RESTRICT'), nullable=False, index=True)
    marca_id: Mapped[int | None] = mapped_column(ForeignKey('marcas.id', ondelete='RESTRICT'), index=True)
    descripcion: Mapped[str | None] = mapped_column(Text)
    imagen_url: Mapped[str | None] = mapped_column(String(2048))
    precio: Mapped[Decimal] = mapped_column(Numeric(12, 2), default=0)
    stock: Mapped[int] = mapped_column(Integer, default=0)
    stock_minimo: Mapped[int] = mapped_column(Integer, default=5, server_default='5')
    activo: Mapped[bool] = mapped_column(Boolean, default=True, server_default='true')
    creado_en: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    categoria_rel: Mapped[Categoria] = relationship(lazy='joined')
    marca_rel: Mapped[Marca | None] = relationship(lazy='joined')
    movimientos: Mapped[list['Movimiento']] = relationship(back_populates='producto', passive_deletes=True)

    @property
    def categoria(self) -> str:
        return self.categoria_rel.nombre

    @property
    def marca(self) -> str | None:
        return self.marca_rel.nombre if self.marca_rel else None

    @property
    def estado(self) -> str:
        if not self.activo: return 'Inactivo'
        if self.stock == 0: return 'Agotado'
        return 'Bajo inventario' if self.stock <= self.stock_minimo else 'Disponible'

class Movimiento(Base):
    __tablename__ = 'movimientos_inventario'
    __table_args__ = (CheckConstraint('cantidad > 0'),)
    id: Mapped[int] = mapped_column(primary_key=True)
    producto_id: Mapped[int] = mapped_column(ForeignKey('productos.id', ondelete='RESTRICT'), nullable=False)
    tipo: Mapped[str] = mapped_column(String(10), nullable=False)
    cantidad: Mapped[int] = mapped_column(Integer, nullable=False)
    observacion: Mapped[str | None] = mapped_column(String(300))
    fecha: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    producto: Mapped[Producto] = relationship(back_populates='movimientos')
