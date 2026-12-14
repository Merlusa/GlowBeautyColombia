"""Comprobaciones sin conexión ni escritura en PostgreSQL.

Ejecutar solo estas pruebas desde backend: python -B -m unittest tests.test_smoke -v
"""
import unittest
from types import SimpleNamespace
from unittest.mock import Mock

from fastapi import HTTPException
from pydantic import ValidationError

from app.main import app, crear_movimiento, eliminar_producto, obtener_producto
from app.schemas import MovimientoCrear, ProductoCrear


class ExistingBehaviorTests(unittest.TestCase):
    def test_api_contract_is_available_without_startup(self):
        paths = app.openapi()["paths"]
        for path in ("/api/productos", "/api/productos/{id}", "/api/movimientos", "/api/inventario"):
            self.assertIn(path, paths)
        self.assertIn("put", paths["/api/productos/{id}"])
        self.assertIn("delete", paths["/api/productos/{id}"])

    def test_invalid_product_values_are_rejected(self):
        for changes in ({"stock": -1}, {"precio": -1}, {"nombre": "A"}):
            with self.subTest(changes=changes), self.assertRaises(ValidationError):
                ProductoCrear(**({"nombre": "Labial", "precio": 25000, "stock": 4} | changes))

    def test_invalid_movements_are_rejected(self):
        for changes in ({"cantidad": 0}, {"cantidad": -1}, {"tipo": "OTRO"}, {"producto_id": 0}):
            with self.subTest(changes=changes), self.assertRaises(ValidationError):
                MovimientoCrear(**({"producto_id": 1, "tipo": "SALIDA", "cantidad": 1} | changes))

    def test_insufficient_stock_does_not_write(self):
        product = SimpleNamespace(stock=2, activo=True)
        db = Mock()
        db.scalar.return_value = product
        with self.assertRaises(HTTPException) as caught:
            crear_movimiento(MovimientoCrear(producto_id=1, tipo="SALIDA", cantidad=3), db)
        self.assertEqual(caught.exception.status_code, 409)
        self.assertEqual(product.stock, 2)
        db.commit.assert_not_called()
        db.add.assert_not_called()

    def test_entries_and_exits_update_stock(self):
        for kind, quantity, expected in (("ENTRADA", 3, 8), ("SALIDA", 5, 0)):
            with self.subTest(kind=kind):
                product = SimpleNamespace(stock=5, activo=True)
                db = Mock()
                db.scalar.return_value = product
                result = crear_movimiento(MovimientoCrear(producto_id=1, tipo=kind, cantidad=quantity), db)
                self.assertEqual(product.stock, expected)
                self.assertEqual(result.tipo, kind)
                db.commit.assert_called_once()

    def test_product_with_movements_cannot_be_deleted(self):
        db = Mock()
        db.get.return_value = SimpleNamespace(id=1)
        db.scalar.return_value = object()
        with self.assertRaises(HTTPException) as caught:
            eliminar_producto(1, db)
        self.assertEqual(caught.exception.status_code, 409)
        db.delete.assert_not_called()
        db.commit.assert_not_called()

    def test_missing_product_returns_404(self):
        db = Mock()
        db.get.return_value = None
        with self.assertRaises(HTTPException) as caught:
            obtener_producto(999, db)
        self.assertEqual(caught.exception.status_code, 404)


if __name__ == "__main__":
    unittest.main()
