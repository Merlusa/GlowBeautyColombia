# Glow Beauty Colombia

Aplicación web responsive de belleza con React, TypeScript y Vite; API FastAPI/SQLAlchemy/Pydantic y PostgreSQL. Conserva el panel administrativo e incluye productos, categorías, marcas, inventario, cuentas por rol, catálogo público, carrito, pedidos e imágenes. Pagos y envíos completos quedan para etapas posteriores.

El esquema vigente es **Alembic 0005**. Esta versión local ampliada no debe confundirse con la versión inicial que se encontraba publicada en la auditoría del 13 de diciembre de 2026. Preparar la entrega no autoriza commits, push, migraciones remotas ni despliegues.

## Funcionalidades y alcance

| Módulo | Funcionalidad implementada |
|---|---|
| Panel | Indicadores reales de productos, existencias, alertas y pedidos; navegación responsive. |
| Productos | Registro, detalle, edición sin ajustar stock, búsqueda, filtros, paginación, desactivación y eliminación segura. |
| Categorías y marcas | Registro, edición, búsqueda, activación/desactivación y conteos de productos asociados. |
| Inventario | Entradas, salidas, historial, stock mínimo individual y control transaccional para evitar salidas superiores al stock. |
| Acceso | Roles cliente, administrador y vendedor con validación en servidor, sesiones HttpOnly y cambio de contraseña. |
| Catálogo y carrito | Productos activos, filtros, cantidades, persistencia del carrito invitado/cliente y combinación al ingresar. |
| Pedidos | Creación autenticada con precios históricos, consulta privada y confirmación que descuenta inventario una sola vez. |
| Imágenes | Archivo JPG/PNG/WebP, vista previa, biblioteca de fotos y URL; cargas persistidas en PostgreSQL. |

El vendedor consulta y confirma pedidos, sin permisos sobre productos o movimientos manuales. El registro público solo crea clientes. No hay cuentas predeterminadas. El carrito admite invitados, pero finalizar el pedido requiere una cuenta cliente.

Ventas, compras, promociones, reportes, gestión administrativa de clientes y configuración general siguen identificados como módulos pendientes. Confirmar un pedido no representa un pago recibido. No hay pasarela de pagos, guías/seguimiento de envíos o correo automático de recuperación. WhatsApp requiere confirmar el número de atención.

## Arquitectura y tecnologías

```mermaid
flowchart LR
  Cliente[React + TypeScript + Vite] -->|fetch HTTP/JSON y cookies| API[FastAPI + Pydantic]
  API --> Reglas[SQLAlchemy y reglas de negocio]
  Reglas --> DB[(PostgreSQL)]
  Alembic[Migraciones 0001 a 0005] --> DB
```

Frontend React 18 con CSS reutilizable, iconos SVG y rutas hash; backend Python con FastAPI, Pydantic, SQLAlchemy y Psycopg; imágenes validadas mediante Pillow; pruebas con unittest, HTTPX/TestClient y Playwright Core/Edge. PostgreSQL conserva inventario, relaciones, usuarios, sesiones, carritos, pedidos e imágenes subidas. Las fotografías estáticas y el banner se distribuyen desde el frontend.

Las contraseñas se guardan con scrypt y salt. La cookie contiene un token opaco; la base conserva su hash, expiración y revocación. El backend valida sesión, rol y origen en operaciones autorizadas. CORS por sí solo no sustituye autenticación.

## Estructura

```text
backend/
  app/                 API, modelos, esquemas y reglas de negocio
  migrations/          Alembic 0001–0005
  tests/               Pruebas y helpers de aislamiento
  manage_users.py      Administración explícita de cuentas
  review_server.py     Revisión local, nunca servidor de producción
frontend/
  src/                 Componentes, servicios y estilos
  public/images/       Fotos y banner incluidos en la aplicación
  tests/               Recorridos de cliente, administrador y vendedor
docs/                  Migraciones, publicación y evidencias
docker-compose.yml     Definición de PostgreSQL de desarrollo
scripts/               Verificación secuencial y captura local de evidencias
```

## Variables e instalación

| Variable | Entorno | Uso |
|---|---|---|
| `DATABASE_URL` | Backend | Conexión privada existente; nunca incorporarla al frontend o GitHub. |
| `FRONTEND_ORIGIN` | Backend | Orígenes exactos autorizados, separados por comas. |
| `VITE_API_URL` | Compilación frontend | Base pública de la API, sin añadir `/api`. |
| `PORT` | Render | Puerto asignado por la plataforma al proceso. |

El backend exige `DATABASE_URL`: no hay una conexión autenticada predeterminada. Lee `backend/.env` privado mediante python-dotenv, sin interpolar sus valores ni sobrescribir variables ya definidas en el proceso. Si falta la conexión, detiene el arranque con un mensaje claro. El archivo `.env` de la raíz proporciona las tres variables obligatorias de Docker Compose; los ejemplos públicos contienen valores vacíos. Nunca sobrescribir archivos privados existentes con ejemplos. Los valores `VITE_*` son visibles para el cliente y no pueden contener secretos. Antes de producir deben comprobarse HTTPS/proxy, cookies entre dominios y CORS. No cambiar la conexión existente para ejecutar pruebas.

Para instalar en un entorno de desarrollo nuevo, desde la raíz:

```powershell
python -m venv backend/.venv
backend/.venv/Scripts/python.exe -m pip install -r backend/requirements-test.txt
npm ci --prefix frontend
```

Si el entorno virtual ya existe, utilizarlo sin recrearlo. Se requiere PostgreSQL local disponible y una versión de Python compatible con las dependencias.

## Revisión local aislada

Requisitos: Node.js 20+, Python compatible, PostgreSQL local disponible y permiso para crear una base de pruebas. La conexión existente se conserva. La fuente se consulta en modo de solo lectura y las migraciones/escrituras se ejecutan exclusivamente en una copia nueva con prefijo `glow_test_`.

El helper actual requiere una fuente local con el esquema legado (`productos.categoria`). No migrar esa fuente para preparar las pruebas. Una base vacía o ya normalizada no cumple ese contrato; utilizar una base distinta para una instalación nueva gestionada con Alembic.

Instalar dependencias en el entorno virtual existente:

```powershell
cd backend
.\.venv\Scripts\python.exe -m pip install -r requirements-test.txt
.\.venv\Scripts\python.exe -B review_server.py
```

En otra terminal desde la raíz:

```powershell
npm install --prefix frontend
npm run dev:review --prefix frontend
```

Abrir http://localhost:5174/ para el catálogo público. API aislada: http://localhost:8011/docs.

El selector privado `backend/.review-db.json` mantiene la copia de revisión entre reinicios. Si existe, el servidor comprueba su revisión y no la migra automáticamente. Sin selector crea una copia local nueva. No elimina bases ni reinicializa inventario.

### Modo habitual e instalación local nueva

El modo habitual utiliza la base de `DATABASE_URL`, no la copia de revisión. **Necesita el esquema 0005**. Para una base nueva, local, aislada y expresamente elegida, seguir [las instrucciones de migración](docs/migraciones-alembic.md); no usar producción ni la fuente legada de las pruebas. El arranque de la API no crea ni modifica tablas.

Una vez preparada esa base y configuradas las variables, desde `backend`:

```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Desde la raíz: `npm run dev --prefix frontend`. Con los valores locales habituales, abrir `http://localhost:5173/` y `http://localhost:8000/docs`. Confirmar que las variables corresponden a esos puertos. No ejecutar migraciones en Render o una base compartida sin autorización, respaldo y ensayo de recuperación.

### Cuentas de personal de la revisión

Desde `backend`, elegir la opción necesaria:

```powershell
.\.venv\Scripts\python.exe -B manage_users.py --review create-admin
.\.venv\Scripts\python.exe -B manage_users.py --review create-vendedor
.\.venv\Scripts\python.exe -B manage_users.py --review reset-password
```

Los datos se introducen localmente y la contraseña de 12 a 128 caracteres se solicita dos veces mediante entrada oculta. No pasar contraseñas por argumentos o chat. El restablecimiento revoca sesiones anteriores sin cambiar productos o roles. Las cuentas de revisión no se transportan a producción.

## API principal

| Recurso | Operaciones y acceso |
|---|---|
| `/api/productos` y `/{id}` | CRUD de productos; administrador. |
| `/api/movimientos`, `/api/inventario` | Entradas/salidas, historial y existencias; administrador. |
| `/api/categorias`, `/api/marcas` | Organización del catálogo; administrador. |
| `/api/catalogo`, `/api/catalogo/filtros` | Consulta pública. |
| `/api/auth/*`, `/api/cuenta` | Registro cliente, sesión, recuperación y cuenta propia. |
| `/api/carrito`, `/api/carrito/items/{id}` | Carrito invitado/cliente. |
| `/api/pedidos`, `/api/mis-pedidos` | Creación cliente, consulta privada o consulta del personal según endpoint. |
| `/api/pedidos/{id}/confirmar` | Confirmación por administrador o vendedor. |
| `/api/imagenes/productos` | Carga administradora; consulta pública por UUID. |

Consultar `/docs` en la API elegida para esquemas, métodos y respuestas exactos. El acceso restringido devuelve 401 sin sesión y 403 sin permiso. Las capturas de Postman/Thunder Client deben realizarse con la copia aislada y sin exportar cookies o tokens.

## Pruebas

Verificación integral anterior al ajuste de configuración privada: compilación aprobada, **27 pruebas backend aprobadas** y suites de cliente/administrador/vendedor aprobadas a 360, 768, 1024 y 1440 px. Se corrigió una advertencia de React 18 del atributo `fetchPriority` del banner usando carga inmediata compatible; el primer intento fallido y la repetición aprobada se conservan en los resultados. La comprobación de hashes confirmó que las filas de productos, movimientos, categorías y marcas de revisión permanecieron intactas.

La corrección posterior de configuración se verificó sin ejecutar migraciones: compilación aprobada y **13 pruebas aprobadas** (seis de configuración y siete básicas), además del arranque del backend, conexión local, integridad de tres productos/cuatro movimientos y `docker compose config --quiet`. El conjunto disponible ahora contiene 33 pruebas; no se presentan como una suite completa ejecutada en esa corrección. Para ejecutar solo las comprobaciones sin migraciones, desde `backend`: `.\.venv\Scripts\python.exe -B -m unittest tests.test_configuration tests.test_smoke -v`.

Se prepararon **20 capturas** con procedencia identificada. Postman, la prueba manual firmada, el PDF, el video y la verificación de producción siguen pendientes; no se presentan como realizados.

```powershell
npm run build --prefix frontend
cd backend
.\.venv\Scripts\python.exe -B -m unittest discover -s tests -v
```

Estas pruebas crean copias PostgreSQL locales y aplican migraciones/escrituras dentro de ellas. No son pruebas de solo lectura y no se ejecutan contra producción. Requieren la fuente legada descrita arriba y permiso para crear bases. Las pruebas originales de negocio usan mocks u overrides explícitos; las de autenticación comprueban los permisos reales.

Desde la raíz, con el frontend de revisión en 5174, el puerto 8012 libre y Microsoft Edge instalado en Windows:

```powershell
npm install --prefix "$env:TEMP/glow-browser-review" --no-save --package-lock=false --ignore-scripts playwright-core
node frontend/tests/customer.browser.cjs
node frontend/tests/admin.browser.cjs
```

El navegador inicia una API propia en 8012 y verifica su identificador antes de escribir. No utiliza la base de la vista del usuario en 8011, que se conserva entre reinicios mediante un archivo local ignorado por Git. Las bases de pruebas se conservan y no se eliminan automáticamente. El modo de revisión rechaza conexiones fuente remotas.

Ejecutar las suites secuencialmente: ambas reservan 8012 y ninguna debe compartir la API con otra ejecución. Las cuentas QA se crean únicamente en sus copias aisladas. Las capturas se generan inicialmente en la carpeta temporal del sistema.

Hay 27 pruebas backend disponibles. Los resultados de esta preparación, la compilación y los recorridos deben consultarse en [Evidencias](docs/evidencias/README.md); la existencia de pruebas no certifica por sí sola una ejecución aprobada.

### Verificación completa y capturas

Con los requisitos anteriores y el frontend de revisión activo, desde la raíz:

```powershell
node scripts/verificar-entrega.cjs
node scripts/capturar-catalogo.cjs
```

El primer script ejecuta compilación, backend, cliente y administrador de manera secuencial. Registra cada resultado y su código de salida en `docs/evidencias/resultados/verificacion.json`, con logs separados; no ejecutarlo en paralelo con otras suites que ocupen 8012. Conserva las mismas restricciones de pruebas locales y no publica nada.

El segundo comprueba y captura el catálogo local a 360, 768, 1024 y 1440 píxeles. Intercepta la inicialización del carrito para evitar escrituras en la revisión; no demuestra por sí solo la persistencia del carrito o el acceso administrativo. Las capturas de pruebas aisladas deben identificarse como tales y no confundirse con operaciones comerciales reales.

Vista del catálogo local incluido en la entrega:

![Catálogo local de Glow Beauty Colombia a 1440 píxeles](docs/evidencias/capturas/catalogo-local-1440.png)

## URLs

| Entorno | Frontend | API |
|---|---|---|
| Revisión local | http://localhost:5174/ | http://localhost:8011/docs |
| Servicios públicos existentes | https://glow-beauty-colombia.vercel.app/ | https://glowbeauty-api-jaeq.onrender.com/docs |

Repositorio: **https://github.com/Merlusa/GlowBeautyColombia**.

En la auditoría del **13 de diciembre de 2026**, GitHub y los servicios públicos correspondían a la versión inicial y Render rechazaba el origen de Vercel. Las URLs anteriores no certifican que esta versión local esté publicada. No se realizaron publicaciones como parte de documentar esta preparación.

## Documentación

- [Conjunto completo de archivos para publicación](docs/archivos-publicacion.txt).
- [Auditoría de publicación](docs/auditoria-publicacion.json).
- [Estrategia de limpieza del historial sin perder avances](docs/limpieza-historial-y-publicacion.md).

- [Migraciones Alembic 0001–0005](docs/migraciones-alembic.md).
- [Plan de publicación y recuperación](docs/publicacion-segura.md).
- [Capturas y material universitario](docs/evidencias/README.md).
- [Vendedor, encabezado y filtros](docs/acceso-vendedor-y-filtros.md).
- [Fotografías y carga de imágenes](docs/fotos-productos.md).

- [Entrega de productos, categorías y marcas: API, migraciones, pruebas y aplicación futura en Render](docs/productos-categorias-marcas.md).
- [Catálogo, cuentas, roles, carrito y pedidos](docs/catalogo-cuentas-pedidos.md).
- [Sistema visual](docs/sistema-visual.md).
- [Documento histórico de la primera etapa](docs/etapa-1-panel-administrador.md).

Los documentos históricos describen etapas anteriores. Para ejecución y despliegue prevalecen este README y las guías actuales. Las diferencias con los prototipos se declaran, no se presentan como módulos terminados.

## Retos, aprendizajes y mejoras futuras

La implementación integra transacciones y bloqueos para evitar salidas duplicadas, normaliza relaciones conservando inventario e historial y separa los datos de revisión de las escrituras de pruebas. El acceso distingue credenciales, roles y bloqueo temporal; el formulario contempla autocompletado y la interfaz respeta movimiento reducido.

Antes de publicar falta verificar esquema privado de Render, respaldo restaurable, orígenes/HTTPS y activación coordinada de código y base. Permanecen como evolución el correo de recuperación, WhatsApp, ventas, compras, envíos y reportes. No son requisitos para demostrar el inventario básico de la asignatura salvo indicación adicional del docente.

Se retiraron las credenciales predeterminadas del código, Compose y los ejemplos públicos, conservando la conexión local en archivos privados excluidos. Posteriormente se completó la [rotación local](docs/rotacion-credencial-local.md): la credencial anterior fue rechazada, la nueva funciona con FastAPI y Compose y los datos permanecen intactos. El historial público conserva el valor anterior; cualquier reutilización fuera de esta instancia requiere revisión independiente. Consultar [configuración privada e historial](docs/correccion-configuracion-privada.md). No se modificó ninguna credencial o variable remota.

Las referencias del informe académico deben presentarse con las normas APA solicitadas. Sus capturas, pruebas, video y reflexión deben distinguir resultados reales y funcionalidades pendientes, y ocultar credenciales, sesiones y datos personales.
