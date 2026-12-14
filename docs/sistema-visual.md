# Sistema visual de Glow Beauty Colombia

Aplicado al panel, productos, inventario y estados de los módulos futuros. La referencia es el prototipo administrativo adjunto: barra berenjena, superficies blancas, bordes sutiles, iconos lineales y acentos morados. No cambia la API ni la base de datos.

## Tokens

Todos los valores de color se centralizan en `:root` de `frontend/src/style.css`. La paleta principal utiliza exactamente los nueve colores solicitados. Los tokens semánticos adicionales cubren éxito, advertencia, peligro, foco y sombras. También se comparten espaciado, radios, altura de controles, tamaños del menú, tipografías y duración de transiciones.

Inter es la tipografía de la aplicación; Playfair Display queda reservada al logotipo. La jerarquía aprobada utiliza 700 en títulos principales y cifras KPI, 600 en títulos de tarjetas/tablas, botones y nombres de productos, 500 en navegación y etiquetas, y 400 en textos secundarios. Tamaños y pesos están centralizados en variables CSS; tablas y controles usan 13 px y etiquetas/encabezados 12 px. No se añaden dependencias JavaScript.

## Componentes y patrones reutilizables

`frontend/src/ui.tsx` contiene:

- `Icon`: SVG lineal consistente, decorativo para lectores de pantalla. Todo botón que use únicamente un icono debe tener `aria-label`.
- `Button`: variantes `primary`, `secondary`, `ghost` y `danger`; admite `icon`, `iconOnly`, `loading`, atributos nativos y `disabled`. Su tipo predeterminado es `button`; los envíos de formulario declaran `type="submit"`.
- `HeaderPopover`: panel contextual con cierre por Escape, clic externo, cambio de ruta o salida del foco. El botón mantiene `aria-expanded` y `aria-controls`.

Los enlaces de acción reutilizan `.button` y `.button--primary`/`.button--secondary`/`.button--ghost`/`.button--danger`, para conservar la semántica de navegación. `.button--icon` y `.row-actions` están preparados para futuras acciones agrupadas sin añadir eliminaciones o ediciones ficticias.

`.panel`, `.stat`, `.badge`, `.tablebox`, `.filters`, `.form-actions`, `.alert` y `.empty` definen los patrones visuales compartidos para las siguientes etapas. Las tarjetas permanecen blancas y el color se concentra en los iconos y estados. Las tablas tienen filas uniformes, hover, separadores y desplazamiento dentro de su contenedor. Los formularios mantienen validación nativa y mensajes reales de la API.

## Encabezado y navegación

La búsqueda encuentra secciones y productos cargados desde la API. Las alertas se calculan a partir de `stock <= 5`; la campana solo muestra indicador si hay alertas reales y datos actuales. Se distinguen carga y error de una lista vacía.

Mi cuenta es el acceso único de clientes y administradores. El avatar genérico no inventa una fotografía; cuando hay sesión muestra los datos reales de la cuenta. No hay selector público de rol: el backend valida el perfil y protege los módulos administrativos. El catálogo público dispone de su navegación, hero ilustrativo y tarjetas; los pedidos y datos de cuenta permanecen privados.

La barra se contrae a 80 px en escritorio, conserva etiquetas accesibles y muestra nombres al pasar sobre los enlaces. En tabletas y móviles se usa el panel lateral completo, incluso si estaba contraído en escritorio. El menú móvil contiene el foco y permite cerrar con Escape o el fondo superpuesto.

La selección lateral utiliza un degradado morado tenue, borde de 13 px, icono y texto blancos y sombra ligera. Las opciones disponen de más separación vertical y submenús contextuales para las funciones existentes de productos e inventario. El modo compacto oculta esos submenús; el panel móvil los conserva.

Los controles comparten radio de 12 px. Los botones principales utilizan degradado sutil, elevación de 1 px en hover y presión de 1 px al pulsar. Los estados deshabilitado y carga se distinguen por opacidad, cursor y spinner. Los estados Ghost y secundarios evitan heredar el degradado principal. El foco del menú oscuro es claro y visible.

`.pagination`, `dialog.modal`, `.modal-header` y `.modal-actions` preparan el mismo lenguaje visual para futuras pantallas. No se agregan paginaciones o modales sin una operación que los necesite. Las transiciones duran 180 ms y respetan `prefers-reduced-motion`. No se incorporan gráficos, cifras comerciales ni módulos funcionales pendientes.

## Páginas de productos

`#/productos` presenta los indicadores reales, filtros, tabla e historial a todo el ancho. No contiene el formulario. El botón Nuevo producto y el submenú Agregar producto apuntan a `#/productos/nuevo`.

`ProductForm.tsx` es la única implementación compartida de registro y edición. Incluye nombre, categoría real, marca opcional, descripción, precio, mínimo e imagen por URL. El stock inicial solo aparece en registro; en edición las existencias son de solo lectura. Categorías y marcas se obtienen del backend y se guardan como relaciones.

Después de guardar se reutiliza la carga central de productos y movimientos y se preserva la confirmación durante el regreso al listado. Un fallo de escritura mantiene el formulario y sus valores. Si la escritura termina pero falla la actualización de las consultas, se conserva la confirmación de registro y se muestra el error de lectura; no se repite el POST automáticamente.

Categorías y Marcas disponen de páginas funcionales que comparten `CatalogManager.tsx`, conectadas a sus endpoints de registro, edición y estado. El listado incorpora detalle, edición, desactivación y eliminación confirmada; las tablas se adaptan a tarjetas en celular. Las KPI tienen toda su superficie en los colores pastel aprobados. El informe vigente de API, migraciones y pruebas es `productos-categorias-marcas.md`.

## Verificación de productos

Los comandos y requisitos de ejecución están en `etapa-1-panel-administrador.md`. Las pruebas de navegador verifican los tres módulos a 360, 768, 1024 y 1440 px, datos reales para lectura y escrituras interceptadas para no alterar PostgreSQL. Incluyen entradas, salidas, historial, rechazo de stock insuficiente, navegación, búsqueda, encabezado, recuperación tras errores y ausencia de errores JavaScript o advertencias React.
