# Revisión de seguridad previa a la entrega

**Rotación completada:** el secreto PostgreSQL local que permanecía operativo fue reemplazado. Se verificó el rechazo del anterior y la continuidad de FastAPI/Compose sin cambios de datos. Consultar [Rotación local](rotacion-credencial-local.md). No se ha comprobado reutilización en producción ni se ha reescrito el historial.

**Actualización:** las credenciales literales detectadas en esta auditoría inicial ya se retiraron del árbol de trabajo. La configuración local se preservó en archivos privados excluidos. La situación vigente, las 13 pruebas sin migraciones y el riesgo que permanece en el historial están en [Configuración privada e historial](correccion-configuracion-privada.md). Las observaciones siguientes sobre valores predeterminados describen el hallazgo previo a esa corrección.

Esta revisión no modifica conexiones, credenciales, variables de entorno o datos. No crea cuentas, ejecuta migraciones, publica commits ni despliega servicios.

## Alcance y resultado

Se inspeccionaron los archivos actuales versionados y los nuevos candidatos a GitHub, excluyendo dependencias, binarios y artefactos generados. El escaneo no encontró claves privadas, tokens reconocibles de GitHub/OpenAI/AWS ni JWT literales. No hay archivos `.env` privados versionados; `.env.example` es el único ejemplo de entorno versionado. Este resultado es una búsqueda por patrones y revisión de código, no una garantía absoluta frente a secretos desconocidos u ocultos.

**No se puede declarar que el repositorio carezca de credenciales literales:** `backend/app/database.py`, `docker-compose.yml` y `backend/.env.example` contienen valores predeterminados de conexión o contraseña para desarrollo, ya presentes en el repositorio inicial. No se reproducen sus valores aquí. No se cambiaron para evitar alterar la conexión que está funcionando. No se ha verificado si esos valores se reutilizaron en otros entornos.

Antes de publicar debe confirmarse privadamente que ningún valor predeterminado corresponde a producción. Si se exige eliminar todas las contraseñas literales, se necesita una transición de configuración explícita y probada que mantenga la conexión local existente sin publicar sus datos; esa transición no está realizada en esta revisión. Si se descubre reutilización de un secreto expuesto, su rotación requiere autorización y coordinación independientes.

## Archivos de pruebas e identidad

- Las contraseñas constantes en `backend/tests/test_customer_auth.py` y `backend/tests/test_images.py` son datos de prueba, no cuentas de producción. Sus escrituras utilizan PostgreSQL aislado.
- Las suites de navegador generan credenciales aleatorias para cada ejecución y las transmiten por entrada estándar al helper; no se guardan contraseñas de usuarios en los argumentos del proceso.
- `backend/tests/create_browser_admin.py` comprueba puerto de pruebas, identificador de ejecución y destino local aislado antes de crear una cuenta QA.
- Las contraseñas del usuario se solicitan mediante `getpass`; se almacenan como hash con salt. Los tokens de sesión y recuperación se almacenan como hash.
- No se solicita ni registra la contraseña del propietario para documentar o capturar evidencias. Las capturas públicas se toman en contextos de pruebas y sin mostrar formularios con credenciales.

## Exclusiones preparadas

`.gitignore` conserva la exclusión de entornos privados, dependencias, compilados y el selector local `backend/.review-db.json`. Se añadieron exclusiones para archivos `*.tsbuildinfo`, reportes/trazas de navegador potencialmente sensibles y rutas de respaldos privados. No se eliminó ningún archivo.

Una exclusión de Git no retira archivos que ya estuvieran versionados ni protege automáticamente su historial. Por eso antes de cada publicación debe revisarse el conjunto exacto de archivos preparados, sus diffs y los archivos que permanezcan versionados.

## Condiciones antes de GitHub y producción

1. Revisar los archivos candidatos, las evidencias y los cambios de configuración; no usar una subida masiva sin inspección.
2. No incluir `.env`, respaldos, cadenas de conexión reales, claves, cookies, tokens, contraseñas o logs con datos privados.
3. Mantener los valores privados exclusivamente en los entornos autorizados, nunca en variables `VITE_*`, que son públicas en el navegador.
4. Verificar que el frontend de producción utiliza la URL pública de la API y no el servidor de revisión.
5. Revisar privadamente las variables, cookies HTTPS, CORS, rol del operador y destino de PostgreSQL antes de desplegar. La revisión local no acredita la configuración privada de Render/Vercel.
6. No desplegar `review_server.py` como servicio de producción ni ejecutar los helpers QA contra producción.
7. Conservar respaldos restaurables y someter cualquier migración/publicación a autorización específica.
