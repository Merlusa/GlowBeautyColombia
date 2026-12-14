# Encabezado, filtros y perfil vendedor

El catálogo público sigue siendo la entrada y no exige iniciar sesión. El carrito ocupa el encabezado junto a un icono discreto de cuenta. Su desplegable ofrece «Acceso administrativo» e «Ingresar como cliente». Los filtros reales de categoría, marca, disponibilidad y precio se presentan en una barra sobre las tarjetas, adaptada a pantallas pequeñas.

En el acceso administrativo se selecciona Administrador o Vendedor. El backend compara el perfil seleccionado con el rol almacenado antes de crear la sesión. La selección no concede permisos ni modifica cuentas. El registro público solo crea clientes.

El vendedor tiene un espacio de pedidos: consulta y confirmación con la validación de existencias y el registro de salidas existentes. No tiene acceso a los endpoints administrativos de productos, categorías, marcas o movimientos manuales de inventario. Estos permisos iniciales podrán ajustarse cuando se definan sus funciones adicionales.

## Crear una cuenta real local

Desde `backend`, ejecutar y completar los datos localmente:

```powershell
.\.venv\Scripts\python.exe -B manage_users.py --review create-vendedor
```

No hay cuentas predeterminadas. La contraseña se introduce de forma oculta y no se comparte por chat. Para el administrador se conserva `create-admin`.

## Migración

`backend/migrations/versions/0004_perfil_vendedor.py` amplía la restricción de roles. Se aplicó exclusivamente a la copia local de revisión, verificando su destino y comparando todas las filas antes/después: sin cambios en la información existente. Conservados los tres productos Bioaqua y cuatro movimientos. El downgrade conserva lógicamente los datos; no elimina vendedores o historial.

Render no fue modificado. Antes de aplicar en producción se requiere respaldo y autorización; seguir el mecanismo Alembic existente, primero en una copia de pruebas. No cambiar credenciales o variables de entorno.

## Archivos de esta etapa

- Frontend: `CustomerApp.tsx`, `customer.css`, `AccountAccess.tsx`, `App.tsx`, `commerceApi.ts`, nuevos `SellerApp.tsx` y `seller.css`.
- Backend: `auth.py`, `customer.py`, `identity_models.py`, `manage_users.py`, migración 0004.
- Pruebas: `test_customer_auth.py`, `create_browser_admin.py`, `customer.browser.cjs`, `admin.browser.cjs`.

Validación: compilación de producción y 23 pruebas backend aprobadas. La comprobación visual del catálogo a 360, 768, 1024 y 1440 píxeles confirma filtros sobre las tarjetas y ausencia de desbordamiento horizontal. Las pruebas con escrituras usan bases aisladas distintas a la revisión del usuario.

Ambas suites de navegador finalizaron correctamente. Se probó el acceso vendedor con perfil incorrecto (rechazado sin sesión), perfil correcto, permisos restringidos, confirmación desde la interfaz y ausencia de descuentos duplicados; además, se conservaron las pruebas de registro de productos, categorías, marcas, entradas, salidas e historial.
