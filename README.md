# Glow Beauty Colombia
Sistema web académico de gestión de inventario.

## Tecnologías
- Frontend: React + TypeScript + Vite
- Backend: Python + FastAPI
- Base de datos: PostgreSQL
- API REST: HTTP/JSON

## Requisitos
Python 3.10+, Node.js 20+ y Docker Desktop.

## Iniciar la base de datos
Desde la carpeta raíz:
```bash
docker compose up -d
```

## Iniciar backend (Windows PowerShell)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
uvicorn app.main:app --reload
```
API: http://localhost:8000 — Documentación: http://localhost:8000/docs

## Iniciar frontend (otra terminal)
```powershell
cd frontend
npm install
npm run dev
```
Abrir http://localhost:5173

## Endpoints
- GET, POST /api/productos
- GET, PUT, DELETE /api/productos/{id}
- GET, POST /api/movimientos
- GET /api/inventario

Los movimientos aceptan `ENTRADA` o `SALIDA`. Las cantidades deben ser positivas y no se permiten salidas superiores al stock.

## Estructura
- `backend/`: API y conexión PostgreSQL.
- `frontend/`: interfaz React.
- `docker-compose.yml`: base de datos local.

Antes de publicar, cambia las credenciales, configura variables de entorno seguras y no subas `.env` a GitHub. Esta primera versión implementa el módulo base de inventario; no representa todavía todos los módulos comerciales descritos en la propuesta.
