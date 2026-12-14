"""Real database-backed sessions. Profiles validate stored roles; no default administrator."""
import base64
import hashlib
import hmac
import os
import re
import secrets
import time
import logging
from collections import defaultdict, deque
from datetime import timedelta
from threading import Lock
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, ConfigDict, Field, field_validator
from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from .database import get_db
from .models import utcnow
from .schemas import limpiar_nombre
from .identity_models import Usuario, SesionUsuario, RecuperacionClave

SESSION_COOKIE = 'glow_session'
GUEST_COOKIE = 'glow_cart'
SESSION_SECONDS = 8 * 60 * 60
router = APIRouter(prefix='/api/auth', tags=['autenticación'])
account_router = APIRouter(prefix='/api/cuenta', tags=['cuenta'])


def digest(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    derived = hashlib.scrypt(password.encode(), salt=salt, n=16384, r=8, p=1, dklen=32)
    return 'scrypt$16384$8$1$' + base64.b64encode(salt).decode() + '$' + base64.b64encode(derived).decode()


def verify_password(password: str, encoded: str) -> bool:
    try:
        algorithm, n, r, p, salt, expected = encoded.split('$')
        if algorithm != 'scrypt' or (n,r,p) != ('16384','8','1'): return False
        actual = hashlib.scrypt(password.encode(), salt=base64.b64decode(salt), n=int(n), r=int(r), p=int(p), dklen=32)
        return hmac.compare_digest(actual, base64.b64decode(expected))
    except (ValueError, TypeError):
        return False


_DUMMY_PASSWORD = hash_password(secrets.token_urlsafe(32))
_attempts = defaultdict(deque)
_attempt_lock = Lock()


def throttle(request: Request):
    key = request.client.host if request.client else 'unknown'
    now = time.monotonic()
    with _attempt_lock:
        if len(_attempts) > 4096:
            for old in list(_attempts):
                if not _attempts[old] or now - _attempts[old][-1] > 600: del _attempts[old]
        attempts = _attempts[key]
        while attempts and now - attempts[0] > 600: attempts.popleft()
        if len(attempts) >= 12:
            raise HTTPException(429, 'Demasiados intentos. Espera unos minutos antes de intentar nuevamente.', headers={'Retry-After':'600'})
        attempts.append(now)


def check_origin(request: Request):
    if request.method in ('GET','HEAD','OPTIONS'): return
    allowed = set(getattr(request.app.state, 'allowed_origins', []))
    allowed.update(value.strip() for value in os.getenv('FRONTEND_ORIGIN','http://localhost:5173').split(','))
    allowed.add(str(request.base_url).rstrip('/'))
    origin = request.headers.get('origin')
    if (origin and origin not in allowed) or (not origin and request.headers.get('sec-fetch-site') == 'cross-site'):
        raise HTTPException(403, 'Origen de la solicitud no autorizado.')


def cookie(response: Response, request: Request, name: str, token: str, seconds: int):
    secure = request.url.scheme == 'https'
    response.set_cookie(name,token,max_age=seconds,httponly=True,secure=secure,samesite='none' if secure else 'lax',path='/')


def optional_user(request: Request, db: Session = Depends(get_db)) -> Usuario | None:
    token = request.cookies.get(SESSION_COOKIE)
    if not token or len(token) > 200: return None
    return db.scalar(select(Usuario).join(SesionUsuario, SesionUsuario.usuario_id == Usuario.id).where(SesionUsuario.token_hash == digest(token), SesionUsuario.expira_en > utcnow(), SesionUsuario.revocada.is_(False), Usuario.activo.is_(True)))


def current_user(request: Request, user: Usuario | None = Depends(optional_user)) -> Usuario:
    check_origin(request)
    if user is None: raise HTTPException(401, 'Inicia sesión para continuar.')
    return user


def require_admin(user: Usuario = Depends(current_user)) -> Usuario:
    if user.rol != 'administrador': raise HTTPException(403, 'Esta operación requiere una cuenta administradora.')
    return user


def require_staff(user: Usuario = Depends(current_user)) -> Usuario:
    if user.rol not in ('administrador', 'vendedor'): raise HTTPException(403, 'Esta operación requiere una cuenta administrativa o de vendedor.')
    return user


def require_customer(user: Usuario = Depends(current_user)) -> Usuario:
    if user.rol != 'cliente': raise HTTPException(403, 'Esta operación requiere una cuenta de cliente.')
    return user


class UserOutput(BaseModel):
    id: int
    nombre: str
    correo: str
    rol: str
    telefono: str | None
    direccion: str | None
    model_config = ConfigDict(from_attributes=True)


class EmailInput(BaseModel):
    correo: str = Field(min_length=3,max_length=254)
    model_config = ConfigDict(extra='forbid')
    @field_validator('correo')
    @classmethod
    def normalize_email(cls,value):
        value = value.strip().casefold()
        if not re.fullmatch(r'[^\s@]+@[^\s@]+\.[^\s@]+',value): raise ValueError('Correo electrónico no válido.')
        return value


class LoginInput(EmailInput):
    password: str = Field(min_length=1,max_length=128)
    perfil: Literal['administrador', 'vendedor'] | None = None


class RegisterInput(EmailInput):
    nombre: str = Field(min_length=2,max_length=120)
    password: str = Field(min_length=12,max_length=128)
    @field_validator('nombre', mode='before')
    @classmethod
    def normalize_name(cls,value): return limpiar_nombre(value) if isinstance(value,str) else value


class AccountInput(BaseModel):
    nombre: str = Field(min_length=2,max_length=120)
    telefono: str | None = Field(default=None,max_length=30)
    direccion: str | None = Field(default=None,max_length=500)
    model_config = ConfigDict(extra='forbid')
    @field_validator('nombre',mode='before')
    @classmethod
    def normalize_name(cls,value): return limpiar_nombre(value) if isinstance(value,str) else value


class PasswordInput(BaseModel):
    password_actual: str = Field(min_length=1,max_length=128)
    password_nueva: str = Field(min_length=12,max_length=128)
    model_config = ConfigDict(extra='forbid')


class ResetInput(BaseModel):
    token: str = Field(min_length=32,max_length=200)
    password: str = Field(min_length=12,max_length=128)
    model_config = ConfigDict(extra='forbid')


def create_session(db: Session,user: Usuario,response: Response,request: Request):
    token = secrets.token_urlsafe(48)
    db.add(SesionUsuario(usuario_id=user.id,token_hash=digest(token),expira_en=utcnow()+timedelta(seconds=SESSION_SECONDS)))
    old = request.cookies.get(SESSION_COOKIE)
    if old:
        db.execute(update(SesionUsuario).where(SesionUsuario.token_hash==digest(old)).values(revocada=True))
    from .customer import merge_guest_cart
    merge_guest_cart(db,user,request)
    db.commit()
    cookie(response,request,SESSION_COOKIE,token,SESSION_SECONDS)
    response.delete_cookie(GUEST_COOKIE,path='/')


@router.get('/me',response_model=UserOutput)
def me(user: Usuario = Depends(current_user)):
    return user


@router.post('/registro',response_model=UserOutput,status_code=201)
def register(data: RegisterInput,request: Request,response: Response,db: Session=Depends(get_db)):
    check_origin(request);throttle(request)
    user=Usuario(nombre=data.nombre,correo=data.correo,password_hash=hash_password(data.password),rol='cliente')
    db.add(user)
    try:
        db.flush()
        create_session(db,user,response,request)
    except IntegrityError:
        db.rollback()
        raise HTTPException(409,'No se pudo registrar esa cuenta. Revisa el correo o accede a tu cuenta existente.')
    db.refresh(user)
    return user


@router.post('/login',response_model=UserOutput)
def login(data: LoginInput,request: Request,response: Response,db: Session=Depends(get_db)):
    check_origin(request);throttle(request)
    user=db.scalar(select(Usuario).where(Usuario.correo==data.correo).with_for_update().execution_options(populate_existing=True))
    valid=verify_password(data.password,user.password_hash if user else _DUMMY_PASSWORD)
    if getattr(request.app.state, 'local_review', False):
        logging.getLogger('uvicorn.error').info(
            'Acceso local: cuenta_encontrada=%s activa=%s clave_valida=%s perfil_correcto=%s',
            user is not None, bool(user and user.activo), valid,
            bool(user and (data.perfil is None or user.rol == data.perfil)),
        )
    if not user or not valid or not user.activo: raise HTTPException(401,'Correo o contraseña incorrectos.')
    if data.perfil is not None and user.rol != data.perfil:
        raise HTTPException(403, 'La cuenta no corresponde al perfil seleccionado.')
    create_session(db,user,response,request)
    return user


@router.post('/logout')
def logout(request: Request,response: Response,db: Session=Depends(get_db)):
    check_origin(request)
    token=request.cookies.get(SESSION_COOKIE)
    if token:
        db.execute(update(SesionUsuario).where(SesionUsuario.token_hash==digest(token)).values(revocada=True));db.commit()
    response.delete_cookie(SESSION_COOKIE,path='/')
    return {'mensaje':'Sesión cerrada.'}


@router.get('/recuperacion')
def recovery_info():
    return {'disponible_correo':False,'mensaje':'La recuperación automática por correo no está configurada. Contacta atención para verificar tu identidad y recibir un enlace de recuperación.'}


@router.post('/restablecer')
def reset_password(data: ResetInput,request: Request,db: Session=Depends(get_db)):
    check_origin(request);throttle(request)
    candidate=db.scalar(select(RecuperacionClave).where(RecuperacionClave.token_hash==digest(data.token)))
    if not candidate: raise HTTPException(400,'El enlace de recuperación no es válido o ha vencido.')
    user=db.scalar(select(Usuario).where(Usuario.id==candidate.usuario_id).with_for_update().execution_options(populate_existing=True))
    token=db.scalar(select(RecuperacionClave).where(RecuperacionClave.id==candidate.id).with_for_update().execution_options(populate_existing=True))
    if not token or token.usado or token.expira_en <= utcnow(): raise HTTPException(400,'El enlace de recuperación no es válido o ha vencido.')
    if not user or not user.activo: raise HTTPException(400,'El enlace de recuperación no es válido o ha vencido.')
    user.password_hash=hash_password(data.password);token.usado=True
    db.execute(update(RecuperacionClave).where(RecuperacionClave.usuario_id==user.id).values(usado=True))
    db.execute(update(SesionUsuario).where(SesionUsuario.usuario_id==user.id).values(revocada=True));db.commit()
    return {'mensaje':'Contraseña actualizada. Inicia sesión con tu nueva contraseña.'}


@account_router.get('',response_model=UserOutput)
def account(user: Usuario=Depends(current_user)): return user


@account_router.put('',response_model=UserOutput)
def update_account(data: AccountInput,user: Usuario=Depends(current_user),db: Session=Depends(get_db)):
    for key,value in data.model_dump().items(): setattr(user,key,value)
    db.commit();db.refresh(user)
    return user


@account_router.put('/password')
def change_password(data: PasswordInput,request: Request,response: Response,user: Usuario=Depends(current_user),db: Session=Depends(get_db)):
    user=db.scalar(select(Usuario).where(Usuario.id==user.id).with_for_update().execution_options(populate_existing=True))
    if not user or not user.activo: raise HTTPException(401,'Inicia sesión para continuar.')
    if not verify_password(data.password_actual,user.password_hash): raise HTTPException(400,'La contraseña actual no es correcta.')
    user.password_hash=hash_password(data.password_nueva)
    db.execute(update(SesionUsuario).where(SesionUsuario.usuario_id==user.id).values(revocada=True))
    db.execute(update(RecuperacionClave).where(RecuperacionClave.usuario_id==user.id).values(usado=True))
    db.commit();create_session(db,user,response,request)
    return {'mensaje':'Contraseña actualizada; las demás sesiones se han cerrado.'}
