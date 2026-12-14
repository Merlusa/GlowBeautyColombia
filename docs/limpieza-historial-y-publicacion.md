# Historial y publicación completa: plan pendiente de autorización

## Estado comprobado

El remoto público sigue en `04887fb`. Se revisaron los cuatro commits alcanzables: `e5aeff4`, `dd1f428`, `7ff32fc` y `04887fb`. Sus versiones de `backend/app/database.py`, `docker-compose.yml` y `backend/.env.example` contienen los valores anteriores. No se reproducen aquí.

La credencial local fue rotada y su valor anterior ya no autentica en esa instancia. El escaneo del árbol actual no encontró los valores operativos anterior/nuevo en archivos candidatos, ni patrones reconocibles de claves privadas o tokens. Se revisaron también configuraciones locales, incluidas las ignoradas: el valor antiguo solo apareció en las dos copias privadas originales de la rotación. No apareció en configuraciones locales identificadas como producción. Esto no verifica variables privadas, servicios, forks o copias remotas.

GitHub recomienda revocar primero las credenciales y explica que, una vez revocadas, no siempre es necesario reescribir el historial. El propietario solicita preparar también su limpieza; se propone abajo como una acción independiente, todavía no ejecutada.

## Conservar toda la versión actual

El conjunto aprobado comprende backend, panel, productos, categorías, marcas, movimientos, catálogo, carrito, cuentas, roles, vendedor, pedidos, imágenes, pruebas, documentación y evidencias. La lista exacta está en [archivos para publicación](archivos-publicacion.txt). No contiene archivos privados, respaldos, dependencias instaladas o compilados.

Preparar staging no crea un commit ni publica cambios. Los siete archivos originales sin cambios también forman parte del proyecto completo aunque no aparezcan en el resumen de diferencias del índice.

## Estrategia de limpieza sin perder el proyecto

1. **Confirmar alcance y autorización.** Identificar ramas, etiquetas, PR, colaboradores, protecciones y disparadores de Render/Vercel. Acordar una pausa de escrituras al repositorio. No asumir que un push forzado es inocuo.
2. **Preservar un respaldo privado.** Preparar una copia verificable del proyecto completo y un respaldo privado de referencias/historial. El respaldo del historial contiene los valores antiguos: debe quedar fuera del conjunto publicable y con acceso restringido. No se ha creado dicho respaldo como parte de este plan.
3. **Cerrar la versión completa aprobada.** Solo con autorización, crear el commit que conserve todo el staging revisado. No subir primero ese commit al remoto antiguo si se acuerda limpiar antes de la publicación.
4. **Trabajar en una copia separada.** Clonar el repositorio local ya confirmado, sin compartir objetos mediante enlaces duros, en un directorio nuevo de mantenimiento. Mantener intacto el espacio de trabajo y su configuración privada. Incluir todas las referencias que correspondan al alcance aprobado.
5. **Preparar sustituciones privadas.** Obtener los valores históricos sin imprimirlos y generar reglas literales de sustitución en un archivo privado fuera del repositorio publicable. Cubrir URL completa, secreto y variantes codificadas si existen. Nunca poner los valores en argumentos, documentación o logs. No eliminar archivos completos de la historia para solucionar un valor incrustado.
6. **Ensayar la reescritura.** En la copia de mantenimiento, utilizar una versión revisada de `git-filter-repo` que admita `--sensitive-data-removal` y sustitución de texto. No ejecutar la herramienta en el espacio de trabajo actual. No se ha instalado ni ejecutado como parte de esta preparación.
7. **Verificar conservación.** Escanear todos los objetos alcanzables de la copia limpia. Comparar el árbol final y los hashes de archivos con el commit completo aprobado: el contenido de la punta debería permanecer idéntico, pues los secretos ya fueron retirados. Comprobar que los módulos, assets, pruebas, README y evidencias siguen presentes. Repetir las verificaciones permitidas en el entorno aislado.
8. **Registrar el cambio de referencias.** La limpieza cambia identificadores de commits. Preparar una correspondencia de referencias antes/después y revisar las ramas/etiquetas afectadas, sin tocar PostgreSQL ni despliegues.
9. **Publicar solo con autorización adicional.** Volver a comprobar el remoto para detectar trabajo ajeno. Actualizar únicamente las referencias acordadas, con una protección equivalente a un lease sobre los valores remotos esperados. Abortar si cambiaron. No utilizar un mirror/force-push indiscriminado que pueda eliminar referencias o descartar avances de terceros.
10. **Coordinar las demás copias.** Los colaboradores deben trabajar desde clones limpios o reubicar sus cambios con un procedimiento revisado; mezclar la historia antigua puede reintroducir los valores. No borrar sus archivos o trabajo automáticamente.
11. **Declarar los límites de GitHub.** Reescribir las ramas no garantiza borrar forks, clones, cachés o referencias de PR. Revisar las opciones vigentes de GitHub; no prometer retirada absoluta. La credencial local revocada reduce el riesgo, pero cualquier reutilización no comprobada necesita revisión independiente.
12. **Desplegar en una etapa distinta.** Solo después de aprobar la publicación y resolver respaldo/esquema/CORS/HTTPS, seguir [publicación segura](publicacion-segura.md). Una limpieza de Git no autoriza migraciones o cambios en Render/Vercel.

## Fuente oficial

GitHub. (s. f.). *Removing sensitive data from a repository*. Consultado para este plan: https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository

La guía explica los efectos sobre hashes, PR, firmas, colaboradores, referencias y copias externas. No se ejecutó ninguna reescritura, commit, push, migración o despliegue.
