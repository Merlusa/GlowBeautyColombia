# Publicación completa: procedimiento pendiente de autorización

El objetivo es publicar todos los avances locales sin sustituir el proyecto o su base existente. Este documento prepara el procedimiento; no autoriza commits, push, migraciones remotas, cambios de variables o despliegues.

## Situación conocida

- Repositorio: https://github.com/Merlusa/GlowBeautyColombia.
- Frontend: https://glow-beauty-colombia.vercel.app/.
- API: https://glowbeauty-api-jaeq.onrender.com.
- Código local: panel, productos, categorías, marcas, inventario, roles, catálogo, carrito, vendedores, pedidos e imágenes.
- Esquema requerido: Alembic 0005.

La auditoría del 13 de diciembre de 2026 identificó el commit remoto `04887fb`, la API publicada 1.0.0 y rechazo CORS del origen público de Vercel. Variables privadas, revisión real de PostgreSQL y ajustes de despliegue requieren nueva comprobación antes de ejecutar el plan. Una URL accesible no demuestra un flujo integrado.

## Condiciones para continuar

| Etapa | Condición |
|---|---|
| Preparación local | Compilación y pruebas reales, conservación de funciones y archivos revisados. |
| Base publicada | Esquema/revisión identificados, respaldo completo y restauración probada. |
| Ensayo | Migración y flujo completo en una copia de producción aislada; ninguna escritura de pruebas en producción. |
| GitHub | Autorización para commit/push y control previo de despliegues automáticos. |
| Producción | Autorización para configuración, migración, cuentas y despliegue en ventana acordada. |

## Preparar GitHub

1. Revisar cambios y archivos nuevos: assets, modelos, migraciones, componentes, pruebas y documentación. Conservar la versión completa.
2. Excluir `.env`, selectores privados, entornos virtuales, dependencias instaladas, compilaciones, respaldos y artefactos con sesiones/tokens.
3. Revisar posibles secretos incrustados sin imprimirlos. Distinguir fixtures aislados de credenciales reales y resolver cualquier secreto real antes de publicar.
4. Seleccionar explícitamente los archivos; no publicar indiscriminadamente todo el directorio.
5. Registrar una versión identificable con documentación y evidencias sanitizadas.
6. Tras autorización, preparar commits descriptivos y publicar en la rama acordada. Comprobar antes si un push activará Render o Vercel.

Las cuentas QA no deben existir en producción. No publicar contraseñas, tokens, conexiones ni correos de prueba como credenciales utilizables.

## Configuraciones a comprobar privadamente

| Componente | Verificación |
|---|---|
| Vercel | Raíz frontend, instalación/compilación, salida `dist` y ámbito Production de `VITE_API_URL`. |
| Render | Raíz backend, instalación de `requirements.txt`, Python compatible y arranque de `app.main:app` en el puerto de la plataforma. |
| PostgreSQL | Conservar conexión existente; comprobar destino, revisión y permisos sin revelar la conexión. |
| CORS | `FRONTEND_ORIGIN` con el origen público exacto, sin ruta/barra final; comprobar preflight y credenciales. |
| Sesiones | HTTPS reconocido detrás del proxy, atributos de cookie correctos y persistencia al recargar en producción. |
| Imágenes | Pillow instalado; carga y consulta persistentes tras reinicio/despliegue. |
| Cuentas | Crear o verificar personal real por canal seguro; no copiar sesiones/cuentas de la revisión. |

`DATABASE_URL` es privada. `VITE_API_URL` es pública y queda incluida en la compilación del cliente. No desplegar `review_server.py`, `--test-run`, el puerto 8012 o la configuración de revisión como servicio de producción. No asumir que cambiar variables actualiza automáticamente los artefactos ya publicados.

## Respaldos

Respaldar PostgreSQL completo: esquema, filas, secuencias, restricciones e índices; incluir imágenes e identidad cuando existan. Probar restauración aislada. Conservar versión previa de código/configuración, identificadores de despliegue y un inventario de control de productos, precios, stock y movimientos.

Guardar configuración y respaldos privadamente fuera de GitHub, con acceso restringido. Conservar además una copia del trabajo local sin seguimiento: todavía no está protegido por el historial remoto.

## Orden de ejecución posterior a la autorización

1. Confirmar destino, esquema, configuración y responsable de recuperación.
2. Ensayar en una copia restaurada; usar datos de prueba exclusivamente allí.
3. Preparar artefactos de backend/frontend del mismo commit y controlar activaciones automáticas; no activar código nuevo sobre esquema antiguo.
4. Abrir mantenimiento para frontend, API directa y todas las instancias escritoras. 0002 no es compatible con las consultas antiguas.
5. Realizar respaldo final e inventario de control con escrituras detenidas.
6. Aplicar una sola vez la cadena correspondiente al esquema comprobado. No usar `stamp head` por suposición, reinicializaciones o migración en cada arranque de trabajador.
7. Comparar filas, precios, stock, historial y relaciones; detenerse ante discrepancias no explicadas.
8. Activar backend compatible con 0005 y configuración aprobada. Comprobar API/base, CORS, HTTPS y cuentas.
9. Activar frontend compilado con el destino de API correcto. Las cuentas locales no se transportan automáticamente.
10. Verificar desde el navegador público: catálogo, login, permisos, productos, movimientos, carrito, pedidos e imagen. Cualquier escritura real requiere datos y autorización acordados; no usar inventario comercial como fixture.
11. Confirmar límites del vendedor, privacidad de pedidos y persistencia de sesiones al recargar.
12. Reabrir, monitorizar y conservar evidencia sanitizada del commit y despliegues finales.

Orden de activación: **mantenimiento → migraciones → backend → frontend → validación → reapertura**. Preparar y compilar precede a esas activaciones.

## Recuperación

Si falla una condición crítica, no aceptar escrituras ni repetir migraciones a ciegas. Registrar revisión aplicada y utilizar la recuperación ensayada. Volver al código anterior no revierte el esquema. Si existen operaciones nuevas, reconciliarlas antes de restaurar un respaldo anterior.

## Límites que deben declararse

WhatsApp sin número, correo automático de recuperación, pagos, ventas físicas, compras, guías/seguimiento de envíos, reportes y gestión general de usuarios desde panel permanecen pendientes. El PDF y video deben distinguirlos de los módulos conectados y verificados.
