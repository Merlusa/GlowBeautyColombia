from datetime import datetime
from decimal import Decimal
from typing import Literal
from pydantic import BaseModel, Field, ConfigDict

class ProductoDatos(BaseModel):
    nombre: str = Field(min_length=2, max_length=120)
    categoria: str = Field(default="General", min_length=2, max_length=80)
    precio: Decimal = Field(ge=0, max_digits=12, decimal_places=2)
    stock: int = Field(default=0, ge=0)

class ProductoCrear(ProductoDatos):
    pass

class ProductoSalida(ProductoDatos):
    id: int
    creado_en: datetime
    model_config = ConfigDict(from_attributes=True)

class MovimientoCrear(BaseModel):
    producto_id: int = Field(gt=0)
    tipo: Literal["ENTRADA", "SALIDA"]
    cantidad: int = Field(gt=0)
    observacion: str | None = Field(default=None, max_length=300)

class MovimientoSalida(BaseModel):
    id: int
    producto_id: int
    tipo: str
    cantidad: int
    observacion: str | None
    fecha: datetime
    model_config = ConfigDict(from_attributes=True)
