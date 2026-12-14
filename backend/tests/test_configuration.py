"""Configuration-only checks: no migrations, writes, or connection-value output."""
import ast
import os
from pathlib import Path
import re
import subprocess
import sys
import unittest

from dotenv import dotenv_values
from sqlalchemy.engine import make_url

BACKEND = Path(__file__).resolve().parents[1]
ROOT = BACKEND.parent


class PrivateConfigurationTests(unittest.TestCase):
    def test_missing_database_url_fails_without_exposing_values(self):
        result = subprocess.run([sys.executable, '-B', '-c', 'import app.database'], cwd=BACKEND,
                                env={**os.environ, 'DATABASE_URL': ''}, capture_output=True, text=True)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn('DATABASE_URL no configurada', result.stderr)
        self.assertNotRegex(result.stderr, r'://[^\s]+:[^\s]+@')

    def test_process_variable_has_priority_over_private_file(self):
        # A credential-free, in-memory URL; engine creation does not open a DB.
        result = subprocess.run([sys.executable, '-B', '-c',
                                 "from app.database import engine; assert engine.url.drivername=='sqlite'"],
                                cwd=BACKEND, env={**os.environ, 'DATABASE_URL': 'sqlite://'},
                                capture_output=True, text=True)
        self.assertTrue(result.returncode == 0, 'No se respetó la variable del proceso.')

    def test_database_source_contains_no_authenticated_literal(self):
        tree = ast.parse((BACKEND / 'app/database.py').read_text(encoding='utf-8'))
        values = [node.value for node in ast.walk(tree) if isinstance(node, ast.Constant) and isinstance(node.value, str)]
        self.assertFalse(any(re.search(r'://[^/\s]+:[^/\s]+@', value) for value in values))

    def test_compose_requires_all_three_variables(self):
        source = (ROOT / 'docker-compose.yml').read_text(encoding='utf-8')
        for key in ('POSTGRES_DB', 'POSTGRES_USER', 'POSTGRES_PASSWORD'):
            self.assertRegex(source, rf'{key}:\s*"\$\{{{key}:\?[^}}]+\}}"')

    def test_public_examples_have_empty_values(self):
        for file in (ROOT / '.env.example', BACKEND / '.env.example'):
            values = dotenv_values(file, interpolate=False)
            self.assertTrue(all(value == '' for value in values.values()), 'El ejemplo debe contener solo valores vacíos.')

    @unittest.skipUnless((ROOT / '.env').exists() and (BACKEND / '.env').exists(), 'Configuración privada local no presente.')
    def test_private_fastapi_and_compose_settings_match(self):
        backend = dotenv_values(BACKEND / '.env', interpolate=False)
        compose = dotenv_values(ROOT / '.env', interpolate=False)
        try:
            url = make_url(backend.get('DATABASE_URL', ''))
            consistent = (url.database, url.username, url.password) == tuple(compose.get(key) for key in ('POSTGRES_DB', 'POSTGRES_USER', 'POSTGRES_PASSWORD'))
        except Exception:
            self.fail('No se pudo validar la configuración privada; valores omitidos.')
        self.assertTrue(consistent, 'La configuración privada de Compose y FastAPI no coincide.')
        self.assertTrue(all(compose.get(key) for key in ('POSTGRES_DB', 'POSTGRES_USER', 'POSTGRES_PASSWORD')))
