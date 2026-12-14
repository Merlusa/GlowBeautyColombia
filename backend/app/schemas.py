import re
import unicodedata
from datetime import datetime
from decimal import Decimal
from typing import Literal
from pydantic import BaseModel, Field, ConfigDict, field_validator, HttpUrl


def limpiar_nombre(value: str) -> str:
    return ' '.join(unicodedata.normalize('NFKC', value).split())


def clave_nombre(value: str) -> str:
    return limpiar_nombre(value).casefold()

class NombreDatos(BaseModel):
    nombre: str = Field(min_length=2, max_length=120)

    @field_validator('nombre', mode='before')
    @classmethod
    def normalizar(cls, value):
        return limpiar_nombre(value) if isinstance(value, str) else value

class CatalogoDatos(NombreDatos):
    descripcion: str | None = Field(default=None, max_length=2000)
    activo: bool = True

class CatalogoSalida(CatalogoDatos):
    id: int
    creado_en: datetime
    productos_asociados: int = 0
    model_config = ConfigDict(from_attributes=True)

class CategoriaDatos(CatalogoDatos):
    # Preserve the original category-name bound for legacy API consumers/rollback.
    nombre: str = Field(min_length=2, max_length=80)

class EstadoDatos(BaseModel):
    activo: bool

class ProductoDatos(NombreDatos):
    # categoria is accepted for existing clients and resolved to a real FK.
    categoria: str | None = Field(default=None, min_length=2, max_length=120)
    categoria_id: int | None = Field(default=None, gt=0)
    marca_id: int | None = Field(default=None, gt=0)
    descripcion: str | None = Field(default=None, max_length=5000)
    precio: Decimal = Field(gt=0, max_digits=12, decimal_places=2)
    stock_minimo: int = Field(default=5, ge=0, strict=True)
    imagen_url: str | None = Field(default=None, max_length=2048)

    @field_validator('imagen_url')
    @classmethod
    def validar_imagen(cls, value):
        if value:
            if re.fullmatch(r'/api/imagenes/productos/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}', value):
                return value
            return str(HttpUrl(value))
        return None

class ProductoCrear(ProductoDatos):
    stock: int = Field(default=0, ge=0, strict=True)

class ProductoEditar(ProductoDatos):
    # Legacy PUT clients may send unchanged stock, but cannot adjust it here.
    stock: int | None = Field(default=None, ge=0, strict=True)

class ProductoSalida(NombreDatos):
    id: int
    categoria: str
    categoria_id: int
    marca: str | None
    marca_id: int | None
    descripcion: str | None
    imagen_url: str | None
    precio: Decimal
    stock: int
    stock_minimo: int
    activo: bool
    estado: str
    creado_en: datetime
    model_config = ConfigDict(from_attributes=True)

class MovimientoCrear(BaseModel):
    producto_id: int = Field(gt=0)
    tipo: Literal['ENTRADA', 'SALIDA']
    cantidad: int = Field(gt=0, strict=True)
    observacion: str | None = Field(default=None, max_length=300)

class MovimientoSalida(BaseModel):
    id: int
    producto_id: int
    tipo: str
    cantidad: int
    observacion: str | None
    fecha: datetime
    model_config = ConfigDict(from_attributes=True)
