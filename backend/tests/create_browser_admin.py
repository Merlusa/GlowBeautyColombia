"""Seed one random browser-test administrator only in the verified API8012 database."""
import json
import re
import sys
from urllib.request import urlopen
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from app.database import engine as configured_engine
from app.auth import hash_password
from app.identity_models import Usuario

def main():
    data = json.load(sys.stdin)
    role = data.get('rol', 'administrador')
    if role not in ('administrador', 'vendedor'):
        raise SystemExit('Perfil de prueba no permitido.')
    with urlopen('http://localhost:8012/__review', timeout=3) as response:
        info = json.load(response)
    name = info['database']
    if not (info.get('mode') == 'test' and info.get('run_id') == data['run_id'] and re.fullmatch(r'glow_test_[0-9a-f]{12}', name) and configured_engine.url.host in ('localhost','127.0.0.1','::1')):
        raise SystemExit('Se rechaza crear usuarios fuera de la ejecución aislada de pruebas.')
    engine = create_engine(configured_engine.url.set(database=name))
    try:
        with Session(engine) as db:
            db.add(Usuario(nombre=role.title() + ' QA', correo=data['correo'], password_hash=hash_password(data['password']), rol=role))
            db.commit()
        print('Cuenta de prueba creada exclusivamente en su base aislada.')
    finally:
        engine.dispose()

if __name__ == '__main__':
    main()
