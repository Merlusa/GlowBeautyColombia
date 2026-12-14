"""Auth/customer integration against fresh isolated PostgreSQL, never the user review."""
import secrets
import unittest
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from sqlalchemy import select
from sqlalchemy.orm import Session
from fastapi.testclient import TestClient
from app.main import app
from app.database import get_db
from app.models import Producto, Movimiento, utcnow
from app.identity_models import Usuario, SesionUsuario, RecuperacionClave, Pedido
from app.auth import hash_password, digest, _attempts
from tests.support import isolated_database

PASSWORD='UnaClaveSegura2026!'


class CustomerAuthTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.engine,_,_=isolated_database()

    @classmethod
    def tearDownClass(cls): cls.engine.dispose()

    def setUp(self):
        _attempts.clear()
        self.connection=self.engine.connect();self.transaction=self.connection.begin()
        self.db=Session(bind=self.connection,join_transaction_mode='create_savepoint')
        def dependency(): yield self.db
        app.dependency_overrides[get_db]=dependency
        self.client=TestClient(app)
        self.other=TestClient(app)
        self.product=self.db.scalar(select(Producto).where(Producto.activo.is_(True),Producto.stock>=2).order_by(Producto.id))
        self.admin=Usuario(nombre='Admin de prueba',correo='admin-qa@example.test',password_hash=hash_password(PASSWORD),rol='administrador')
        self.db.add(self.admin);self.db.commit()

    def tearDown(self):
        self.client.close();self.other.close();self.db.close();self.transaction.rollback();self.connection.close()
        app.dependency_overrides.clear();_attempts.clear()

    def register(self,client=None,email='cliente-qa@example.test'):
        client=client or self.client
        r=client.post('/api/auth/registro',json={'nombre':'Cliente QA','correo':email,'password':PASSWORD})
        self.assertEqual(r.status_code,201,r.text)
        return r.json()

    def login_admin(self):
        r=self.other.post('/api/auth/login',json={'correo':self.admin.correo,'password':PASSWORD})
        self.assertEqual(r.status_code,200,r.text)

    def test_operator_password_reset_restores_login_without_changing_inventory(self):
        from manage_users import reset_account_password
        self.login_admin()
        before = [(p.id, p.stock, p.precio) for p in self.db.scalars(select(Producto)).all()]
        movements = [m.id for m in self.db.scalars(select(Movimiento)).all()]
        token = RecuperacionClave(usuario_id=self.admin.id, token_hash=digest('old-reset-token'), expira_en=utcnow()+timedelta(minutes=10))
        self.db.add(token); self.db.commit()
        replacement = 'NuevaClavePrivada2026!'
        reset_account_password(self.db, self.admin, replacement)
        self.assertEqual(self.other.get('/api/auth/me').status_code, 401)
        self.assertEqual(self.client.post('/api/auth/login', json={'correo':self.admin.correo,'password':PASSWORD}).status_code, 401)
        response = self.client.post('/api/auth/login', json={'correo':self.admin.correo,'password':replacement,'perfil':'administrador'})
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()['rol'], 'administrador')
        self.assertTrue(self.db.get(RecuperacionClave, token.id).usado)
        self.assertEqual(before, [(p.id,p.stock,p.precio) for p in self.db.scalars(select(Producto)).all()])
        self.assertEqual(movements, [m.id for m in self.db.scalars(select(Movimiento)).all()])

    def test_staff_profile_validation_and_seller_permissions(self):
        seller = Usuario(nombre='Vendedor QA', correo='vendedor-qa@example.test', password_hash=hash_password(PASSWORD), rol='vendedor')
        self.db.add(seller); self.db.commit()
        for role in ('administrador', 'vendedor'):
            self.assertEqual(self.client.post('/api/auth/registro', json={'nombre':'Fraude', 'correo':'fraude@example.test', 'password':PASSWORD, 'rol':role}).status_code, 422)
        mismatch = self.client.post('/api/auth/login', json={'correo':seller.correo, 'password':PASSWORD, 'perfil':'administrador'})
        self.assertEqual(mismatch.status_code, 403)
        self.assertNotIn('glow_session', self.client.cookies)
        result = self.client.post('/api/auth/login', json={'correo':seller.correo, 'password':PASSWORD, 'perfil':'vendedor'})
        self.assertEqual(result.status_code, 200, result.text)
        self.assertEqual(result.json()['rol'], 'vendedor')
        self.assertEqual(self.client.get('/api/pedidos').status_code, 200)
        for path in ('/api/productos','/api/inventario','/api/movimientos','/api/categorias','/api/marcas'):
            self.assertEqual(self.client.get(path).status_code, 403, path)
        self.register(self.other)
        # Create an order as a customer and confirm using the seller's real session.
        response = self.other.put(f'/api/carrito/items/{self.product.id}', json={'cantidad':1})
        self.assertEqual(response.status_code, 200, response.text)
        order = self.other.post('/api/pedidos', json={'nombre':'Cliente QA','telefono':'3001234567','direccion':'Calle 123','idempotency_key':secrets.token_hex(16)})
        self.assertEqual(order.status_code, 201, order.text)
        stock = self.product.stock
        url = f"/api/pedidos/{order.json()['id']}/confirmar"
        for _ in range(2):
            result = self.client.patch(url)
            self.assertEqual(result.status_code, 200, result.text)
        self.db.refresh(self.product)
        self.assertEqual(self.product.stock, stock - 1)
        self.assertEqual(self.client.post('/api/auth/login', json={'correo':seller.correo, 'password':PASSWORD, 'perfil':'inventado'}).status_code, 422)

    def order(self):
        result=self.client.put(f'/api/carrito/items/{self.product.id}',json={'cantidad':1})
        self.assertEqual(result.status_code,200,result.text)
        data={'nombre':'Cliente QA','telefono':'3001234567','direccion':'Calle 123 número 45','idempotency_key':secrets.token_hex(16)}
        r=self.client.post('/api/pedidos',json=data)
        self.assertEqual(r.status_code,201,r.text)
        return r.json(),data

    def test_registration_session_and_real_role_guards(self):
        self.assertEqual(self.client.get('/api/productos').status_code,401)
        self.assertEqual(self.client.get('/api/catalogo').status_code,200)
        self.assertEqual(self.client.post('/api/auth/registro',json={'nombre':'Fraude','correo':'fraude@example.test','password':PASSWORD,'rol':'administrador'}).status_code,422)
        user=self.register()
        self.assertEqual(user['rol'],'cliente');self.assertNotIn('password_hash',user)
        self.assertEqual(self.client.get('/api/auth/me').json()['id'],user['id'])
        for path in ('/api/productos','/api/movimientos','/api/inventario','/api/categorias','/api/marcas','/api/pedidos'):
            self.assertEqual(self.client.get(path).status_code,403,path)
        self.login_admin();self.assertEqual(self.other.get('/api/productos').status_code,200)
        stored=self.db.scalar(select(Usuario).where(Usuario.id==user['id']))
        self.assertNotEqual(stored.password_hash,PASSWORD);self.assertTrue(stored.password_hash.startswith('scrypt$'))
        token=self.client.cookies.get('glow_session')
        self.assertTrue(self.db.scalar(select(SesionUsuario).where(SesionUsuario.token_hash==digest(token))))
        self.assertEqual(self.client.post('/api/auth/logout').status_code,200)
        self.assertEqual(self.client.get('/api/auth/me').status_code,401)

    def test_guest_cart_merge_and_no_inventory_write(self):
        stock=self.product.stock;history=len(self.db.scalars(select(Movimiento)).all())
        cart=self.client.get('/api/carrito');self.assertEqual(cart.status_code,200)
        self.assertIn('HttpOnly',cart.headers.get('set-cookie',''))
        r=self.client.put(f'/api/carrito/items/{self.product.id}',json={'cantidad':2})
        self.assertEqual(r.status_code,200,r.text);self.assertEqual(r.json()['cantidad_total'],2)
        self.register()
        r=self.client.get('/api/carrito');self.assertEqual(r.json()['cantidad_total'],2)
        self.assertIsNone(self.client.cookies.get('glow_cart'))
        self.db.refresh(self.product);self.assertEqual(self.product.stock,stock)
        self.assertEqual(len(self.db.scalars(select(Movimiento)).all()),history)
        self.assertEqual(self.client.put(f'/api/carrito/items/{self.product.id}',json={'cantidad':stock+1}).status_code,409)
        self.assertEqual(self.client.put(f'/api/carrito/items/{self.product.id}',json={'cantidad':0}).json()['cantidad_total'],0)

    def test_guest_merge_caps_stock_and_preserves_unavailable_selection(self):
        self.client.put(f'/api/carrito/items/{self.product.id}',json={'cantidad':2})
        self.product.stock=1;self.db.commit()
        self.register()
        self.assertEqual(self.client.get('/api/carrito').json()['cantidad_total'],1)
        self.other.put(f'/api/carrito/items/{self.product.id}',json={'cantidad':1})
        self.product.activo=False;self.db.commit()
        self.register(self.other,'seleccion-inactiva@example.test')
        result=self.other.get('/api/carrito').json()
        self.assertEqual(result['cantidad_total'],1)
        self.assertFalse(result['items'][0]['activo'])
        self.assertEqual(self.other.post('/api/pedidos',json={'nombre':'Selección inactiva','telefono':'3001234567','direccion':'Calle 123 número 45','idempotency_key':secrets.token_hex(16)}).status_code,409)

    def test_order_ownership_snapshot_and_idempotent_confirmation(self):
        self.register();stock=self.product.stock
        history=len(self.db.scalars(select(Movimiento)).all())
        order,data=self.order()
        self.assertEqual(order['estado'],'Pendiente')
        self.db.refresh(self.product);self.assertEqual(self.product.stock,stock)
        repeat=self.client.post('/api/pedidos',json=data)
        self.assertEqual(repeat.status_code,201,repeat.text);self.assertEqual(repeat.json()['id'],order['id'])
        self.assertEqual(self.client.get('/api/carrito').json()['cantidad_total'],0)
        self.register(self.other,'otro-cliente@example.test')
        self.assertEqual(self.other.get(f'/api/mis-pedidos/{order["id"]}').status_code,404)
        self.assertEqual(self.other.get('/api/mis-pedidos').json(),[])
        self.assertEqual(self.client.post('/api/pedidos',json=data|{'total':1}).status_code,422)
        original_price=order['items'][0]['precio']
        self.product.precio+=100;self.db.commit()
        self.assertEqual(self.client.get(f'/api/mis-pedidos/{order["id"]}').json()['items'][0]['precio'],original_price)
        self.login_admin()
        self.assertEqual(self.other.patch(f'/api/pedidos/{order["id"]}/confirmar').status_code,200)
        self.assertEqual(self.other.patch(f'/api/pedidos/{order["id"]}/confirmar').status_code,200)
        self.db.refresh(self.product);self.assertEqual(self.product.stock,stock-1)
        self.assertEqual(len(self.db.scalars(select(Movimiento)).all()),history+1)
        self.assertEqual(self.other.delete(f'/api/productos/{self.product.id}').status_code,409)

    def test_password_change_reset_expiration_and_csrf(self):
        user=self.register()
        self.assertEqual(self.client.put('/api/cuenta',json={'nombre':'Nuevo nombre','telefono':'3001234567','direccion':'Calle 1'},headers={'Origin':'https://attacker.invalid'}).status_code,403)
        self.assertEqual(self.client.put('/api/cuenta',json={'nombre':'Nuevo nombre','rol':'administrador'}).status_code,422)
        self.assertEqual(self.client.put('/api/cuenta',json={'nombre':'Nuevo nombre','telefono':'3001234567','direccion':'Calle 1'}).status_code,200)
        token=secrets.token_urlsafe(48)
        self.db.add(RecuperacionClave(usuario_id=user['id'],token_hash=digest(token),expira_en=utcnow()+timedelta(minutes=30)));self.db.commit()
        r=self.client.post('/api/auth/restablecer',json={'token':token,'password':'OtraClaveSegura2026!'})
        self.assertEqual(r.status_code,200,r.text);self.assertEqual(self.client.get('/api/auth/me').status_code,401)
        self.assertEqual(self.client.post('/api/auth/restablecer',json={'token':token,'password':PASSWORD}).status_code,400)
        self.assertEqual(self.client.post('/api/auth/login',json={'correo':user['correo'],'password':'OtraClaveSegura2026!'}).status_code,200)
        self.assertEqual(self.client.put('/api/cuenta/password',json={'password_actual':'OtraClaveSegura2026!','password_nueva':PASSWORD}).status_code,200)
        session=self.db.scalar(select(SesionUsuario).where(SesionUsuario.token_hash==digest(self.client.cookies.get('glow_session'))))
        session.expira_en=utcnow()-timedelta(seconds=1);self.db.commit()
        self.assertEqual(self.client.get('/api/auth/me').status_code,401)

    def test_secure_cookies_and_no_forwarded_header_trust(self):
        with TestClient(app,base_url='https://secure.test') as secure:
            response=secure.post('/api/auth/registro',json={'nombre':'Cliente HTTPS','correo':'https@example.test','password':PASSWORD})
            self.assertEqual(response.status_code,201,response.text)
            header=response.headers.get('set-cookie','').lower()
            self.assertIn('httponly',header);self.assertIn('secure',header);self.assertIn('samesite=none',header)
            self.assertEqual(secure.get('/api/auth/me').status_code,200)
        response=self.other.post('/api/auth/registro',json={'nombre':'Cliente HTTP','correo':'http@example.test','password':PASSWORD},headers={'X-Forwarded-Proto':'https'})
        self.assertEqual(response.status_code,201,response.text)
        header=response.headers.get('set-cookie','').lower()
        self.assertNotIn('; secure',header);self.assertIn('samesite=lax',header)

    def test_legacy_zero_price_blocked_and_delivery_does_not_edit_account(self):
        self.register()
        original=self.product.precio
        self.product.precio=0;self.db.commit()
        self.assertEqual(self.client.put(f'/api/carrito/items/{self.product.id}',json={'cantidad':1}).status_code,409)
        self.product.precio=original;self.db.commit()
        self.client.put('/api/cuenta',json={'nombre':'Titular de la cuenta','telefono':'3001111111','direccion':'Dirección guardada'})
        order,_=self.order()
        self.assertEqual(order['nombre'],'Cliente QA')
        self.assertEqual(self.client.get('/api/cuenta').json()['nombre'],'Titular de la cuenta')
        self.assertEqual(self.client.get('/api/cuenta').json()['direccion'],'Dirección guardada')

    def test_concurrent_order_retry_is_idempotent(self):
        def dependency():
            with Session(self.engine) as db: yield db
        app.dependency_overrides[get_db]=dependency
        self.register(email='idempotencia@example.test')
        self.client.put(f'/api/carrito/items/{self.product.id}',json={'cantidad':1})
        data={'nombre':'Cliente concurrente','telefono':'3001234567','direccion':'Calle 123 número 45','idempotency_key':secrets.token_hex(16)}
        cookies=dict(self.client.cookies)
        def place(_):
            with TestClient(app) as client:
                client.cookies.update(cookies)
                response=client.post('/api/pedidos',json=data)
                return response.status_code,response.json()
        with ThreadPoolExecutor(max_workers=2) as executor:
            results=list(executor.map(place,range(2)))
        self.assertEqual([code for code,_ in results],[201,201])
        self.assertEqual(results[0][1]['id'],results[1][1]['id'])
        self.assertEqual(len(self.client.get('/api/mis-pedidos').json()),1)
