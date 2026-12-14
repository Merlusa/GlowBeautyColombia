# Imágenes de referencia de productos

Documento histórico de la generación inicial. La actualización vigente utiliza las fotografías proporcionadas por la usuaria y carga de archivos; consultar [Fotografías de productos](fotos-productos.md). Las ilustraciones originales se conservan en el repositorio pero ya no se asignan automáticamente al catálogo.

Generadas con la herramienta integrada `image_gen` (habilidad imagegen), sin API key o nuevas dependencias. Son ilustraciones genéricas: no representan fotografías verificadas del empaque Bioaqua. La interfaz las identifica como referencia IA.

Archivos finales optimizados a WebP 720 × 720, dentro del proyecto:

- `frontend/public/images/productos/labial-mate-ia-v1.webp` (8056 bytes).
- `frontend/public/images/productos/crema-hidratante-ia-v1.webp` (10932 bytes).
- `frontend/public/images/productos/labial-brillo-ia-v1.webp` (13006 bytes).

`frontend/src/productImages.ts` relaciona los nombres existentes con sus imágenes. La imagen propia de `imagen_url` siempre tiene prioridad. No se modifican datos, contratos API, credenciales, existencias o movimientos de PostgreSQL. Las referencias se muestran en catálogo, carrito y detalle administrativo. Los productos sin referencia o imagen propia mantienen su estado «Imagen no disponible».

## Prompts utilizados

Prefijo común literal:

```text
Use case: product-mockup. Generate a single square 1024x1024 premium beauty ecommerce reference illustration, photorealistic studio materials, centered entire object with generous 15 percent safe margins, three quarter front view, soft diffuse lighting upper left, delicate natural contact shadow, pale lilac/off white seamless background matching #F7F6FA and #EFE8F5. Elegant understated cosmetics styling for Glow Beauty Colombia. No text, logos, labels, letters, watermark, people, hands, packaging claims, extra props or duplicate products. This is a generic illustrative concept, not an authentic brand packaging photo.
```

Sujetos añadidos, uno por generación:

```text
Subject: one open classic matte lipstick, muted rose red matte lipstick bullet extended from a deep aubergine cylindrical case with a very fine understated silver band. Full upright lipstick visible, simple refined geometry, clear matte velvety cosmetic texture. Closed cap beside base optional not required. Product occupies about 65 percent of frame height.

Subject: one elegant facial moisturizing cream jar, low round frosted glass jar filled with ivory cream, pearly white lid lifted and resting just beside jar, visible smooth cream swirl, subtle lilac reflection, small thin silver rim. No implied ingredients. Product group occupies about 65 percent of frame width, generous space above. Entire product and lid visible.

Subject: one lip gloss cosmetic tube with delicate translucent rosy pink gloss visible through clear glasslike body, elegant deep aubergine cap, a single matching doe-foot applicator wand lying diagonally alongside the tube with a small rosy gloss tip. Upright tube, complete wand and tube visible. Refined subtle shine emphasizes glossy texture. No lettering. Product group occupies about 65 percent of frame height.
```
