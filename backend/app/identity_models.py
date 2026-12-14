"""Identity and customer data; inventory models remain the source of product stock."""
from decimal import Decimal
from datetime import datetime
from sqlalchemy import String, DateTime, Boolean, Integer, Numeric, Text, ForeignKey, CheckConstraint, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship
from .database import Base
from .models import utcnow


class Usuario(Base):
    __tablename__ = 'usuarios'
    __table_args__ = (CheckConstraint("rol IN ('cliente','administrador','vendedor')", name='ck_usuario_rol'),)
    id: Mapped[int] = mapped_column(primary_key=True)
    nombre: Mapped[str] = mapped_column(String(120))
    correo: Mapped[str] = mapped_column(String(254), unique=True)
    password_hash: Mapped[str] = mapped_column(String(512))
    rol: Mapped[str] = mapped_column(String(20), default='cliente', server_default='cliente')
    activo: Mapped[bool] = mapped_column(Boolean, default=True, server_default='true')
    telefono: Mapped[str | None] = mapped_column(String(30))
    direccion: Mapped[str | None] = mapped_column(String(500))
    creado_en: Mapped[datetime] = mapped_column(DateTime, default=utcnow)


class SesionUsuario(Base):
    __tablename__ = 'sesiones_usuario'
    id: Mapped[int] = mapped_column(primary_key=True)
    usuario_id: Mapped[int] = mapped_column(ForeignKey('usuarios.id', ondelete='RESTRICT'), index=True)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    expira_en: Mapped[datetime] = mapped_column(DateTime, index=True)
    revocada: Mapped[bool] = mapped_column(Boolean, default=False, server_default='false')
    creado_en: Mapped[datetime] = mapped_column(DateTime, default=utcnow)


class RecuperacionClave(Base):
    __tablename__ = 'recuperaciones_clave'
    id: Mapped[int] = mapped_column(primary_key=True)
    usuario_id: Mapped[int] = mapped_column(ForeignKey('usuarios.id', ondelete='RESTRICT'))
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    expira_en: Mapped[datetime] = mapped_column(DateTime)
    usado: Mapped[bool] = mapped_column(Boolean, default=False, server_default='false')


class Carrito(Base):
    __tablename__ = 'carritos'
    id: Mapped[int] = mapped_column(primary_key=True)
    usuario_id: Mapped[int | None] = mapped_column(ForeignKey('usuarios.id', ondelete='RESTRICT'), unique=True)
    invitado_hash: Mapped[str | None] = mapped_column(String(64), unique=True)
    creado_en: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    items: Mapped[list['CarritoItem']] = relationship(back_populates='carrito', cascade='all, delete-orphan')


class CarritoItem(Base):
    __tablename__ = 'carrito_items'
    __table_args__ = (UniqueConstraint('carrito_id','producto_id',name='uq_carrito_producto'), CheckConstraint('cantidad > 0',name='ck_carrito_cantidad'))
    id: Mapped[int] = mapped_column(primary_key=True)
    carrito_id: Mapped[int] = mapped_column(ForeignKey('carritos.id', ondelete='RESTRICT'), index=True)
    producto_id: Mapped[int] = mapped_column(ForeignKey('productos.id', ondelete='RESTRICT'), index=True)
    cantidad: Mapped[int] = mapped_column(Integer)
    carrito: Mapped[Carrito] = relationship(back_populates='items')


class Pedido(Base):
    __tablename__ = 'pedidos'
    __table_args__ = (UniqueConstraint('usuario_id','idempotency_key',name='uq_pedido_idempotencia'), CheckConstraint('total >= 0',name='ck_pedido_total'), CheckConstraint("estado IN ('Pendiente','Confirmado')",name='ck_pedido_estado'))
    id: Mapped[int] = mapped_column(primary_key=True)
    usuario_id: Mapped[int] = mapped_column(ForeignKey('usuarios.id', ondelete='RESTRICT'), index=True)
    fecha: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    estado: Mapped[str] = mapped_column(String(20), default='Pendiente', server_default='Pendiente')
    nombre: Mapped[str] = mapped_column(String(120))
    telefono: Mapped[str] = mapped_column(String(30))
    direccion: Mapped[str] = mapped_column(String(500))
    observacion: Mapped[str | None] = mapped_column(Text)
    total: Mapped[Decimal] = mapped_column(Numeric(14,2))
    idempotency_key: Mapped[str] = mapped_column(String(100))
    confirmado_por: Mapped[int | None] = mapped_column(ForeignKey('usuarios.id', ondelete='RESTRICT'))
    confirmado_en: Mapped[datetime | None] = mapped_column(DateTime)
    items: Mapped[list['PedidoItem']] = relationship(lazy='selectin', order_by='PedidoItem.id')


class PedidoItem(Base):
    __tablename__ = 'pedido_items'
    __table_args__ = (CheckConstraint('cantidad > 0',name='ck_pedido_item_cantidad'), CheckConstraint('precio >= 0',name='ck_pedido_item_precio'))
    id: Mapped[int] = mapped_column(primary_key=True)
    pedido_id: Mapped[int] = mapped_column(ForeignKey('pedidos.id', ondelete='RESTRICT'), index=True)
    producto_id: Mapped[int] = mapped_column(ForeignKey('productos.id', ondelete='RESTRICT'), index=True)
    nombre: Mapped[str] = mapped_column(String(120))
    precio: Mapped[Decimal] = mapped_column(Numeric(12,2))
    cantidad: Mapped[int] = mapped_column(Integer)
