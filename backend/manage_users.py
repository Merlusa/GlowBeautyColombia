"""Explicit operator commands. Passwords are read with getpass, never from arguments."""
import argparse
from datetime import timedelta
from getpass import getpass
import json
from pathlib import Path
import re
import secrets
from sqlalchemy import create_engine, select, update
from sqlalchemy.orm import Session
from app.database import engine as configured_engine
from app.auth import hash_password, digest, EmailInput
from app.identity_models import Usuario, RecuperacionClave, SesionUsuario
from app.models import utcnow
from app.schemas import limpiar_nombre


def select_engine(args):
    if args.review:
        name=json.loads(Path(__file__).with_name('.review-db.json').read_text(encoding='utf-8'))['database']
    elif args.test_database:
        name=args.test_database
    else:
        if configured_engine.url.host not in ('localhost','127.0.0.1','::1') and not args.allow_remote:
            raise SystemExit('Destino remoto bloqueado: se requiere autorización explícita.')
        return configured_engine
    if configured_engine.url.host not in ('localhost','127.0.0.1','::1') or not re.fullmatch(r'glow_test_[0-9a-f]{12}',name):
        raise SystemExit('El selector de revisión/pruebas exige una base local aislada.')
    return create_engine(configured_engine.url.set(database=name))


def read_password():
    password = getpass('Nueva contraseña (12–128 caracteres): ')
    if not 12 <= len(password) <= 128:
        raise SystemExit('La contraseña debe tener entre 12 y 128 caracteres.')
    if password != getpass('Confirmar contraseña: '):
        raise SystemExit('Las contraseñas no coinciden. No se guardó ningún cambio.')
    return password


def reset_account_password(db, user, password):
    if not user or not user.activo:
        raise SystemExit('No existe una cuenta activa con ese correo.')
    if not 12 <= len(password) <= 128:
        raise SystemExit('La contraseña debe tener entre 12 y 128 caracteres.')
    user.password_hash = hash_password(password)
    db.execute(update(SesionUsuario).where(SesionUsuario.usuario_id == user.id).values(revocada=True))
    db.execute(update(RecuperacionClave).where(RecuperacionClave.usuario_id == user.id).values(usado=True))
    db.commit()


def main():
    parser=argparse.ArgumentParser(description='Administración explícita de cuentas Glow Beauty; no modifica productos ni credenciales de conexión.')
    target=parser.add_mutually_exclusive_group(required=True)
    target.add_argument('--review',action='store_true',help='Usar la copia local persistente de revisión.')
    target.add_argument('--test-database',help='Nombre de una copia local glow_test_ de pruebas.')
    target.add_argument('--configured-db',action='store_true',help='Usar expresamente la conexión configurada existente.')
    parser.add_argument('--allow-remote',action='store_true',help='Solo después de autorización para escribir cuentas en un destino remoto.')
    parser.add_argument('action',choices=['create-admin','create-vendedor','reset-token','reset-password'])
    parser.add_argument('--correo')
    parser.add_argument('--nombre')
    args=parser.parse_args()
    email=EmailInput(correo=args.correo or input('Correo: ')).correo
    engine=select_engine(args)
    try:
        with Session(engine) as db:
            user=db.scalar(select(Usuario).where(Usuario.correo==email).with_for_update())
            if args.action in ('create-admin', 'create-vendedor'):
                if user: raise SystemExit('Ese correo ya está registrado. No se cambia su rol automáticamente.')
                name=limpiar_nombre(args.nombre or input('Nombre: '))
                if not 2<=len(name)<=120: raise SystemExit('El nombre debe tener entre 2 y 120 caracteres.')
                password=read_password()
                db.add(Usuario(nombre=name,correo=email,password_hash=hash_password(password),rol='administrador' if args.action == 'create-admin' else 'vendedor'))
                db.commit();print('Cuenta de personal creada. La contraseña no se almacena en texto plano.')
            elif args.action == 'reset-password':
                if not user or not user.activo: raise SystemExit('No existe una cuenta activa con ese correo.')
                reset_account_password(db, user, read_password())
                print('Contraseña actualizada. Se cerraron las sesiones anteriores. Ingresa con la nueva contraseña.')
            else:
                if not user or not user.activo: raise SystemExit('No existe una cuenta activa con ese correo.')
                token=secrets.token_urlsafe(48)
                db.execute(update(RecuperacionClave).where(RecuperacionClave.usuario_id==user.id).values(usado=True))
                db.add(RecuperacionClave(usuario_id=user.id,token_hash=digest(token),expira_en=utcnow()+timedelta(minutes=30)))
                db.commit()
                print('Token de recuperación de un solo uso; vence en 30 minutos. Entregar únicamente después de verificar la identidad:')
                print(token)
    finally:
        engine.dispose()


if __name__=='__main__':
    main()
