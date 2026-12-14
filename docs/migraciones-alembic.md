# Migraciones Alembic 0001 a 0005

El código vigente requiere PostgreSQL y la revisión **0005**. El backend no crea o migra tablas al iniciar. Cambiar el código no aplica migraciones; cambiar solamente la revisión registrada tampoco comprueba la estructura real.

Esta guía no autoriza modificar Render. Las migraciones remotas requieren respaldo, ensayo, destino comprobado y autorización independiente. No se incluyen conexiones o credenciales.

## Historial y conservación

| Revisión | Antecesora | Operación | Comprobaciones |
|---|---|---|---|
| 0001 | Ninguna | Adopta las tablas iniciales de productos y movimientos, o crea ambas en una base vacía. | Si existen ambas, valida columnas sin reescribir filas; rechaza un esquema parcial. |
| 0002 | 0001 | Normaliza categorías, crea marcas y añade nombre normalizado, relaciones, descripción, imagen, stock mínimo y estado. | Bloquea tablas durante el cambio y detecta duplicados normalizados; conserva categoría anterior en `categoria_legacy`, precios, stock e historial. No asigna marcas inventadas. |
| 0003 | 0002 | Crea usuarios, sesiones, recuperaciones, carritos/items y pedidos/items con restricciones e índices. | No crea cuentas predeterminadas ni modifica inventario. No importa cuentas locales o QA. |
| 0004 | 0003 | Sustituye la restricción de roles para admitir vendedor. | No cambia roles existentes ni filas de productos/movimientos. Afecta una restricción, no elimina tablas. |
| 0005 | 0004 | Crea `imagenes_producto`: contenido binario, tipo, propietario y fecha. | Evita depender del disco temporal del servidor; no reescribe productos o historial. |

Archivos en `backend/migrations/versions/`: `0001_inventario_existente.py`, `0002_catalogos_productos.py`, `0003_clientes_sesiones_pedidos.py`, `0004_perfil_vendedor.py` y `0005_imagenes_producto.py`.

## Verificación del destino

Antes de aplicar cambios:

1. Identificar privadamente base, servidor y aplicaciones que los utilizan.
2. Consultar esquema, revisión, columnas, índices y restricciones. No inferirlos de la versión de la API.
3. Revisar duplicados tras normalización, categorías vacías e integridad de relaciones.
4. Registrar conteos, precios, existencias y movimientos como inventario de control.
5. Obtener un respaldo completo y probar su restauración en una base aislada.
6. Ensayar la cadena exacta sobre esa restauración y comparar datos antes/después.

Desde `backend`, `history` muestra la cadena y `current` consulta la revisión configurada. `current` necesita conexión y está sujeto al guard de destinos remotos:

```powershell
.\.venv\Scripts\python.exe -m alembic history
.\.venv\Scripts\python.exe -m alembic current
```

No utilizar `stamp head` para saltar operaciones o corregir una discrepancia no investigada. Una tabla existente con el nombre esperado no garantiza una estructura compatible.

## Instalación nueva local y aislada

Solo después de configurar `DATABASE_URL` para una base local expresamente elegida, comprobar que no es la fuente legada, una base compartida o producción y contar con autorización para prepararla:

```powershell
cd backend
.\.venv\Scripts\python.exe -m alembic upgrade head
```

El comando se documenta para instalación local y ensayos, **no para ejecutarlo contra Render durante la preparación de la entrega**. El entorno de Alembic bloquea conexiones remotas salvo un argumento adicional de autorización; no debe utilizarse para eludir la revisión humana.

La fuente utilizada por `tests/support.py` necesita conservar `productos.categoria`. El helper la lee en modo de solo lectura y aplica 0001–0005 en una nueva copia `glow_test_*`. No migrar esa fuente para solucionar pruebas; utilizar una base de instalación diferente. Las bases de pruebas no se eliminan automáticamente.

## Incompatibilidad de 0002

La API antigua consulta `productos.categoria`; la nueva utiliza relaciones normalizadas. La migración renombra la columna anterior. En consecuencia:

- La API nueva no debe atender operaciones sobre el esquema inicial.
- La API antigua no debe seguir atendiendo después del cambio.
- Bloquear formularios de Vercel no detiene accesos directos a API, CLI u otras instancias.
- Las instancias antiguas y escritores deben detenerse en una ventana acordada, o debe desarrollarse y ensayarse una fase previa de compatibilidad.

Orden previsto: mantenimiento → respaldo final → migraciones confirmadas → backend compatible → frontend compatible → comparación de datos y pruebas → reapertura. Ver [publicación segura](publicacion-segura.md).

## Reversión

Los `downgrade` son conservadores: 0001, 0003, 0004 y 0005 mantienen datos/tablas mediante retroceso lógico; 0002 restaura el nombre de la columna legada conservando metadatos nuevos. **No equivalen a restaurar físicamente el esquema inicial ni garantizan compatibilidad con cualquier código anterior.**

La recuperación debe basarse en restauración ensayada y versiones conocidas de código/configuración. Si se aceptaron nuevos pedidos o movimientos después de publicar, detener escrituras y reconciliarlos antes de restaurar. No borrar tablas ni reinicializar PostgreSQL como mecanismo de recuperación.

## Evidencias necesarias

- Revisión inicial/final y código exacto, sin exponer la conexión.
- Resultado del ensayo sobre la copia restaurada.
- Comparación de productos, precios, existencias, movimientos y relaciones.
- Conservación de cuentas, pedidos e imágenes cuando existan.
- Resultado de restauración del respaldo y tiempo de indisponibilidad observado.

Las pruebas del repositorio comprueban migraciones en copias locales. No certifican una inspección o actualización de PostgreSQL en Render.
