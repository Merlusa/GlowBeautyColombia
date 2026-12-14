# Evidencias para la entrega final

Este directorio conserva capturas y resultados de la versión local completa. No acredita un despliegue nuevo: GitHub, Render y Vercel requieren publicación posterior autorizada.

## Procedencia

- **Catálogo local:** `capturas/catalogo-local-*.png` muestra los tres productos Bioaqua de la revisión persistente, con el banner y las fotos aprobadas. Se intercepta únicamente la inicialización del carrito vacío para no escribir en esa base. No son capturas de producción ni de una sesión administradora.
- **Pruebas aisladas:** las demás capturas provienen de las suites de navegador y sus copias PostgreSQL con identificador propio en el puerto 8012. Nombres QA, correos y contactos visibles son datos de prueba. Nunca se utilizan para reemplazar los productos de la revisión del propietario.
- **Resultados:** `resultados/verificacion.json` indica inicio, fin y salida de cada comando. Los archivos `.log` contienen la salida real. Un primer intento fallido se conserva explícitamente; no debe presentarse como aprobado.

## Comandos reproducibles

Con PostgreSQL local, dependencias instaladas, frontend de revisión activo en 5174 y puerto 8012 libre:

```powershell
node scripts/verificar-entrega.cjs
node scripts/capturar-catalogo.cjs
node scripts/reunir-evidencias.cjs
```

El primer comando ejecuta compilación, backend y las dos suites de navegador secuencialmente. Sus escrituras y migraciones se limitan a bases locales nuevas y aisladas. No apunta a Render. El segundo captura únicamente el catálogo local. El tercero reúne las capturas QA solo si la última ejecución aprobó y los archivos se generaron después de su inicio; crea un manifiesto con procedencia y SHA-256. El entorno de navegador actual requiere Windows, Edge y `playwright-core` en la ubicación temporal documentada en el README principal.

## Resultado registrado

La ejecución de `resultados/verificacion.json` finalizó con cuatro salidas cero: compilación, 27 pruebas backend, cliente y administrador/vendedor. Se corrigió la advertencia React 18 de `fetchPriority` del banner mediante `loading="eager"`, manteniendo imagen y botón. Los logs `*-primer-intento.*` conservan el fallo anterior y no deben confundirse con la ejecución aprobada. Se reunieron 20 capturas; `capturas/manifiesto.json` enumera su procedencia. `resultados/integridad-datos.json` compara las filas completas de las tablas principales antes/después y confirma su conservación, sin publicar sus contenidos.

## Capturas seleccionadas

| Evidencia | Archivo | Alcance |
|---|---|---|
| Catálogo, banner y fotos | [1440 px](capturas/catalogo-local-1440.png) · [360 px](capturas/catalogo-local-360.png) | Revisión local, productos originales |
| Tableta y portátil | [768 px](capturas/catalogo-local-768.png) · [1024 px](capturas/catalogo-local-1024.png) | Revisión local |
| Panel administrativo | [Panel](capturas/panel-admin-1440.png) | Base QA aislada |
| Productos | [Listado](capturas/productos-1440.png) · [Registro](capturas/producto-nuevo-1440.png) | Base QA aislada |
| Categorías y marcas | [Categorías](capturas/categorias-1440.png) · [Marcas](capturas/marcas-1440.png) | Base QA aislada |
| Acceso por perfil | [Acceso](capturas/acceso-administrativo.png) | Formulario vacío, sin credenciales |
| Stock previo | [Antes](capturas/inventario-antes.png) | Producto QA con 4 unidades |
| Validación de stock | [Rechazo](capturas/inventario-stock-insuficiente.png) | Salida de 99 rechazada |
| Entrada | [Después de entrada](capturas/inventario-entrada.png) | Entrada de 2: stock 6 |
| Salida e historial | [Después de salida](capturas/inventario-salida.png) | Salida de 1: stock 5 y dos movimientos nuevos |
| Carrito con productos | [1440 px](capturas/carrito-1440.png) · [360 px](capturas/carrito-360.png) | Carrito QA persistente |
| Pedidos y cuenta | [Pedidos](capturas/pedidos-cliente-1440.png) · [Cuenta](capturas/cuenta-cliente-1440.png) | Únicamente datos QA |
| Vendedor | [1440 px](capturas/vendedor-1440.png) · [360 px](capturas/vendedor-360.png) | Pedidos y permisos restringidos |

Las capturas de movimientos complementan aserciones reales sobre el stock y la cantidad de registros; no son pantallas estáticas ni una simulación de respuestas exitosas. Las suites también comprueban responsive a 360, 768, 1024 y 1440 píxeles, ausencia de errores de React/JavaScript y rechazo de permisos incorrectos.

## Evidencias que siguen requiriendo ejecución manual

1. Importar y ejecutar la [colección Postman](../postman/README.md) exclusivamente en el entorno aislado y guardar respuestas CRUD/movimientos, incluidos 401/403/404/409/422 cuando correspondan.
2. Registrar una prueba manual con fecha, pasos, resultado esperado/obtenido y responsable. Las capturas automatizadas no sustituyen por sí solas ese registro.
3. Capturar las URLs públicas operando juntas después de una publicación autorizada. No usar estas capturas locales como prueba de Render/Vercel actualizados.
4. Elaborar el PDF con portada, índice, arquitectura, pruebas, alcance, reflexión y referencias APA.
5. Grabar el video de tres minutos con la estudiante en cámara y pantalla compartida.

## Guion propuesto para el video de tres minutos

- **0:00–0:25:** presentación, problema del negocio y tecnologías.
- **0:25–0:45:** arquitectura React → API FastAPI → PostgreSQL.
- **0:45–1:45:** listar productos, registrar una entrada, registrar una salida y comprobar stock e historial; mostrar rechazo por stock insuficiente.
- **1:45–2:15:** señalar categorías, marcas, roles, catálogo, carrito, pedidos e imágenes como avances adicionales funcionales.
- **2:15–2:45:** mostrar GitHub y las URLs desplegadas una vez verificadas.
- **2:45–3:00:** aprendizaje, dificultad principal y mejora futura.

No mostrar contraseñas, tokens, cookies, claves de recuperación, cadenas de conexión o paneles privados con valores de variables.
