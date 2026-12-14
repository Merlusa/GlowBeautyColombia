# Rotación de la credencial PostgreSQL local

## Resultado

Se rotó exclusivamente la credencial de PostgreSQL local empleada por la fuente y las copias del proyecto. La instancia se identificó mediante coincidencia del identificador interno del clúster entre la conexión TCP y el contenedor Docker, con volumen persistente. También se comprobó que el contexto Docker utiliza un canal local y que no quedaban clientes de aplicación conectados al realizar el cambio.

No se publican nombres privados de usuario/base, contraseñas, cadenas de conexión, verificadores de contraseña o identificadores internos del clúster.

- Contraseña nueva generada de forma criptográficamente aleatoria, sin introducirla en argumentos o salidas de comandos.
- Cambio del rol mediante verificador SCRAM, con registro de sentencias desactivado solo dentro de la transacción de mantenimiento. No se cambió la configuración permanente de logging.
- Actualización exclusiva de `POSTGRES_PASSWORD` en `.env` y de `DATABASE_URL` en `backend/.env`; resto de ajustes conservado.
- Copias privadas originales conservadas como `.env.rotation-backup-*` junto a cada archivo, excluidas de Git. Los originales no se sustituyeron por ejemplos o configuraciones vacías.
- Conexiones nuevas aceptadas con la credencial nueva y rechazadas por autenticación con la anterior.
- Compose recibió el valor actualizado; se verificó además una conexión TCP desde su servicio contra el mismo clúster. Se utilizó entrada privada binaria para evitar conversión CRLF de Windows y no exponer la contraseña.
- FastAPI se reinició y respondió HTTP 200 en raíz, documentación, catálogo, filtros y marcador de revisión. El catálogo conserva tres productos.
- Comparación de filas completas antes/después: tres productos y cuatro movimientos intactos tanto en la fuente local como en revisión.
- La contraseña nueva no aparece en archivos candidatos a publicación. Los dos archivos privados y sus dos copias originales están excluidos y no versionados.

El contenedor y el volumen existentes no fueron recreados. La variable de inicialización almacenada en los metadatos del contenedor puede conservar el valor anterior, que ya no autentica: el secreto efectivo está en PostgreSQL y los archivos privados activos. No se recreó el contenedor para cambiar dichos metadatos.

## Evidencias sanitizadas

Consultar `evidencias/resultados/rotacion-local-*.json` y [verificaciones posteriores](evidencias/resultados/rotacion-local-verificaciones.json). Estos informes contienen únicamente estados, conteos y resultados; no contienen secretos.

## Exposición histórica

El historial Git conserva los valores anteriores, pero la credencial local anterior ya fue invalidada para conexiones nuevas que requieren contraseña. No se reescribió el historial y no se verificó ni modificó producción. Si la credencial anterior fue reutilizada fuera de esta instancia local, debe revisarse y rotarse allí mediante autorización independiente.

## Acciones no realizadas

No se ejecutaron migraciones, reinicializaciones, borrados de datos, recreación de bases o contenedores, cambios en Render/Vercel, commits, push o despliegues. No se alteraron las contraseñas de los usuarios de la aplicación: la credencial PostgreSQL es distinta del acceso administrador/vendedor/cliente.
