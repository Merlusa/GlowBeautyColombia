# Etapa 1: panel del administrador y navegación

Documento histórico de la primera etapa. La implementación vigente de productos, categorías, marcas, pruebas aisladas y migraciones se describe en [productos-categorias-marcas.md](productos-categorias-marcas.md); las limitaciones de módulos indicadas aquí corresponden a la etapa inicial.

## Alcance

Implementación sobre el proyecto existente, basada en la figura 3 (página 13) del segundo documento académico. No hay cambios en modelos, conexión PostgreSQL, credenciales, variables de entorno ni migraciones.

- Inicio con productos registrados, unidades en inventario, alertas de existencias y actividad reciente, consultados en la API existente.
- Menú: Inicio, Ventas, Productos, Inventario, Compras, Pedidos, Clientes, Promociones, Reportes y Configuración.
- Productos: listado a todo el ancho, búsqueda local y filtro por categoría. El formulario existente se encuentra en una página independiente de registro.
- Inventario: existencias, registro de entradas/salidas con observación e historial de los últimos ocho movimientos.
- Los formularios conservan los endpoints y datos que enviaba la aplicación original. La edición y eliminación siguen disponibles en el backend; no se añaden pantallas para esas operaciones en esta etapa.
- Ventas, pedidos y sus indicadores/gráfico se muestran como módulos pendientes. Las demás secciones futuras explican su disponibilidad y permiten regresar a las funciones implementadas.
- Búsqueda del encabezado para secciones y productos existentes. Los productos encontrados llevan al listado filtrado. No se presenta como una búsqueda de clientes o ventas todavía inexistentes.
- Los accesos rápidos pendientes llevan al estado informativo del módulo correspondiente.

## Datos y estados

`GET /api/productos` y `GET /api/movimientos` alimentan las vistas. No hay datos de demostración en el código de la aplicación. La API conserva su conexión existente a PostgreSQL.

Los indicadores distinguen carga, respuesta correcta y error. Un fallo de consulta muestra «No disponible», nunca una cantidad cero. El botón Actualizar reintenta ambas consultas. Después de una escritura exitosa se actualizan los datos; si esa actualización falla, se conserva la confirmación de escritura y se informa del error de lectura para evitar repetir una operación ya guardada.

El criterio de alerta continúa siendo `stock <= 5`, incluido el stock cero, como en la aplicación original. No representa un mínimo configurable por producto. Las unidades mostradas son stock registrado; no se calculan reservas, que aún no existen.

## Navegación y responsive

Se utilizan rutas con hash (`#/inicio`, `#/productos`, `#/inventario`), compatibles con atrás/adelante y recarga sin reglas adicionales del servidor. `#/productos/nuevo` abre exclusivamente el registro, sin listado ni historial. Cancelar vuelve al listado; guardar utiliza `POST /api/productos`, actualiza las consultas y regresa al listado con confirmación. `#/inventario/movimiento` lleva al formulario de inventario. Categorías y Marcas conservan el estado pendiente. Una sección desconocida muestra una salida hacia Inicio.

En pantallas de hasta 1024 px, la barra lateral se convierte en menú desplegable con fondo superpuesto, cierre por Escape, control de foco y cierre al navegar. Las tablas permiten desplazamiento horizontal dentro de su contenedor. Se incluye enlace para saltar al contenido, etiquetas de formulario, estados de carga y mensajes accesibles. Se respeta la preferencia de movimiento reducido.

## Seguridad verificada y pendiente

La inspección de `backend/app/main.py` y del esquema OpenAPI confirma:

- No existe autenticación, sesión, tokens ni dependencias de autorización.
- No hay modelos de usuarios, roles o permisos.
- Las operaciones de escritura no requieren identidad autenticada.
- CORS limita orígenes de navegador según la configuración existente; no sustituye la autenticación ni protege por sí solo los endpoints.
- Sí existen validaciones Pydantic, validación de stock para salidas y bloqueo de eliminación de productos con movimientos.

«Administración / Espacio de trabajo» identifica la sección de la aplicación, no un usuario autenticado. El menú contextual explica el estado del acceso y mantiene deshabilitado el selector de perfil hasta contar con autenticación real. La campana consulta las alertas reales de stock; no existe un servicio independiente de notificaciones. No se incorporan controles ficticios de inicio/cierre de sesión o permisos. Antes de considerar el panel protegido deberá implementarse autenticación y autorización en frontend y backend en una etapa específica.

Permanecen pendientes del backend el control de concurrencia al descontar stock y la trazabilidad de los cambios directos de stock mediante edición de productos. No se modifica su comportamiento en esta etapa.

## Comprobaciones

Compilación del frontend:

```powershell
npm run build --prefix frontend
```

Pruebas del backend sin conexión ni escritura en la base de datos:

```powershell
cd backend
.\.venv\Scripts\python.exe -B -m unittest discover -s tests -v
```

Las pruebas del backend comprueban contratos existentes, validaciones, entradas/salidas, rechazo de stock insuficiente, eliminación bloqueada y producto inexistente mediante sesiones simuladas. No ejecutan el ciclo de arranque que llama a `create_all`.

Prueba de navegador opcional en Windows, con Edge instalado y los servidores existentes en `http://localhost:5173` y `http://localhost:8000`:

```powershell
npm install --prefix "$env:TEMP/glow-browser-review" --no-save --package-lock=false --ignore-scripts playwright-core
node frontend/tests/admin.browser.cjs
```

La herramienta se instala fuera del proyecto. La prueba compara los indicadores con lecturas reales de la API; intercepta las solicitudes de escritura para verificar registro de producto, entrada, salida, historial y rechazo de stock insuficiente sin alterar PostgreSQL. También comprueba búsqueda, navegación, retroceso, menú contraíble, alertas reales, perfil, menú móvil, Escape, vistas de 360/768/1024/1440 px, error de API, recuperación y ruta desconocida. Guarda capturas en la carpeta temporal.

Resultado de la revisión local: compilación completada, siete pruebas del backend aprobadas y comprobaciones de navegador aprobadas. PostgreSQL fue consultado en una transacción de solo lectura. El backend ya estaba en ejecución; no se reinició ni se invocó su creación de tablas.

No se ejecutan pruebas de escritura contra los datos reales. Los servicios de desarrollo y las dependencias temporales de inspección no forman parte del despliegue.
