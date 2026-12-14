# Preparación de la entrega final de Glow Beauty Colombia

## Alcance conservado

Se entrega la versión local completa: panel administrativo, productos, categorías, marcas, inventario, tres roles, catálogo público, carrito, cuenta, vendedor, pedidos, imágenes y banner. El registro y la edición de productos permanecen separados. Los pedidos pendientes no descuentan stock; la confirmación autorizada registra salidas una sola vez. Las existencias no se alteran desde la edición de productos.

Los siguientes elementos son pendientes explícitos, no funcionalidades comerciales terminadas: ventas físicas, compras, promociones, reportes, configuración general, administración de clientes, pagos y seguimiento de envíos. El número de WhatsApp y el correo de recuperación siguen sin configurar.

## Referencia a los ocho requisitos universitarios

| Requisito | Evidencia preparada | Pendiente de entrega |
|---|---|---|
| API REST | Código, pruebas backend, colección Postman preparada | Ejecutar Postman/Thunder Client y capturar respuestas |
| Frontend | Pantallas funcionales y capturas | Verificar también la versión publicada |
| Integración | Flujos de navegador con PostgreSQL aislado, confirmaciones y errores | Corregir y comprobar CORS/HTTPS/cookies en producción |
| Pruebas | Logs y capturas automatizadas | Registro manual con responsable y resultados |
| Despliegue | URLs existentes y procedimiento seguro documentado | Publicación coordinada autorizada de la versión actual |
| GitHub | Estructura, README, seguridad y exclusiones revisadas | Resolver condiciones de seguridad, revisar diff y publicar con autorización |
| Video | Guion de tres minutos | Grabar en cámara y compartir pantalla |
| Bitácora | Dificultades y decisiones técnicas identificadas | Redactar reflexión personal final de una página |

## Arquitectura implementada

```mermaid
flowchart LR
  A[React + TypeScript + Vite] -->|fetch JSON y archivos; cookies HttpOnly| B[FastAPI + Pydantic]
  B --> C[Servicios y validaciones SQLAlchemy]
  C --> D[(PostgreSQL)]
  E[Alembic 0001 a 0005] -->|Proceso explícito autorizado| D
  F[Imágenes estáticas aprobadas] --> A
```

## Fuentes verificables

Resultado real de esta preparación: compilación aprobada, 27 pruebas backend aprobadas y las dos suites de navegador aprobadas. Se verificaron 20 capturas y la conservación por hash de las filas principales. El único fallo de la primera ejecución fue una advertencia de React 18 en el banner; se corrigió y se repitió la validación completa. Los registros de ambos intentos permanecen disponibles.

- [Evidencias y guion](evidencias/README.md).
- [Resultados de la ejecución](evidencias/resultados/verificacion.json).
- [Migraciones](migraciones-alembic.md).
- [Publicación segura](publicacion-segura.md).
- [Revisión de seguridad](seguridad-entrega.md).
- [Colección Postman y precauciones](postman/README.md).

## Reflexión personal: puntos para desarrollar

La estudiante debe completar su reflexión en primera persona sin atribuirse resultados no demostrados. Como hechos del desarrollo están documentados la separación de entornos, el bloqueo CORS entre dominios, la conservación del inventario, la normalización de categorías/marcas, los permisos por rol y la corrección del autocompletado del acceso. Puede relacionar estos hechos con conocimientos aplicados (saber), implementación y comprobación (hacer), y cuidado de datos, honestidad del alcance y privacidad (ser).

## Límites de esta preparación

No se realizan commits, push, despliegues, cambios de variables remotas ni migraciones sobre Render. Las bases locales de pruebas se conservan, sin borrarse automáticamente. La corrección posterior retiró los valores de autenticación predeterminados del código actual y conservó la conexión local en archivos privados; el historial público aún contiene los valores anteriores y requiere la revisión/rotación descrita en [Configuración privada e historial](correccion-configuracion-privada.md).
