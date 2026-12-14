import os
from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from .database import get_db
from .models import Producto, Movimiento
from .schemas import ProductoCrear, ProductoEditar, ProductoSalida, MovimientoCrear, MovimientoSalida, EstadoDatos
from .services import datos_producto, guardar, obtener
from .catalogs import categorias, marcas
from .auth import router as auth_router, account_router, require_admin
from .customer import router as customer_router
from .images import router as images_router

# Schema changes are explicit Alembic migrations, never an application startup effect.
app = FastAPI(title='Glow Beauty Colombia API', version='1.1.0')
app.state.allowed_origins = [origin.strip() for origin in os.getenv('FRONTEND_ORIGIN', 'http://localhost:5173').split(',')]
app.add_middleware(CORSMiddleware, allow_origins=app.state.allowed_origins, allow_credentials=True, allow_methods=['*'], allow_headers=['*'])
app.include_router(categorias)
app.include_router(marcas)
app.include_router(auth_router)
app.include_router(account_router)
app.include_router(customer_router)
app.include_router(images_router)

@app.get('/')
def inicio():
    return {'mensaje': 'API Glow Beauty Colombia activa', 'docs': '/docs'}

@app.get('/api/productos', response_model=list[ProductoSalida], dependencies=[Depends(require_admin)])
def listar_productos(db: Session = Depends(get_db)):
    return db.scalars(select(Producto).order_by(Producto.id.desc())).all()

@app.post('/api/productos', response_model=ProductoSalida, status_code=201, dependencies=[Depends(require_admin)])
def crear_producto(datos: ProductoCrear, db: Session = Depends(get_db)):
    producto = Producto(**datos_producto(db, datos), stock=datos.stock)
    db.add(producto)
    return guardar(db, producto)

@app.get('/api/productos/{id}', response_model=ProductoSalida, dependencies=[Depends(require_admin)])
def obtener_producto(id: int, db: Session = Depends(get_db)):
    producto = db.get(Producto, id)
    if not producto: raise HTTPException(404, 'El producto no existe.')
    return producto

@app.put('/api/productos/{id}', response_model=ProductoSalida, dependencies=[Depends(require_admin)])
def actualizar_producto(id: int, datos: ProductoEditar, db: Session = Depends(get_db)):
    producto = obtener(db, Producto, id, True)
    if datos.stock is not None and datos.stock != producto.stock:
        raise HTTPException(409, 'Las existencias se modifican únicamente desde Inventario.')
    for campo, valor in datos_producto(db, datos, producto).items(): setattr(producto, campo, valor)
    return guardar(db, producto)

@app.patch('/api/productos/{id}/estado', response_model=ProductoSalida, dependencies=[Depends(require_admin)])
def estado_producto(id: int, datos: EstadoDatos, db: Session = Depends(get_db)):
    producto = obtener(db, Producto, id, True)
    producto.activo = datos.activo
    return guardar(db, producto)

@app.delete('/api/productos/{id}', dependencies=[Depends(require_admin)])
def eliminar_producto(id: int, db: Session = Depends(get_db)):
    producto = db.get(Producto, id)
    if not producto: raise HTTPException(404, 'El producto no existe.')
    if db.scalar(select(Movimiento).where(Movimiento.producto_id == id)):
        raise HTTPException(409, 'No se puede eliminar: el producto tiene movimientos asociados. Puedes desactivarlo.')
    try:
        db.delete(producto)
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, 'El producto tiene registros relacionados. Puedes desactivarlo.')
    return {'mensaje': 'Producto eliminado.'}

@app.get('/api/movimientos', response_model=list[MovimientoSalida], dependencies=[Depends(require_admin)])
def listar_movimientos(db: Session = Depends(get_db)):
    return db.scalars(select(Movimiento).order_by(Movimiento.fecha.desc(), Movimiento.id.desc())).all()

@app.post('/api/movimientos', response_model=MovimientoSalida, status_code=201, dependencies=[Depends(require_admin)])
def crear_movimiento(datos: MovimientoCrear, db: Session = Depends(get_db)):
    # Lock the product row: two concurrent exits cannot consume the same stock.
    producto = db.scalar(select(Producto).where(Producto.id == datos.producto_id).with_for_update(of=Producto))
    if not producto: raise HTTPException(404, 'El producto no existe.')
    if not producto.activo: raise HTTPException(409, 'No se permiten movimientos sobre productos inactivos.')
    if datos.tipo == 'SALIDA' and producto.stock < datos.cantidad:
        raise HTTPException(409, f'Stock insuficiente. Disponible: {producto.stock}.')
    producto.stock += datos.cantidad if datos.tipo == 'ENTRADA' else -datos.cantidad
    movimiento = Movimiento(**datos.model_dump())
    db.add(movimiento)
    return guardar(db, movimiento)

@app.get('/api/inventario', dependencies=[Depends(require_admin)])
def inventario(db: Session = Depends(get_db)):
    productos = db.scalars(select(Producto).order_by(Producto.nombre)).all()
    return [{'producto_id': p.id, 'nombre': p.nombre, 'categoria': p.categoria, 'stock': p.stock, 'categoria_id': p.categoria_id, 'marca_id': p.marca_id, 'marca': p.marca, 'stock_minimo': p.stock_minimo, 'activo': p.activo, 'estado': p.estado} for p in productos]
