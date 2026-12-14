# Configuración privada y exposición histórica

**Actualización posterior:** la rotación de la credencial local aquí identificada como pendiente ya fue completada y verificada. La conexión anterior fue rechazada y los datos permanecieron intactos; consultar [Rotación local](rotacion-credencial-local.md). Las observaciones sobre otros entornos y el historial siguen vigentes.

## Corrección actual

- `backend/app/database.py` exige `DATABASE_URL`, sin URL autenticada alternativa. Carga exclusivamente `backend/.env` mediante python-dotenv, con prioridad de las variables del proceso y sin interpolación de valores privados.
- `docker-compose.yml` exige `POSTGRES_DB`, `POSTGRES_USER` y `POSTGRES_PASSWORD` mediante `${VARIABLE:?mensaje}`. No contiene valores literales de autenticación y conserva el puerto, volumen y nombre del servicio.
- Los ejemplos públicos `.env.example` y `backend/.env.example` contienen nombres y valores vacíos documentados. No son configuraciones ejecutables con credenciales conocidas.
- Se crearon `.env` y `backend/.env` privados solo porque no existían, mediante creación exclusiva. Sus valores se extrajeron de la configuración local existente y se verificó su correspondencia sin imprimirlos. No se sobrescribió ningún archivo privado ni se cambió la contraseña de PostgreSQL.
- Los dos archivos privados quedan excluidos por Git. FastAPI lee el archivo de backend y Compose el de la raíz. Los archivos privados nunca deben copiarse al frontend, GitHub, capturas o informes.

## Uso local

Mantener los archivos privados existentes. En una instalación nueva, preparar privadamente los valores indicados por los ejemplos; no copiar ejemplos sobre archivos ya configurados. FastAPI respeta las variables del proceso, por lo que Render mantiene sus variables actuales sin cambios.

Desde la raíz se puede validar Compose sin imprimir el modelo resuelto ni iniciar contenedores:

```powershell
docker compose --env-file .env config --quiet
```

No ejecutar `docker compose config` sin `--quiet` en una terminal que vaya a compartirse: puede mostrar valores resueltos. No se ejecutó `up`, `down`, recreación de contenedores o volúmenes en esta corrección.

## Validaciones de esta corrección

- Compilación de producción del frontend aprobada.
- 13 pruebas backend aprobadas: seis de configuración y siete básicas. Comprueban ausencia de credenciales literales, fallo sin `DATABASE_URL`, prioridad del proceso, ejemplos vacíos y correspondencia de valores privados sin mostrarlos.
- `pip check` aprobado.
- Docker Compose `config --quiet` aprobado. Tres comprobaciones adicionales con una variable obligatoria vacía fueron rechazadas correctamente.
- Conexión PostgreSQL local comprobada con transacción de solo lectura, incluyendo conservación de tres productos y cuatro movimientos, tanto en la fuente como en revisión.
- Backend de revisión iniciado usando la configuración privada y la revisión 0005 ya existente. No se aplican migraciones.

Las suites completas de integración y navegador preparan bases con migraciones. No se ejecutan en esta tarea porque están prohibidas todas las migraciones. Sus resultados anteriores permanecen como históricos y no se presentan como nuevas ejecuciones. Hay 33 pruebas backend disponibles tras añadir las seis de configuración; en esta tarea se ejecutan únicamente las 13 descritas.

## Historial que sigue expuesto

Se inspeccionaron los cuatro commits alcanzables: `e5aeff4`, `dd1f428`, `7ff32fc` y `04887fb`, del 13 de diciembre de 2026. Las versiones de `backend/app/database.py`, `docker-compose.yml` y `backend/.env.example` contienen los valores anteriores en todos ellos. No se reproducen aquí.

No se encontraron archivos `.env` privados, respaldos o claves privadas entre los nombres de archivos de esas instantáneas. Esto no borra ni revoca las credenciales incrustadas en código.

La credencial local que fue operativa y estuvo publicada debe rotarse de forma coordinada, con autorización, manteniendo compatibles PostgreSQL y sus configuraciones privadas. Si se reutilizó en otro entorno, también debe rotarse allí. No se pudo verificar reutilización en producción. No se reescribe el historial automáticamente ni se hace force-push; cualquier limpieza de historial requiere un plan independiente.

## Criterio de publicación

El contenido actual ya no contiene las credenciales operativas incrustadas señaladas. Su aprobación como contenido nuevo se distingue de la seguridad del historial, que sigue pendiente de revocación/rotación del secreto expuesto. No declarar todo el repositorio histórico libre de secretos. No se ha realizado commit, push, despliegue, migración o modificación de variables remotas.
