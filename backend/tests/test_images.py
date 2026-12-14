"""Real upload/auth/product integration in a distinct PostgreSQL test database."""
from io import BytesIO
import unittest
from uuid import uuid4
from fastapi.testclient import TestClient
from PIL import Image
from sqlalchemy import func, select
from sqlalchemy.orm import Session
from app.main import app
from app.database import get_db
from app.auth import hash_password, _attempts
from app.identity_models import Usuario
from app.image_models import ImagenProducto
from app.models import Producto
from tests.support import isolated_database

PASSWORD = 'ClaveDePrueba2026!'


def png():
    output = BytesIO()
    Image.new('RGB', (32, 24), '#EFE8F5').save(output, 'PNG')
    return output.getvalue()


class ProductImageTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls): cls.engine, _, _ = isolated_database()

    @classmethod
    def tearDownClass(cls): cls.engine.dispose()

    def setUp(self):
        _attempts.clear()
        self.connection = self.engine.connect()
        self.transaction = self.connection.begin()
        self.db = Session(bind=self.connection, join_transaction_mode='create_savepoint')
        def dependency(): yield self.db
        app.dependency_overrides[get_db] = dependency
        self.client = TestClient(app)
        self.public = TestClient(app)
        for role in ('administrador', 'cliente', 'vendedor'):
            self.db.add(Usuario(nombre=role, correo=role+'@example.test', password_hash=hash_password(PASSWORD), rol=role))
        self.db.commit()

    def tearDown(self):
        self.client.close(); self.public.close(); self.db.close()
        self.transaction.rollback(); self.connection.close()
        app.dependency_overrides.clear(); _attempts.clear()

    def login(self, role):
        response = self.client.post('/api/auth/login', json={'correo':role+'@example.test', 'password':PASSWORD})
        self.assertEqual(response.status_code, 200, response.text)

    def upload(self, data=None, mime='image/png', **headers):
        return self.client.post('/api/imagenes/productos', content=png() if data is None else data, headers={'Content-Type':mime, **headers})

    def test_upload_is_persistent_and_public_product_and_cart_use_same_image(self):
        self.login('administrador')
        uploaded = self.upload()
        self.assertEqual(uploaded.status_code, 201, uploaded.text)
        url = uploaded.json()['url']
        response = self.public.get(url)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.headers['content-type'], 'image/webp')
        self.assertEqual(response.headers['x-content-type-options'], 'nosniff')
        with Image.open(BytesIO(response.content)) as image:
            self.assertEqual(image.size, (32, 24))
            self.assertEqual(image.format, 'WEBP')
        existing = self.db.scalar(select(Producto).limit(1))
        created = self.client.post('/api/productos', json={'nombre':'Producto con fotografía', 'categoria_id':existing.categoria_id, 'precio':15000, 'stock':3, 'imagen_url':url})
        self.assertEqual(created.status_code, 201, created.text)
        product = created.json()
        self.assertEqual(product['imagen_url'], url)
        updated = self.client.put('/api/productos/'+str(product['id']), json={'nombre':product['nombre'], 'categoria_id':product['categoria_id'], 'precio':16000, 'imagen_url':url})
        self.assertEqual(updated.status_code, 200, updated.text)
        self.assertEqual(updated.json()['stock'], 3)
        catalog = self.public.get('/api/catalogo').json()
        self.assertEqual(next(p for p in catalog if p['id'] == product['id'])['imagen_url'], url)
        cart = self.public.put('/api/carrito/items/'+str(product['id']), json={'cantidad':1})
        self.assertEqual(cart.status_code, 200, cart.text)
        self.assertEqual(cart.json()['items'][0]['imagen_url'], url)
        self.assertEqual(self.db.scalar(select(func.count()).select_from(ImagenProducto)), 1)
        self.assertEqual(self.public.get('/api/imagenes/productos/'+str(uuid4())).status_code, 404)

    def test_only_admin_can_upload_and_invalid_content_never_persists(self):
        self.assertEqual(self.upload().status_code, 401)
        for role in ('cliente', 'vendedor'):
            self.login(role)
            self.assertEqual(self.upload().status_code, 403)
        self.login('administrador')
        self.assertEqual(self.upload(b'<svg onload="alert(1)"/>', 'image/svg+xml').status_code, 415)
        self.assertEqual(self.upload(b'not a png').status_code, 422)
        self.assertEqual(self.upload(b'').status_code, 422)
        self.assertEqual(self.upload(png(), 'image/jpeg').status_code, 415)
        self.assertEqual(self.upload(b'x' * (5 * 1024 * 1024 + 1)).status_code, 413)
        self.assertEqual(self.upload(Origin='https://evil.example').status_code, 403)
        self.assertEqual(self.db.scalar(select(func.count()).select_from(ImagenProducto)), 0)

    def test_internal_paths_are_exact_and_must_exist(self):
        self.login('administrador')
        product = self.db.scalar(select(Producto).limit(1))
        payload = {'nombre':product.nombre, 'categoria_id':product.categoria_id, 'precio':str(product.precio)}
        for url in ('/etc/passwd', '//evil.example/a.png', '/api/imagenes/productos/../../config', '/api/imagenes/productos/'+str(uuid4())):
            response = self.client.put('/api/productos/'+str(product.id), json=payload | {'imagen_url':url})
            self.assertEqual(response.status_code, 422, response.text)
