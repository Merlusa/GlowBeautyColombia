import os
from contextlib import asynccontextmanager
from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from sqlalchemy import select
from .database import Base, engine, get_db
from .models import Producto, Movimiento
from .schemas import ProductoCrear, ProductoSalida, MovimientoCrear, MovimientoSalida

@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    yield

app = FastAPI(title="Glow Beauty Colombia API", version="1.0.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv("FRONTEND_ORIGIN", "http://localhost:5173").split(","),
    allow_methods=["*"], allow_headers=["*"]
)

@app.get("/")
def inicio():
    return {"mensaje": "API Glow Beauty Colombia activa", "docs": "/docs"}

@app.get("/api/productos", response_model=list[ProductoSalida])
def listar_productos(db: Session = Depends(get_db)):
    return db.scalars(select(Producto).order_by(Producto.id.desc())).all()

@app.post("/api/productos", response_model=ProductoSalida, status_code=201)
def crear_producto(datos: ProductoCrear, db: Session = Depends(get_db)):
    producto = Producto(**datos.model_dump())
    db.add(producto); db.commit(); db.refresh(producto)
    return producto

@app.get("/api/productos/{id}", response_model=ProductoSalida)
def obtener_producto(id: int, db: Session = Depends(get_db)):
    producto = db.get(Producto, id)
    if not producto: raise HTTPException(404, "El producto no existe.")
    return producto

@app.put("/api/productos/{id}", response_model=ProductoSalida)
def actualizar_producto(id: int, datos: ProductoCrear, db: Session = Depends(get_db)):
    producto = db.get(Producto, id)
    if not producto: raise HTTPException(404, "El producto no existe.")
    for campo, valor in datos.model_dump().items(): setattr(producto, campo, valor)
    db.commit(); db.refresh(producto)
    return producto

@app.delete("/api/productos/{id}")
def eliminar_producto(id: int, db: Session = Depends(get_db)):
    producto = db.get(Producto, id)
    if not producto: raise HTTPException(404, "El producto no existe.")
    if db.scalar(select(Movimiento).where(Movimiento.producto_id == id)):
        raise HTTPException(409, "No se puede eliminar: el producto tiene movimientos asociados.")
    db.delete(producto); db.commit()
    return {"mensaje": "Producto eliminado."}

@app.get("/api/movimientos", response_model=list[MovimientoSalida])
def listar_movimientos(db: Session = Depends(get_db)):
    return db.scalars(select(Movimiento).order_by(Movimiento.fecha.desc())).all()

@app.post("/api/movimientos", response_model=MovimientoSalida, status_code=201)
def crear_movimiento(datos: MovimientoCrear, db: Session = Depends(get_db)):
    producto = db.get(Producto, datos.producto_id)
    if not producto: raise HTTPException(404, "El producto no existe.")
    if datos.cantidad <= 0: raise HTTPException(422, "La cantidad debe ser mayor que cero.")
    if datos.tipo == "SALIDA" and producto.stock < datos.cantidad:
        raise HTTPException(409, f"Stock insuficiente. Disponible: {producto.stock}.")
    producto.stock += datos.cantidad if datos.tipo == "ENTRADA" else -datos.cantidad
    movimiento = Movimiento(**datos.model_dump())
    db.add(movimiento); db.commit(); db.refresh(movimiento)
    return movimiento

@app.get("/api/inventario")
def inventario(db: Session = Depends(get_db)):
    productos = db.scalars(select(Producto).order_by(Producto.nombre)).all()
    return [{"producto_id": p.id, "nombre": p.nombre, "categoria": p.categoria, "stock": p.stock} for p in productos]
