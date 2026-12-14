from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from .models import Categoria, Marca, Producto
from .schemas import clave_nombre
from .image_models import ImagenProducto


def guardar(db: Session, entity):
    try:
        db.commit()
        db.refresh(entity)
        return entity
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, 'La operación entra en conflicto con un nombre existente o con registros relacionados.')


def obtener(db, model, id, bloquear=False):
    query = select(model).where(model.id == id)
    if bloquear: query = query.with_for_update(of=model)
    entity = db.scalar(query)
    if not entity: raise HTTPException(404, 'El registro no existe.')
    return entity


def datos_producto(db, datos, actual=None):
    fields = datos.model_fields_set
    values = datos.model_dump(exclude={'categoria', 'stock'})
    categoria_id = datos.categoria_id
    if categoria_id is None and datos.categoria:
        categoria_id = db.scalar(select(Categoria.id).where(Categoria.nombre_clave == clave_nombre(datos.categoria)))
        if categoria_id is None: raise HTTPException(422, 'La categoría indicada no existe. Regístrala primero.')
    if categoria_id is None:
        categoria_id = actual.categoria_id if actual else db.scalar(select(Categoria.id).where(Categoria.nombre_clave == 'general'))
    if categoria_id is None: raise HTTPException(422, 'Selecciona una categoría activa.')
    categoria = obtener(db, Categoria, categoria_id, True)
    if datos.categoria and clave_nombre(datos.categoria) != categoria.nombre_clave:
        raise HTTPException(422, 'El nombre y el identificador de categoría no coinciden.')
    if not categoria.activo and (actual is None or actual.categoria_id != categoria_id):
        raise HTTPException(409, 'No se pueden asignar productos a una categoría inactiva.')
    marca_id = datos.marca_id if actual is None or 'marca_id' in fields else actual.marca_id
    if marca_id:
        marca = obtener(db, Marca, marca_id, True)
        if not marca.activo and (actual is None or actual.marca_id != marca_id):
            raise HTTPException(409, 'No se pueden asignar productos a una marca inactiva.')
    # Preserve newly added fields omitted by older PUT clients.
    if actual:
        for field in ('descripcion', 'stock_minimo', 'imagen_url'):
            if field not in fields: values[field] = getattr(actual, field)
    image = values.get('imagen_url')
    if image and image.startswith('/api/imagenes/productos/') and db.get(ImagenProducto, image.rsplit('/', 1)[-1]) is None:
        raise HTTPException(422, 'La imagen seleccionada no existe. Vuelve a subirla.')
    values.update(categoria_id=categoria_id, marca_id=marca_id, nombre_clave=clave_nombre(datos.nombre))
    return values
