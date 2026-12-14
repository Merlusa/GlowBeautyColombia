# Catálogo público, Mi cuenta, carrito y pedidos

Actualización posterior: el encabezado, los filtros y el nuevo perfil vendedor se documentan en [Acceso vendedor y filtros](acceso-vendedor-y-filtros.md). Esa actualización sustituye la descripción anterior de acceso sin selector para el personal.

## Entrega e integración en paralelo

El trabajo se dividió entre frontend de cliente, backend/autenticación y pruebas de aceptación, con integración central de los contratos y del panel existente. Se conservan React, TypeScript, Vite, FastAPI, SQLAlchemy y PostgreSQL; no se instala otro enrutador ni se crea otro proyecto.

La URL raíz ahora abre el catálogo. Las rutas públicas son `#/catalogo`, `#/carrito`, `#/mis-pedidos`, `#/mi-cuenta` y `#/ayuda`. El panel anterior se conserva dentro de `#/admin/inicio`, `#/admin/productos`, `#/admin/inventario`, etc. Los enlaces anteriores a los módulos administrativos siguen reconocidos, pero exigen autenticación y se convierten a la ruta canónica correspondiente.

## Mi cuenta y roles reales

El encabezado muestra Mi cuenta; la ventana se titula Accede a tu cuenta y utiliza Ingresar. No hay selector público de rol ni un acceso separado llamado Acceso administrativo. La cuenta validada por el backend determina la navegación: administrador al panel, cliente a su espacio.

Registro público: únicamente cliente. Las contraseñas se almacenan con scrypt y salt; las sesiones son opacas, con token aleatorio en cookie HttpOnly y su hash en PostgreSQL, expiración de ocho horas y revocación. El frontend utiliza el servicio API compartido con `credentials: include`, sin tokens ni secretos en localStorage. Las mutaciones comprueban el Origin. Los endpoints administrativos existentes, tanto de lectura como escritura, exigen el rol administrador y responden 401/403 cuando corresponde.

En HTTP local se usa SameSite=Lax. Con HTTPS reconocido por la aplicación, se usa Secure y SameSite=None para permitir los despliegues separados de frontend/backend. Antes de publicar debe verificarse HTTPS/proxy real y CORS con orígenes exactos autorizados. La aplicación no confía directamente en un X-Forwarded-Proto arbitrario del cliente.

Hay limitación básica de intentos por IP y proceso (12 en diez minutos). Para producción con múltiples réplicas se necesitará un limitador compartido.

El formulario incluye mostrar/ocultar contraseña en el dispositivo y deshabilita el envío durante el tiempo indicado por una respuesta 429. El servicio API interpreta `Retry-After`, con espera conservadora de diez minutos si no está disponible. Estas ayudas no modifican la validación de credenciales o los permisos.

Al enviar se leen los valores actuales del formulario para cubrir gestores de contraseñas que autocompletan sin emitir eventos a React. La prueba de navegador reproduce valores visibles distintos del estado anterior y comprueba un inicio de sesión correcto. Durante la revisión se confirmó también acceso administrativo real con POST login, GET me y consultas del panel respondiendo 200, sin restablecer nuevamente la contraseña.

El servidor opcional de revisión local registra únicamente resultados booleanos de autenticación (cuenta encontrada, activa, contraseña válida y perfil correcto). No registra correo, contraseña, hash o tokens. Este diagnóstico se activa solo desde `review_server.py`; el arranque habitual de producción no lo habilita.

## Cuenta administradora: configuración segura pendiente del propietario

No se crea una cuenta administradora predeterminada ni se inventan credenciales. En una terminal local, desde `backend`:

```powershell
.\.venv\Scripts\python.exe -B manage_users.py --review create-admin
```

La herramienta solicita correo, nombre y contraseña confirmada de 12 a 128 caracteres mediante getpass. No muestra ni almacena la contraseña en texto plano; no cambia las credenciales de PostgreSQL. El selector `--review` solo acepta la copia local `glow_test_` indicada en el archivo ignorado por Git `.review-db.json`.

Si la cuenta existe pero se perdió su contraseña, el operador local puede ejecutar `manage_users.py --review reset-password --correo <correo>`. La nueva contraseña y su confirmación se introducen mediante getpass, nunca como argumentos. La operación revoca sesiones y tokens de recuperación anteriores, sin cambiar el rol, productos o inventario. La limitación temporal de intentos del servidor permanece independiente del cambio de contraseña.

Después, se accede por Mi cuenta usando esas credenciales y se abre automáticamente el panel. El correo y la contraseña no tienen que enviarse por chat. El comando no convierte en administrador una cuenta cliente ya existente.

## Catálogo y experiencia del cliente

Solo se publican productos activos. Se muestran nombres, precios, categorías, marcas, descripción, imagen por URL y existencias reales; no se publican stock mínimo ni información de movimientos. Las fotos ausentes utilizan un marcador neutro y no se inventan productos, valoraciones, descuentos ni fotografías.

La vista reutiliza Inter, el logotipo Playfair, la paleta aprobada y controles premium. Incluye búsqueda por nombre/marca/categoría, filtros de categoría/marca/precio/disponibilidad, ordenación, grilla/lista, selección de cantidad, carrito y navegación móvil con control de foco.

El carrito del invitado se conserva en PostgreSQL mediante una cookie opaca HttpOnly. Al ingresar o registrarse se combina con el carrito de la cuenta sin descontar stock. Se limitan cantidades y productos distintos; si la disponibilidad cambió, se informa y no se descuenta dos veces. Las selecciones que quedaron sin disponibilidad permanecen visibles para retirarlas; no se borran silenciosamente por ese motivo.

Para finalizar el pedido se requiere una cuenta cliente. Se solicitan nombre de quien recibe, teléfono, dirección y observaciones. El backend toma productos, cantidades y precios desde su base, conserva los precios históricos y registra un pedido Pendiente con clave idempotente. Crear el pedido no modifica existencias ni representa pago recibido. El carrito se vacía en la misma transacción; la repetición de una misma clave devuelve el pedido previo, sin duplicarlo. Los datos de entrega quedan en el pedido y no cambian silenciosamente Mi cuenta.

Mis pedidos solo devuelve operaciones de la cuenta autenticada; consultar un identificador ajeno no expone su información. Mi cuenta permite actualizar nombre/teléfono/dirección y cambiar contraseña verificando la actual. El cambio revoca las otras sesiones y renueva la actual.

## Confirmación administrativa

La sección Pedidos del panel permite consultar los pedidos reales, ver sus productos y confirmar un pedido pendiente. El backend bloquea las filas implicadas, comprueba stock y estado activo y registra una sola salida por producto, junto con el estado Confirmado. Repetir la confirmación no vuelve a descontar existencias. El resumen de pedidos pendientes del administrador utiliza esa información real.

Los estados implementados en esta entrega son Pendiente y Confirmado. Pasarela de pagos, costos de envío, preparación, transportadoras y seguimiento de entregas no se simulan y quedan para etapas posteriores.

## WhatsApp y recuperación

El acceso a atención está preparado en el encabezado y en Ayuda. Falta el número real solicitado al propietario; `frontend/src/customerConfig.ts` mantiene `WHATSAPP_NUMBER = null` hasta recibirlo. No se inventa un número ni se abre una conversación con un destinatario arbitrario. Una vez confirmado, se genera un enlace `wa.me` con mensaje editable; no se envían mensajes automáticamente.

Olvidaste tu contraseña ofrece instrucciones honestas y canje de un token. No existe proveedor de correo configurado y no se afirma haber enviado un email. Tras verificar la identidad fuera de la aplicación, el operador puede generar un token de un uso y treinta minutos:

```powershell
.\.venv\Scripts\python.exe -B manage_users.py --review reset-token --correo correo-del-cliente
```

El token se guarda como hash, expira, se invalida al utilizarlo y revoca sesiones/tokens anteriores al cambiar la contraseña. Debe entregarse únicamente después de verificar la identidad. El formulario admite pegar ese código y definir una nueva contraseña.

## API nueva y protección

| Rutas | Función |
| --- | --- |
| GET `/api/catalogo`, `/api/catalogo/filtros` | Catálogo público |
| POST `/api/auth/registro`, `/api/auth/login`, `/api/auth/logout` | Registro, ingreso y salida |
| GET `/api/auth/me` | Sesión actual |
| GET `/api/auth/recuperacion`, POST `/api/auth/restablecer` | Información real y canje de token |
| GET/PUT `/api/cuenta`, PUT `/api/cuenta/password` | Datos propios y contraseña |
| GET/DELETE `/api/carrito`, PUT `/api/carrito/items/{id}` | Carrito invitado o de la cuenta |
| POST `/api/pedidos` | Pedido del cliente autenticado |
| GET `/api/mis-pedidos`, `/api/mis-pedidos/{id}` | Pedidos propios |
| GET `/api/pedidos`, PATCH `/api/pedidos/{id}/confirmar` | Gestión exclusivamente administrativa |

Los contratos de productos e inventario se conservan, pero ahora requieren una sesión administrativa: es la protección por roles solicitada. El catálogo público dispone de sus endpoints propios.

## Migración y conservación

La revisión `0003_clientes_sesiones_pedidos.py` añade usuarios, sesiones, recuperaciones, carritos/items y pedidos/items, con relaciones, restricciones e índices. No crea usuarios o productos demo, no cambia precios o stock y no reescribe movimientos. Su reversión lógica conserva los datos añadidos sin DROP.

Se aplicó 0003 únicamente a la copia local de revisión guardada, tras comprobar que el destino era local y `glow_test_`. Las filas completas de productos, categorías, marcas y movimientos se compararon antes/después y resultaron idénticas: los tres productos Bioaqua, sus existencias y sus cuatro movimientos se conservaron. No se modificó la conexión configurada ni los datos de Render.

El servidor opcional de revisión verifica ahora la revisión Alembic vigente en vez de una versión fija. Las pruebas continúan en copias distintas y APIs con UUID propio en 8012; no escriben en la revisión del usuario en 8011. Los administradores QA solo se crean mediante un helper que comprueba el servidor de pruebas y su UUID. Sus credenciales aleatorias permanecen en memoria de la prueba.

## Verificación y rutas locales

```powershell
npm run build --prefix frontend
cd backend
.\.venv\Scripts\python.exe -B -m unittest discover -s tests -v
```

Con el frontend de revisión activo, ejecutar secuencialmente desde la raíz (ambas suites reservan 8012):

```powershell
node frontend/tests/customer.browser.cjs
node frontend/tests/admin.browser.cjs
```

Las pruebas del backend comprueban roles, cookies HTTPS/HttpOnly, CSRF, hash y revocación, token de recuperación, fusión de carritos, propiedad de pedidos, snapshots, idempotencia concurrente, stock y conservación de cuenta. Las pruebas anteriores de inventario/catálogos se conservan con un override explícito del guard administrativo; las nuevas prueban la autorización real sin ese override.

Las suites de navegador comprueban la experiencia cliente y el acceso administrativo real desde Mi cuenta, además de los módulos anteriores. Incluyen responsive a 360, 768, 1024 y 1440 px y revisión de errores de JavaScript/React. Las capturas de las pruebas pertenecen a sus copias; para revisar los Bioaqua se debe abrir la revisión del usuario.

- Entrada pública: `http://localhost:5174/`
- Mi cuenta: `http://localhost:5174/#/mi-cuenta`
- Carrito: `http://localhost:5174/#/carrito`
- Mis pedidos: `http://localhost:5174/#/mis-pedidos`
- Panel autenticado: `http://localhost:5174/#/admin/inicio`
- API local: `http://localhost:8011/docs`

## Activación futura en producción

No se hizo push, despliegue ni migración en Render. Antes de publicar se requiere autorización, respaldo restaurable, revisión del correo/operador administrador, número de WhatsApp, CORS/HTTPS/cookies y procedimiento de mantenimiento. La versión ahora necesita Alembic 0003 antes de activar el backend. El esquema se actualiza mediante el comando existente de migración, nunca al iniciar la aplicación. Se mantiene la protección que bloquea destinos remotos sin `-x autorizar_remoto=si`.

## Archivos

Backend nuevos: `app/auth.py`, `app/customer.py`, `app/identity_models.py`, `manage_users.py`, `migrations/versions/0003_clientes_sesiones_pedidos.py`, `tests/test_customer_auth.py`, `tests/create_browser_admin.py`. Integración: `app/main.py`, `app/catalogs.py`, `migrations/env.py`, `review_server.py` y adaptación de `tests/test_catalogs.py`.

Frontend nuevos: `AdminApp.tsx` (panel existente extraído), `AdminOrders.tsx`, `CustomerApp.tsx`, `AccountAccess.tsx`, `commerceApi.ts`, `customer.css`, `customerConfig.ts` y `tests/customer.browser.cjs`. Integración: `App.tsx`, `api.ts`, rutas de `Inventory.tsx`, `ProductForm.tsx`, `ProductDetail.tsx`, estilos compartidos y pruebas administrativas.
