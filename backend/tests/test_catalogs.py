import unittest
from concurrent.futures import ThreadPoolExecutor
from sqlalchemy import text
from sqlalchemy.orm import Session
from fastapi.testclient import TestClient
from app.main import app
from app.database import get_db
from app.auth import require_admin
from app.models import Categoria, Marca, Producto
from tests.support import isolated_database, migration
from pathlib import Path
from types import SimpleNamespace
from sqlalchemy.engine import make_url
from alembic import command
from alembic.config import Config

class CatalogIntegrationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.engine, cls.originals, cls.history = isolated_database()

    def setUp(self):
        self.connection = self.engine.connect()
        self.transaction = self.connection.begin()
        self.session = Session(bind=self.connection, join_transaction_mode='create_savepoint')
        def dependency(): yield self.session
        app.dependency_overrides[get_db] = dependency
        # These retained tests exercise inventory/catalog behavior; auth is tested separately.
        app.dependency_overrides[require_admin] = lambda: SimpleNamespace(rol='administrador')
        self.client = TestClient(app)

    @classmethod
    def tearDownClass(cls):
        cls.engine.dispose()

    def tearDown(self):
        self.client.close()
        self.session.close()
        self.transaction.rollback()
        self.connection.close()
        app.dependency_overrides.clear()

    def post(self, path, data, status=201):
        r = self.client.post('/api/' + path, json=data)
        self.assertEqual(r.status_code, status, r.text)
        return r.json()

    def refs(self):
        return self.post('categorias', {'nombre':'Categoría prueba'}), self.post('marcas', {'nombre':'Marca prueba'})

    def product(self, category, brand=None, **extra):
        return self.post('productos', dict(nombre='Producto prueba', categoria_id=category['id'], marca_id=brand['id'] if brand else None, precio=25000, stock=4, stock_minimo=5) | extra)

    def test_01_migration_preserves_data_and_reverses_without_drop(self):
        migration(self.engine,'0001',downgrade=True)
        migration(self.engine)
        for old in self.originals:
            p = self.client.get('/api/productos/' + str(old['id'])).json()
            self.assertEqual(p['stock'], old['stock'])
            self.assertEqual(float(p['precio']),float(old['precio']))
            self.assertIsNone(p['marca_id'])
            self.assertEqual(p['stock_minimo'],5)
        self.assertEqual(len(self.client.get('/api/movimientos').json()),len(self.history))
        current_history=[dict(row) for row in self.connection.execute(text('SELECT id,producto_id,tipo,cantidad,observacion,fecha FROM movimientos_inventario ORDER BY id')).mappings()]
        self.assertEqual(current_history,sorted(self.history,key=lambda row:row['id']))
        # Isolated transaction: logical rollback and upgrade retain every row.

    def test_categories_brands_edit_state_duplicates_counts(self):
        for path in ('categorias','marcas'):
            entity=self.post(path,{'nombre':'  Nombre   Único  ','descripcion':'Inicial'})
            self.post(path,{'nombre':'nombre único'},409)
            response=self.client.put(f'/api/{path}/{entity["id"]}',json={'nombre':'Nombre editado','descripcion':'Editada'})
            self.assertEqual(response.status_code,200,response.text)
            self.assertEqual(response.json()['descripcion'],'Editada')
            self.assertEqual(self.client.patch(f'/api/{path}/{entity["id"]}/estado',json={'activo':False}).status_code,200)
            self.assertFalse(next(x for x in self.client.get('/api/'+path).json() if x['id']==entity['id'])['activo'])
        category,brand=self.refs()
        self.product(category,brand)
        self.assertEqual(next(c for c in self.client.get('/api/categorias').json() if c['id']==category['id'])['productos_asociados'],1)
        self.assertEqual(next(c for c in self.client.get('/api/marcas').json() if c['id']==brand['id'])['productos_asociados'],1)

    def test_product_crud_stock_and_history_safety(self):
        category,brand=self.refs()
        p=self.product(category,brand,descripcion='Detalle',imagen_url='https://example.com/producto.jpg')
        self.assertEqual(p['estado'],'Bajo inventario')
        self.assertEqual(p['categoria'],category['nombre'])
        self.assertEqual(p['marca'],brand['nombre'])
        self.assertEqual(self.client.put(f'/api/categorias/{category["id"]}',json={'nombre':'Categoría renovada'}).status_code,200)
        self.assertEqual(self.client.get(f'/api/productos/{p["id"]}').json()['categoria'],'Categoría renovada')
        self.post('productos',dict(nombre=' PRODUCTO   PRUEBA ',categoria_id=category['id'],precio=1),409)
        edit={'nombre':'Producto editado','categoria_id':category['id'],'marca_id':brand['id'],'precio':30000,'stock_minimo':2,'descripcion':'Nueva'}
        response=self.client.put('/api/productos/'+str(p['id']),json=edit)
        self.assertEqual(response.status_code,200,response.text)
        self.assertEqual(response.json()['stock'],4)
        self.assertEqual(response.json()['estado'],'Disponible')
        self.assertEqual(self.client.put('/api/productos/'+str(p['id']),json=edit|{'stock':99}).status_code,409)
        before=len(self.client.get('/api/movimientos').json())
        self.post('movimientos',{'producto_id':p['id'],'tipo':'ENTRADA','cantidad':2})
        self.post('movimientos',{'producto_id':p['id'],'tipo':'SALIDA','cantidad':6})
        self.post('movimientos',{'producto_id':p['id'],'tipo':'SALIDA','cantidad':1},409)
        self.assertEqual(len(self.client.get('/api/movimientos').json()),before+2)
        self.assertEqual(self.client.get('/api/productos/'+str(p['id'])).json()['estado'],'Agotado')
        self.assertEqual(self.client.delete('/api/productos/'+str(p['id'])).status_code,409)
        self.assertEqual(self.client.patch(f'/api/productos/{p["id"]}/estado',json={'activo':False}).json()['estado'],'Inactivo')
        self.post('movimientos',{'producto_id':p['id'],'tipo':'ENTRADA','cantidad':1},409)
        other=self.product(category,nombre='Sin movimientos')
        self.assertEqual(self.client.delete('/api/productos/'+str(other['id'])).status_code,200)

    def test_relations_validation_legacy_contract(self):
        category,brand=self.refs()
        self.post('categorias',{'nombre':'x'*81},422)
        for data in ({'precio':0},{'precio':-1},{'stock':-1},{'stock':1.5},{'stock_minimo':-1},{'stock_minimo':1.5},{'imagen_url':'javascript:alert(1)'}):
            self.post('productos',dict(nombre='Inválido',precio=10,categoria_id=category['id'])|data,422)
        self.post('productos',dict(nombre='Inválido',precio=10,categoria_id=999999),404)
        legacy=self.post('productos',{'nombre':'Cliente antiguo','categoria':category['nombre'],'precio':200,'stock':3})
        self.assertEqual(legacy['categoria'],category['nombre'])
        self.client.patch(f'/api/categorias/{category["id"]}/estado',json={'activo':False})
        self.post('productos',{'nombre':'Categoría inactiva','categoria_id':category['id'],'precio':20},409)
        # Keeping the same historical inactive relation is allowed while editing other fields.
        self.assertEqual(self.client.put(f'/api/productos/{legacy["id"]}',json={'nombre':legacy['nombre'],'categoria':legacy['categoria'],'precio':300,'stock':3}).status_code,200)
        self.client.patch(f'/api/marcas/{brand["id"]}/estado',json={'activo':False})
        active=self.post('categorias',{'nombre':'Otra categoría'})
        self.post('productos',{'nombre':'Marca inactiva','categoria_id':active['id'],'marca_id':brand['id'],'precio':20},409)

    def test_concurrent_exits_cannot_oversell(self):
        def dependency():
            with Session(self.engine) as session: yield session
        app.dependency_overrides[get_db] = dependency
        c=self.post('categorias',{'nombre':'Concurrencia aislada'})
        p=self.post('productos',{'nombre':'Stock concurrente','categoria_id':c['id'],'precio':10,'stock':1})
        def exit_stock(_):
            with TestClient(app) as client:
                return client.post('/api/movimientos',json={'producto_id':p['id'],'tipo':'SALIDA','cantidad':1}).status_code
        with ThreadPoolExecutor(max_workers=2) as executor:
            statuses=list(executor.map(exit_stock,range(2)))
        self.assertEqual(sorted(statuses),[201,409])
        self.assertEqual(self.client.get(f'/api/productos/{p["id"]}').json()['stock'],0)
        self.assertEqual(len([m for m in self.client.get('/api/movimientos').json() if m['producto_id']==p['id']]),1)

    def test_migration_rollback_keeps_new_metadata(self):
        with Session(self.engine) as session:
            category=Categoria(nombre='Reversión QA',nombre_clave='reversión qa')
            brand=Marca(nombre='Reversión QA',nombre_clave='reversión qa')
            session.add_all([category,brand]); session.flush()
            product=Producto(nombre='Metadatos reversibles',nombre_clave='metadatos reversibles',categoria_id=category.id,marca_id=brand.id,descripcion='Conservar detalle',imagen_url='https://example.com/a.jpg',stock=8,precio=100,stock_minimo=7)
            session.add(product);session.commit();product_id=product.id
        migration(self.engine,'0001',downgrade=True)
        with self.engine.connect() as connection:
            row=connection.execute(text('SELECT categoria,descripcion,stock,stock_minimo,marca_id FROM productos WHERE id=:id'),{'id':product_id}).mappings().one()
            self.assertEqual(row['categoria'],'Reversión QA')
            self.assertEqual(row['descripcion'],'Conservar detalle')
            self.assertEqual(row['stock'],8)
            self.assertEqual(row['stock_minimo'],7)
            self.assertIsNotNone(row['marca_id'])
        migration(self.engine)
        self.assertEqual(self.client.get('/api/productos/'+str(product_id)).json()['marca'],'Reversión QA')

    def test_remote_migration_is_blocked_before_sql(self):
        config=Config(str(Path(__file__).resolve().parents[1]/'alembic.ini'))
        config.attributes['connection']=SimpleNamespace(dialect=SimpleNamespace(name='postgresql'),engine=SimpleNamespace(url=make_url('postgresql+psycopg://unused@remote.invalid/db')))
        with self.assertRaisesRegex(RuntimeError,'Destino remoto bloqueado'):
            command.upgrade(config,'head')
