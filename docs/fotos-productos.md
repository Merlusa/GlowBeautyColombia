# Fotografías y carga de imágenes de productos

El formulario de registro y edición del administrador permite seleccionar JPG, PNG o WebP de hasta 5 MB, ver una vista previa, quitar la imagen o utilizar una URL HTTP/HTTPS. También ofrece las tres fotografías proporcionadas por la usuaria como una pequeña biblioteca. Seleccionar una foto no modifica el producto: se guarda al enviar el formulario mediante los servicios existentes.

Las fotos proporcionadas están optimizadas sin cambiar contenido ni proporciones en:

- `frontend/public/images/productos/gloss-retro-glow-v1.webp`.
- `frontend/public/images/productos/balsamo-miel-v1.webp`.
- `frontend/public/images/productos/primer-pop-v1.webp`.

Se retiraron del catálogo las etiquetas de IA y la asignación automática de ilustraciones generadas. La usuaria confirmó estas asignaciones: gloss para Labial brillo, bálsamo de miel para Labial mate y Primer Pop para Crema hidratante. No se crean ni renombran productos para hacer coincidir las fotos; sus precios, existencias y registros históricos se conservan.

Una imagen propia guardada en `imagen_url` tiene prioridad sobre las fotos de referencia por nombre. El catálogo, carrito y detalle utilizan el mismo resolutor de URL; las rutas de imágenes del backend se resuelven contra la API, evitando depender del dominio del frontend.

## Backend y persistencia

`POST /api/imagenes/productos` recibe el archivo y requiere una sesión administradora y origen válido. Devuelve `{url: '/api/imagenes/productos/<uuid>'}`. El endpoint público GET de esa ruta entrega únicamente imágenes verificadas. Los archivos se validan, limitan y recodifican mediante Pillow; se rechazan tipos no admitidos, tamaños excesivos y archivos corruptos. No se guardan nombres de archivo del usuario como rutas.

La migración aditiva `0005_imagenes_producto.py` crea almacenamiento binario de imágenes en PostgreSQL. Esto evita depender del disco temporal del servicio. El contrato de productos conserva `imagen_url`, ampliado para admitir exclusivamente la ruta interna de imágenes además de HTTP/HTTPS. Se comprueba la existencia de imágenes internas al guardar un producto. No se cambian precios, existencias o movimientos.

Las imágenes subidas que finalmente no se vinculen a un producto se conservan; no se implementa una eliminación automática que pueda romper referencias.

No se aplica nada a Render. La migración debe probarse y aplicarse mediante el procedimiento Alembic existente, con respaldo y autorización antes de publicar. No se cambian credenciales ni variables de entorno.

## Archivos involucrados

- Frontend: `ProductForm.tsx`, `api.ts`, `productImages.ts`, `CustomerApp.tsx`, `ProductDetail.tsx`, `style.css`, `customer-premium.css` y las tres fotografías WebP.
- Backend: nuevos `app/images.py`, `app/image_models.py`, `migrations/versions/0005_imagenes_producto.py`; integración en `main.py`, `schemas.py`, `services.py`, `migrations/env.py` y `requirements.txt`.
- Pruebas: `backend/tests/test_images.py`, `frontend/tests/customer.browser.cjs`, `frontend/tests/admin.browser.cjs`.

## Comprobaciones

La compilación de producción y las 26 pruebas backend aprobaron. La migración local se verificó comparando todas las filas de las tablas existentes antes/después: idénticas; tres productos y cuatro movimientos conservados. Las pruebas de escritura se ejecutan exclusivamente en copias de pruebas, distintas de la revisión de la usuaria.

Las dos suites de navegador aprobaron: carga y persistencia de archivo, vista previa, consulta anónima desde catálogo, sustitución con una foto de la biblioteca sin alterar existencias y ausencia de etiquetas IA. Se conservaron los recorridos de cliente, administrador, vendedor e inventario, con responsive a 360, 768, 1024 y 1440 píxeles y sin errores JavaScript/React.
