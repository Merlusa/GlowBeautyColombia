# Productos, categorías y marcas: entrega local

Este documento describe la etapa de productos. La autenticación, el catálogo público y los pedidos añadidos después se documentan en [catalogo-cuentas-pedidos.md](catalogo-cuentas-pedidos.md), que actualiza las limitaciones de acceso y la revisión Alembic vigente a 0003.

## Diagnóstico inicial

El proyecto tenía React/TypeScript/Vite, FastAPI/SQLAlchemy/Pydantic y PostgreSQL. Solo existían los modelos Producto y Movimiento, la categoría era una columna de texto, no había marcas ni migraciones y `create_all` se ejecutaba al arrancar. El frontend ya tenía rutas con hash, servicios HTTP, diseño premium, formulario independiente y pruebas de navegador. Se conserva esa arquitectura y no se instala un nuevo enrutador.

## Implementación

- Productos: registro, consulta, edición, activación/desactivación, eliminación confirmada sin relaciones, filtros por nombre/categoría/marca/estado y paginación de diez registros.
- Categorías y marcas: listado, registro, edición, búsqueda, activación/desactivación y cantidad real de productos asociados, incluidos los inactivos.
- Formulario: nombre, categoría obligatoria, marca opcional, descripción, precio positivo en COP, stock inicial entero no negativo, mínimo individual y URL HTTP/HTTPS de imagen. Los selectores consultan los catálogos de la API.
- Duplicados: nombres normalizados con Unicode NFKC, espacios internos uniformes, trim y casefold; restricciones únicas en PostgreSQL para proteger solicitudes simultáneas.
- Edición: el stock se muestra como solo lectura. El backend también rechaza cambiarlo desde PUT. No se generan movimientos al crear o editar productos.
- Stock: estado Inactivo tiene prioridad; para activos, cero es Agotado, cantidades positivas hasta el mínimo son Bajo inventario y por encima son Disponible. Las alertas incluyen agotados y productos en/bajo su mínimo, excluyendo inactivos. Cada producto conserva su mínimo; el valor inicial de cinco mantiene el criterio anterior para datos migrados.
- Inventario: entradas/salidas e historial conservados, fila bloqueada durante cada modificación, stock y movimiento en la misma transacción. Se rechazan productos inactivos y stock insuficiente.
- Eliminación: con movimientos se devuelve 409 y se ofrece desactivar. Las claves foráneas y el tratamiento de IntegrityError impiden romper otras relaciones restrictivas. Todavía no existen modelos de ventas o pedidos; su integridad deberá conservarse al implementarlos.
- Responsive: las tablas se convierten en tarjetas a 760 px o menos, sin ocultar campos ni acciones. KPI con superficie completa lila, azul, crema y menta.

## Contratos y endpoints

Se conservan las rutas y listas JSON existentes. `categoria` sigue siendo el nombre legible en las respuestas de productos e inventario, calculado desde la relación. Se añaden `categoria_id`, `marca_id`, `marca`, `descripcion`, `imagen_url`, `stock_minimo`, `activo` y `estado`.

| Ruta | Operación |
| --- | --- |
| GET/POST `/api/productos` | Lista / registro |
| GET/PUT/DELETE `/api/productos/{id}` | Consulta / edición / eliminación segura |
| PATCH `/api/productos/{id}/estado` | Activación o desactivación |
| GET/POST `/api/categorias` | Lista con cantidades / registro |
| PUT `/api/categorias/{id}` | Edición |
| PATCH `/api/categorias/{id}/estado` | Activación o desactivación |
| GET/POST `/api/marcas` | Lista con cantidades / registro |
| PUT `/api/marcas/{id}` | Edición |
| PATCH `/api/marcas/{id}/estado` | Activación o desactivación |
| GET/POST `/api/movimientos` | Historial / entrada o salida |
| GET `/api/inventario` | Existencias y nuevos atributos |

Los clientes antiguos pueden seguir enviando el nombre `categoria`: se resuelve una categoría existente y activa. Las categorías mantienen un máximo de 80 caracteres para conservar el límite del contrato anterior; las marcas admiten 120. Si omiten la categoría, solo se utiliza General si realmente existe y está activa. Ya no se aceptan categorías arbitrarias sin registrar, precios cero, cambios de stock mediante PUT ni productos inactivos en movimientos. Son restricciones de negocio solicitadas, con errores 422/409/404 explícitos. Un PUT antiguo puede enviar el mismo stock; los atributos nuevos omitidos se conservan. Las relaciones históricas inactivas se pueden conservar al editar otros datos, pero no asignarse a nuevos productos.

No hay eliminación física de categorías o marcas en la API: desactivar conserva sus relaciones. La URL de imagen se almacena sin descargar archivos ni realizar solicitudes desde el backend. No hay almacenamiento de archivos subidos.

## Modelos y migraciones

`Categoria` y `Marca` comparten campos estructurales: id, nombre, clave normalizada única, descripción, activo y fecha. Producto tiene FK de categoría obligatoria y marca nullable. Los movimientos conservan su relación a Producto y todos sus datos.

Alembic incorpora:

1. `0001_inventario_existente.py`: adopta las tablas originales tras verificar columnas; en una base vacía crea únicamente el esquema inicial.
2. `0002_catalogos_productos.py`: crea catálogos, deriva categorías del texto existente, agrega FK y campos, conserva precios/stock/fechas/movimientos y no asigna marcas. Conserva la columna original como `categoria_legacy`, archivo de recuperación que la aplicación no utiliza para lecturas o escrituras ordinarias.

La migración se ejecuta en transacción y bloquea las tablas durante el backfill. Si detecta nombres de producto duplicados tras normalizar, aborta sin renombrar ni borrar registros: esos casos necesitan revisión explícita antes de continuar.

El downgrade a `0001` es **lógico y no destructivo**: restaura la columna `categoria` desde la relación y permite escrituras del código antiguo; conserva tablas y atributos nuevos para recuperar metadatos. La reaplicación vuelve a normalizar y mantiene marcas, descripción, imágenes, mínimos y existencias. No se ejecuta DROP, TRUNCATE ni reinicialización. El retorno completo a una base vacía no elimina tablas.

Se elimina la creación de tablas al arrancar la API. Es obligatorio aplicar la migración antes de activar este backend sobre una base antigua. No hay migración automática al iniciar el servidor.

## Revisión local sin modificar la base configurada

La configuración de PostgreSQL, `DATABASE_URL`, credenciales y archivos `.env` permanecen intactos. El servidor opcional de revisión acepta únicamente una conexión fuente local, lee sus tablas en una transacción de solo lectura, crea una base con prefijo `glow_test_`, copia los registros y migra exclusivamente esa copia. Se rechazan fuentes remotas. Los registros QA pertenecen solo a esa copia.

Desde la raíz, en dos terminales:

```powershell
cd backend
.\.venv\Scripts\python.exe -B review_server.py
```

```powershell
npm run dev:review --prefix frontend
```

Rutas:

- `http://localhost:5174/#/productos`
- `http://localhost:5174/#/productos/nuevo`
- `http://localhost:5174/#/productos/categorias`
- `http://localhost:5174/#/productos/marcas`
- `http://localhost:5174/#/inventario`
- API y documentación: `http://localhost:8011/docs`

`vite.review.config.ts` selecciona la API de revisión mediante una configuración explícita; no altera la configuración habitual ni variables de entorno. Los puertos normales 5173/8000 necesitan un esquema migrado para probar esta nueva versión y no se utilizan para escrituras de prueba. La base configurada original conserva su esquema anterior.

La revisión del usuario conserva su base entre reinicios mediante `backend/.review-db.json`, archivo local ignorado por Git que solo contiene el nombre de la copia, sin credenciales. Esa vista mantiene los tres productos originales con la marca Bioaqua solicitada por la usuaria y sus movimientos intactos. No se generan registros QA en esa base.

El navegador inicia su propia API en 8012, con una copia nueva y un identificador de ejecución verificable. Sus solicitudes se redirigen a esa API exclusivamente dentro del contexto de pruebas; la API de revisión del usuario en 8011 no recibe escrituras de las pruebas. Al terminar se cierra el proceso de pruebas. Cada suite de integración también crea una copia distinta. Las copias quedan disponibles y no se eliminan automáticamente. PostgreSQL local requiere permiso para crear bases.

## Pruebas

```powershell
npm run build --prefix frontend
cd backend
.\.venv\Scripts\python.exe -m pip install -r requirements-test.txt
.\.venv\Scripts\python.exe -B -m unittest discover -s tests -v
```

Con los dos servidores de revisión activos, desde la raíz:

```powershell
npm install --prefix "$env:TEMP/glow-browser-review" --no-save --package-lock=false --ignore-scripts playwright-core
node frontend/tests/admin.browser.cjs
```

La prueba de navegador verifica `/__review` antes de escribir y se niega a continuar si el servidor no declara una base aislada `glow_test_`, modo de pruebas y el identificador de la ejecución actual. Las escrituras de esta suite son reales contra su propia base y no afectan la copia que revisa la usuaria. Prueba los catálogos, errores por duplicados, relaciones activas, alta/edición/detalle, filtros, cancelación, stock inicial sin movimientos, entradas/salidas, historial, desactivación con historial, eliminación sin relaciones, paginación, menú móvil, recuperación tras fallo de API y recarga. Revisa seis pantallas a 360/768/1024/1440 px y guarda capturas en la carpeta temporal.

La suite del backend incluye las siete pruebas previas adaptadas al bloqueo de stock y siete pruebas adicionales. Verifica backfill, integridad de cada movimiento, reversión/reaplicación y conservación de metadatos, catálogos y duplicados, CRUD, validaciones, compatibilidad, concurrencia y rechazo de una migración remota antes de ejecutar SQL. Los tests usan transacciones aisladas o registros propios en bases de prueba; nunca escriben en la fuente.

Resultado de la validación local: compilación de producción sin errores ni advertencias, 14 pruebas del backend aprobadas y suite de navegador completada sin excepciones JavaScript ni advertencias de React. La base local original se volvió a consultar en modo de solo lectura y conserva sus 3 productos y 4 movimientos; las escrituras y migraciones se limitaron a las copias aisladas.

## Aplicación futura en Render: requiere autorización y respaldo

No se ejecutó ningún cambio en Render ni se publicó esta versión. Procedimiento pendiente para un operador autorizado:

1. Respaldar la base actual y verificar que el respaldo sea restaurable. Registrar cantidades de productos/movimientos y una comprobación de nombres, categorías, precios y existencias. Revisar posibles duplicados normalizados antes de la ventana de mantenimiento.
2. Preparar esta versión con las dependencias de `backend/requirements.txt` y un entorno de mantenimiento que ya disponga de la conexión correcta. No copiar secretos al repositorio ni sustituir credenciales.
3. Detener escrituras y coordinar código y esquema: el código antiguo usa `categoria`, mientras que el nuevo necesita las FK. No activar uno contra el esquema incompatible del otro.
4. Desde `backend`, revisar `python -m alembic current`. Si el esquema es el inicial sin control de versiones, `0001` lo adopta; no hacer `stamp head` para omitir el backfill.
5. **Solo después de autorización y respaldo**, ejecutar `python -m alembic -x autorizar_remoto=si upgrade head`. Sin esa opción, el entorno de migraciones bloquea destinos remotos.
6. Verificar versión `0002`, conservación de datos/historial y catálogos derivados; activar esta versión de la API y luego el frontend compatible. Realizar una comprobación operativa controlada antes de reabrir escrituras.
7. Ante problemas, mantener la ventana de mantenimiento. La reversión lógica autorizada es `python -m alembic -x autorizar_remoto=si downgrade 0001` y requiere volver al código anterior; preserva los datos nuevos como se explica arriba. No elimina tablas ni reemplaza un respaldo.

## Pendientes y límites

- No existe autenticación ni autorización por roles. Las páginas no se presentan como protegidas. El avatar sigue siendo genérico y el selector de perfiles permanece deshabilitado.
- Ventas, pedidos, catálogo público, carrito y pagos siguen fuera de esta entrega. No hay cifras comerciales inventadas.
- Las listas y filtros usan las colecciones reales de la API con paginación en el cliente; para volúmenes grandes podrá añadirse paginación del servidor sin romper la forma actual de respuesta.
- Las imágenes usan URLs públicas externas y pueden dejar de estar disponibles; la vista de detalle oculta una imagen fallida.
- No se ejecutó ninguna migración en la base original configurada, ni se realizó push o despliegue.

## Archivos de esta entrega

Backend: `app/models.py`, `app/schemas.py`, `app/main.py`, `app/services.py`, `app/catalogs.py`, `requirements.txt`, `requirements-test.txt`, `alembic.ini`, `migrations/env.py`, `migrations/script.py.mako`, `migrations/versions/0001_inventario_existente.py`, `migrations/versions/0002_catalogos_productos.py`, `review_server.py`, `tests/__init__.py`, `tests/support.py`, `tests/test_smoke.py`, `tests/test_catalogs.py`.

Frontend: `src/App.tsx`, `src/api.ts`, `src/Inventory.tsx`, `src/ProductForm.tsx`, `src/ProductDetail.tsx`, `src/CatalogManager.tsx`, `src/ui.tsx`, `src/style.css`, `tests/admin.browser.cjs`, `vite.review.config.ts`, `package.json`.

Documentación: este informe, `sistema-visual.md`, `etapa-1-panel-administrador.md` y README. La conexión de `app/database.py` no se modifica.
