from datetime import datetime
from sqlalchemy import String, Integer, Numeric, DateTime, ForeignKey, CheckConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship
from .database import Base

class Producto(Base):
    __tablename__ = "productos"
    __table_args__ = (CheckConstraint("stock >= 0"), CheckConstraint("precio >= 0"))
    id: Mapped[int] = mapped_column(primary_key=True)
    nombre: Mapped[str] = mapped_column(String(120), nullable=False)
    categoria: Mapped[str] = mapped_column(String(80), default="General")
    precio: Mapped[float] = mapped_column(Numeric(12, 2), default=0)
    stock: Mapped[int] = mapped_column(Integer, default=0)
    creado_en: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    movimientos: Mapped[list["Movimiento"]] = relationship(back_populates="producto")

class Movimiento(Base):
    __tablename__ = "movimientos_inventario"
    __table_args__ = (CheckConstraint("cantidad > 0"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    producto_id: Mapped[int] = mapped_column(ForeignKey("productos.id"), nullable=False)
    tipo: Mapped[str] = mapped_column(String(10), nullable=False)
    cantidad: Mapped[int] = mapped_column(Integer, nullable=False)
    observacion: Mapped[str | None] = mapped_column(String(300))
    fecha: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    producto: Mapped[Producto] = relationship(back_populates="movimientos")
