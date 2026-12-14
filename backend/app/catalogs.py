from fastapi import APIRouter, Depends
from sqlalchemy import select, func
from sqlalchemy.orm import Session
from .database import get_db
from .models import Categoria, Marca, Producto
from .schemas import CatalogoDatos, CategoriaDatos, CatalogoSalida, EstadoDatos, clave_nombre
from .services import obtener, guardar
from .auth import require_admin


def catalogo_router(model, path, relation, schema=CatalogoDatos):
    router = APIRouter(prefix='/api/' + path, tags=[path], dependencies=[Depends(require_admin)])

    def salida(db, entity):
        data = CatalogoSalida.model_validate(entity)
        data.productos_asociados = db.scalar(select(func.count()).select_from(Producto).where(relation == entity.id))
        return data

    @router.get('', response_model=list[CatalogoSalida], name='listar_' + path)
    def listar(db: Session = Depends(get_db)):
        rows = db.execute(select(model, func.count(Producto.id)).outerjoin(Producto, relation == model.id).group_by(model.id).order_by(model.nombre)).all()
        return [CatalogoSalida.model_validate(entity).model_copy(update={'productos_asociados': count}) for entity, count in rows]

    @router.post('', response_model=CatalogoSalida, status_code=201, name='crear_' + path)
    def crear(datos: schema, db: Session = Depends(get_db)):
        entity = model(**datos.model_dump(), nombre_clave=clave_nombre(datos.nombre))
        db.add(entity)
        return salida(db, guardar(db, entity))

    @router.put('/{id}', response_model=CatalogoSalida, name='editar_' + path)
    def editar(id: int, datos: schema, db: Session = Depends(get_db)):
        entity = obtener(db, model, id, True)
        for key, value in datos.model_dump().items(): setattr(entity, key, value)
        entity.nombre_clave = clave_nombre(datos.nombre)
        return salida(db, guardar(db, entity))

    @router.patch('/{id}/estado', response_model=CatalogoSalida, name='estado_' + path)
    def estado(id: int, datos: EstadoDatos, db: Session = Depends(get_db)):
        entity = obtener(db, model, id, True)
        entity.activo = datos.activo
        return salida(db, guardar(db, entity))

    return router

categorias = catalogo_router(Categoria, 'categorias', Producto.categoria_id, CategoriaDatos)
marcas = catalogo_router(Marca, 'marcas', Producto.marca_id)
