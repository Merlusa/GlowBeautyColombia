# Postman: evidencias manuales del inventario

La colección `GlowBeautyColombia.postman_collection.json` está preparada para importar en Postman v2.1. **Las pruebas manuales de Postman todavía están pendientes**: preparar una colección no acredita haberla ejecutado. No contiene contraseñas, cookies o tokens reales y no está configurada para Render.

## Entorno exclusivo y seguro

Usar una versión actual de Postman de escritorio que admita scripts asíncronos y `pm.execution.skipRequest`. Antes de cada solicitud la colección verifica:

- Destino exclusivamente `http://localhost:8012` o `http://127.0.0.1:8012`.
- UUID obligatorio `test_run_id` coincidente con el servidor iniciado para esta ejecución.
- `GET /__review` con `mode=test`, `isolated=true` y nombre de base local `glow_test_`.
- Identificadores QA procedentes de los recursos creados durante esta ejecución.

Si la comprobación falla, se omite la solicitud. Antes de verificar, la URL de la solicitud principal se sustituye por un destino local bloqueado; solo se restablece tras aprobar todos los controles. No editar ni desactivar este script. No utilizar puertos 8011/8000, URLs de producción ni las credenciales reales del propietario. No activar redirecciones automáticas hacia otros destinos.

El puerto 8012 también lo usan las suites automatizadas de navegador. **No ejecutar esta colección mientras una suite lo esté utilizando** y no detener procesos ajenos para liberar el puerto.

## Preparación futura por el operador

Estas instrucciones no se ejecutaron como parte de la preparación de la colección. Requieren PostgreSQL local y las dependencias de pruebas existentes. El servidor de pruebas consulta la fuente local en modo lectura y crea una copia nueva; nunca reutiliza la revisión persistente del propietario ni una base remota.

En una terminal desde `backend`:

```powershell
$postmanRunId = [guid]::NewGuid().ToString()
Write-Output $postmanRunId
.\.venv\Scripts\python.exe -B review_server.py --port 8012 --test-run $postmanRunId
```

Mantener esa terminal abierta. En otra terminal, comprobar el marcador:

```powershell
Invoke-RestMethod http://localhost:8012/__review |
  Select-Object isolated, mode, run_id, database
```

Debe indicar `isolated=True`, `mode=test` y el mismo UUID. Crear una cuenta administradora **solo en el nombre de base devuelto por ese marcador**, verificando primero su identidad:

```powershell
.\.venv\Scripts\python.exe -B manage_users.py --test-database <base_local_glow_test_del_marcador> create-admin --correo postman-qa@example.invalid
```

La herramienta solicita nombre y contraseña mediante entrada oculta. La contraseña QA se elige localmente; no se pasa como argumento, no se comparte por chat ni se registra en las capturas. No usar `--configured-db`, `--allow-remote` o el correo del administrador real.

## Importación y variables

1. Importar el archivo JSON en Postman.
2. Crear un entorno local privado y utilizar valores locales no compartidos:

| Variable | Valor a configurar |
|---|---|
| `base_url` | `http://localhost:8012` |
| `test_run_id` | UUID de la terminal y del marcador |
| `admin_email` | Correo QA creado en esa copia |
| `admin_password` | Contraseña QA introducida de forma privada |

3. Marcar la contraseña como sensible según la versión de Postman. No publicar ni exportar el entorno con valores reales. El JSON entregado mantiene correo, contraseña, UUID e identificadores vacíos.
4. Mantener habilitado el administrador de cookies de Postman. El login real recibe la cookie HttpOnly; no se inventa un token ni se utiliza una cabecera de autorización ficticia. Mantener el mismo hostname en toda la ejecución.
5. Ejecutar en orden de `00` a `25`; los identificadores se guardan al crear los recursos QA. Para repetir la demostración completa, utilizar una nueva ejecución aislada con otro UUID y una cuenta QA propia. Las copias antiguas se conservan; no se eliminan automáticamente.

## Recorrido y resultados esperados

| Solicitudes | Qué demuestran |
|---|---|
| 00–02 | Aislamiento, login real y sesión administradora |
| 03–05 | Categoría, marca y producto nuevos exclusivos de QA |
| 06–08 | Listado, consulta y edición con stock intacto |
| 09–12 | Entrada de cinco unidades, salida de dos y stock final tres |
| 13–15 | Salida excesiva rechazada con 409 y cantidad negativa con 422; stock preservado |
| 16 | Producto inexistente: 404 |
| 17–19 | Historial de dos movimientos, bloqueo de eliminación con historial y desactivación segura |
| 20–22 | CRUD DELETE real sobre otro producto QA recién creado sin movimientos; consulta posterior 404 |
| 23–25 | Consulta de inventario, cierre de sesión y acceso posterior 401 |

No se eliminan productos originales. La solicitud DELETE exitosa solo usa el identificador del producto eliminable creado por la colección. El producto con movimientos se conserva desactivado, junto a su historial, en la copia de pruebas.

## Evidencia universitaria pendiente

Capturar método, ruta, estado, respuesta y pestaña Tests para los casos de registro, entrada, salida, stock, validaciones y eliminación segura. Registrar fecha, UUID, resultado esperado y resultado obtenido. No mostrar cuerpos de login, cookies, cabeceras `Set-Cookie`, valores privados de entorno o datos del propietario. Una respuesta esperada en esta guía no equivale a un resultado obtenido: completar el acta después de realizar la ejecución manual.

Referencias técnicas: [scripts `pm.execution`](https://learning.postman.com/docs/tests-and-scripts/write-scripts/postman-sandbox-reference/pm-execution/) y [solicitudes asíncronas `pm.sendRequest`](https://learning.postman.com/docs/tests-and-scripts/write-scripts/postman-sandbox-reference/pm-send-request/).
