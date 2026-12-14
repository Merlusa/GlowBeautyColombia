"""Public catalog, private carts and immutable order snapshots."""
import secrets
from decimal import Decimal
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, ConfigDict, Field, field_validator
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from .database import get_db
from .models import Producto, Categoria, Marca, Movimiento, utcnow
from .identity_models import Usuario, Carrito, CarritoItem, Pedido, PedidoItem
from .auth import optional_user, require_customer, require_staff, check_origin, cookie, digest, GUEST_COOKIE
from .schemas import limpiar_nombre

router = APIRouter(tags=['clientes'])


def catalog_product(p: Producto):
    return {key:getattr(p,key) for key in ('id','nombre','categoria','categoria_id','marca','marca_id','descripcion','imagen_url','precio','stock')}


@router.get('/api/catalogo')
def catalog(db: Session=Depends(get_db)):
    return [catalog_product(p) for p in db.scalars(select(Producto).where(Producto.activo.is_(True)).order_by(Producto.id.desc())).all()]


@router.get('/api/catalogo/filtros')
def catalog_filters(db: Session=Depends(get_db)):
    cats=db.execute(select(Categoria.id,Categoria.nombre).join(Producto,Producto.categoria_id==Categoria.id).where(Producto.activo.is_(True)).distinct().order_by(Categoria.nombre)).all()
    brands=db.execute(select(Marca.id,Marca.nombre).join(Producto,Producto.marca_id==Marca.id).where(Producto.activo.is_(True)).distinct().order_by(Marca.nombre)).all()
    return {'categorias':[{'id':id,'nombre':name} for id,name in cats],'marcas':[{'id':id,'nombre':name} for id,name in brands]}


def user_cart(db: Session,user: Usuario) -> Carrito:
    # Serialize account cart creation and every cart operation for this account.
    db.scalar(select(Usuario).where(Usuario.id==user.id).with_for_update())
    cart=db.scalar(select(Carrito).where(Carrito.usuario_id==user.id).with_for_update())
    if cart is None:
        cart=Carrito(usuario_id=user.id);db.add(cart);db.flush()
    return cart


def guest_cart(db: Session,request: Request,response: Response,create=True) -> Carrito | None:
    token=request.cookies.get(GUEST_COOKIE)
    cart=None
    if token and len(token)<=200:
        cart=db.scalar(select(Carrito).where(Carrito.invitado_hash==digest(token),Carrito.usuario_id.is_(None)).with_for_update())
    if cart is None and create:
        token=secrets.token_urlsafe(48)
        cart=Carrito(invitado_hash=digest(token));db.add(cart);db.flush()
        cookie(response,request,GUEST_COOKIE,token,30*24*60*60)
    return cart


def cart_items(db: Session,cart: Carrito):
    return db.scalars(select(CarritoItem).where(CarritoItem.carrito_id==cart.id).order_by(CarritoItem.producto_id)).all()


def merge_guest_cart(db: Session,user: Usuario,request: Request):
    token=request.cookies.get(GUEST_COOKIE)
    if not token or len(token)>200: return
    guest=db.scalar(select(Carrito).where(Carrito.invitado_hash==digest(token),Carrito.usuario_id.is_(None)).with_for_update())
    if guest is None: return
    cart=user_cart(db,user)
    existing={i.producto_id:i for i in cart_items(db,cart)}
    guest_items=cart_items(db,guest)
    candidate_ids={item.producto_id for item in guest_items}
    if len(set(existing)|candidate_ids)>100:
        raise HTTPException(409,'Los carritos combinados superan cien productos diferentes. Reduce el carrito invitado antes de iniciar sesión; no se han borrado sus productos.')
    for item in guest_items:
        product=db.get(Producto,item.producto_id)
        if product:
            current=existing.get(item.producto_id)
            requested=min(100000,item.cantidad+(current.cantidad if current else 0))
            # Unavailable selections remain visible so the customer can remove them;
            # available selections are capped to real stock without consuming stock.
            quantity=min(product.stock,requested) if product.activo and product.stock>0 else requested
            if current: current.cantidad=quantity
            else: db.add(CarritoItem(carrito_id=cart.id,producto_id=item.producto_id,cantidad=quantity))
        db.delete(item)
    # Retain the guest cart shell without its now-invalid bearer capability.
    guest.invitado_hash=None


def cart_output(db: Session,cart: Carrito):
    output=[];total=Decimal('0.00');quantity=0
    for item in cart_items(db,cart):
        p=db.get(Producto,item.producto_id)
        output.append({'producto_id':p.id,'nombre':p.nombre,'imagen_url':p.imagen_url,'categoria':p.categoria,'marca':p.marca,'precio':p.precio,'cantidad':item.cantidad,'stock':p.stock,'activo':p.activo})
        total+=p.precio*item.cantidad;quantity+=item.cantidad
    return {'items':output,'total':total,'cantidad_total':quantity}


@router.get('/api/carrito')
def get_cart(request: Request,response: Response,user: Usuario | None=Depends(optional_user),db: Session=Depends(get_db)):
    cart=user_cart(db,user) if user else guest_cart(db,request,response)
    result=cart_output(db,cart);db.commit()
    return result


class CartInput(BaseModel):
    cantidad: int = Field(ge=0,le=100000,strict=True)
    model_config=ConfigDict(extra='forbid')


@router.put('/api/carrito/items/{producto_id}')
def set_cart_item(producto_id:int,data:CartInput,request:Request,response:Response,user:Usuario|None=Depends(optional_user),db:Session=Depends(get_db)):
    check_origin(request)
    cart=user_cart(db,user) if user else guest_cart(db,request,response)
    existing=db.scalar(select(CarritoItem).where(CarritoItem.carrito_id==cart.id,CarritoItem.producto_id==producto_id))
    if data.cantidad==0:
        if existing: db.delete(existing);db.flush()
    else:
        p=db.scalar(select(Producto).where(Producto.id==producto_id).with_for_update(of=Producto))
        if not p: raise HTTPException(404,'El producto no existe.')
        if not p.activo: raise HTTPException(409,'El producto ya no está disponible.')
        if p.precio<=0: raise HTTPException(409,'El precio del producto necesita revisión antes de comprarlo.')
        if data.cantidad>p.stock: raise HTTPException(409,f'Stock insuficiente. Disponible: {p.stock}.')
        if existing: existing.cantidad=data.cantidad
        else:
            if len(cart_items(db,cart))>=100: raise HTTPException(422,'El carrito admite hasta cien productos diferentes.')
            db.add(CarritoItem(carrito_id=cart.id,producto_id=p.id,cantidad=data.cantidad))
        db.flush()
    result=cart_output(db,cart);db.commit()
    return result


@router.delete('/api/carrito')
def clear_cart(request:Request,response:Response,user:Usuario|None=Depends(optional_user),db:Session=Depends(get_db)):
    check_origin(request)
    cart=user_cart(db,user) if user else guest_cart(db,request,response)
    for item in cart_items(db,cart): db.delete(item)
    db.commit()
    return {'items':[],'total':0,'cantidad_total':0}


class OrderInput(BaseModel):
    nombre:str=Field(min_length=2,max_length=120)
    telefono:str=Field(min_length=7,max_length=30)
    direccion:str=Field(min_length=5,max_length=500)
    observacion:str|None=Field(default=None,max_length=2000)
    idempotency_key:str=Field(min_length=16,max_length=100,pattern=r'^[A-Za-z0-9_-]+$')
    model_config=ConfigDict(extra='forbid')
    @field_validator('nombre','telefono','direccion',mode='before')
    @classmethod
    def strip_text(cls,value): return limpiar_nombre(value) if isinstance(value,str) else value


def order_output(p:Pedido):
    return {'id':p.id,'fecha':p.fecha,'estado':p.estado,'total':p.total,'nombre':p.nombre,'telefono':p.telefono,'direccion':p.direccion,'observacion':p.observacion,'items':[{'producto_id':i.producto_id,'nombre':i.nombre,'precio':i.precio,'cantidad':i.cantidad} for i in p.items]}


@router.post('/api/pedidos',status_code=201)
def create_order(data:OrderInput,user:Usuario=Depends(require_customer),db:Session=Depends(get_db)):
    cart=user_cart(db,user)
    previous=db.scalar(select(Pedido).where(Pedido.usuario_id==user.id,Pedido.idempotency_key==data.idempotency_key))
    if previous: return order_output(previous)
    items=cart_items(db,cart)
    if not items: raise HTTPException(409,'El carrito está vacío.')
    products={p.id:p for p in db.scalars(select(Producto).where(Producto.id.in_([i.producto_id for i in items])).order_by(Producto.id).with_for_update(of=Producto)).all()}
    total=Decimal('0.00')
    for item in items:
        p=products.get(item.producto_id)
        if not p or not p.activo or p.precio<=0 or item.cantidad>p.stock: raise HTTPException(409,'La disponibilidad o el precio del carrito ha cambiado. Revisa sus productos.')
        total+=p.precio*item.cantidad
    order=Pedido(usuario_id=user.id,nombre=data.nombre,telefono=data.telefono,direccion=data.direccion,observacion=data.observacion,idempotency_key=data.idempotency_key,total=total)
    db.add(order);db.flush()
    for item in items:
        p=products[item.producto_id]
        db.add(PedidoItem(pedido_id=order.id,producto_id=p.id,nombre=p.nombre,precio=p.precio,cantidad=item.cantidad))
        db.delete(item)
    db.commit();db.refresh(order)
    return order_output(order)


@router.get('/api/mis-pedidos')
def my_orders(user:Usuario=Depends(require_customer),db:Session=Depends(get_db)):
    return [order_output(p) for p in db.scalars(select(Pedido).where(Pedido.usuario_id==user.id).order_by(Pedido.id.desc())).all()]


@router.get('/api/mis-pedidos/{id}')
def my_order(id:int,user:Usuario=Depends(require_customer),db:Session=Depends(get_db)):
    order=db.scalar(select(Pedido).where(Pedido.id==id,Pedido.usuario_id==user.id))
    if not order: raise HTTPException(404,'El pedido no existe.')
    return order_output(order)


@router.get('/api/pedidos')
def admin_orders(user:Usuario=Depends(require_staff),db:Session=Depends(get_db)):
    return [order_output(p) for p in db.scalars(select(Pedido).order_by(Pedido.id.desc())).all()]


@router.patch('/api/pedidos/{id}/confirmar')
def confirm_order(id:int,user:Usuario=Depends(require_staff),db:Session=Depends(get_db)):
    order=db.scalar(select(Pedido).where(Pedido.id==id).with_for_update(of=Pedido))
    if not order: raise HTTPException(404,'El pedido no existe.')
    if order.estado=='Confirmado': return order_output(order)
    products={p.id:p for p in db.scalars(select(Producto).where(Producto.id.in_([i.producto_id for i in order.items])).order_by(Producto.id).with_for_update(of=Producto)).all()}
    for item in order.items:
        p=products.get(item.producto_id)
        if not p or not p.activo or p.stock<item.cantidad: raise HTTPException(409,'No hay disponibilidad suficiente para confirmar el pedido completo.')
    for item in order.items:
        p=products[item.producto_id];p.stock-=item.cantidad
        db.add(Movimiento(producto_id=p.id,tipo='SALIDA',cantidad=item.cantidad,observacion=f'Confirmación del pedido #{order.id}'))
    order.estado='Confirmado';order.confirmado_por=user.id;order.confirmado_en=utcnow()
    db.commit();db.refresh(order)
    return order_output(order)
