# F8 · Administración de productos

Responsable: Armando Velázquez Barroso. Issue: [S3-07 · #123](https://github.com/alex0726649/stride-co-app/issues/123).

## Implementación

Las rutas están en `routes/web/admin.js` y el controller en `controllers/web/admin-products.js`. Las vistas extienden `layouts/admin` y usan los mixins `table`, `statusBadge` y `formField`.

| Ruta | Permiso |
|---|---|
| `GET /admin` (302 a la primera sección del panel que el rol puede ver) | Sesión; cada destino tiene su `authorize` |
| `GET /admin/products` | `products:update:any` |
| `GET /admin/products/new`, `POST /admin/products` | `products:create:any` |
| `GET /admin/products/:id/edit`, `POST /admin/products/:id` | `products:update:any` |
| `POST /admin/products/:id/delete` | `products:delete:any` |

Todas requieren sesión y autorización. El listado incluye activos e inactivos; los botones dependen de `can(...)`. Desactivar llama a `productService.deactivate` y conserva las variantes e inventario. Editar permite reactivar. Se reutiliza `services/product.service.js`, también usado por la API.

Enviar `active=false` desde los formularios de alta o edición requiere también `products:delete:any`; sin ese permiso el servidor responde 403 antes de guardar. Las pruebas comprueban el rechazo de peticiones manipuladas y que el permiso de crear o actualizar sigue siendo obligatorio.

Los formularios POST validan en el servidor, conservan valores y muestran errores traducidos con HTTP 400. Las operaciones válidas redirigen al listado (302) y muestran una confirmación una sola vez. Los productos inexistentes responden 404. Las vistas escapan los valores y funcionan mediante enlaces y formularios sin depender de JavaScript; la confirmación adicional de desactivar es progresiva.

El sidebar muestra Productos e Inventario según permisos; ambos salen de `utils/admin-sections.js`, que también usa `GET /admin` para elegir destino (admin → productos, ventas → inventario; si el rol no puede ver ninguna sección, 403).

## Validación automatizada

`npm test`: **551 pruebas y 23 suites aprobadas**, sin bases reales. `npm run lint`: aprobado. El permiso adicional para `active=false` se agregó tras la revisión del PR #138.

`test/web/admin-products.test.js` verifica sesión, permisos por acción, controles visibles, listado activo/inactivo y vacío, español/inglés, formularios inválidos, límites de campos, conservación de valores, PRG y flash de un solo uso, reactivación, IDs inexistentes o inválidos, errores 500 y salida escapada sin datos sensibles. Las pruebas de rutas simulan los servicios; una prueba adicional comprueba que la desactivación del servicio usa `update({ active: false })` y no `destroy()`.

## Prototipo e implementación

Capturas tomadas en local con PostgreSQL y el seed del proyecto (Chrome a 1280 × 800 y 390 × 844), sesión del administrador demo.

| Prototipo del profesor | Implementación con Pug |
|---|---|
| ![Productos en el prototipo](f8-prototipo.png) | ![Listado SSR con activos e inactivos](f8-implementacion.png) |

Se conservan el sidebar oscuro, el encabezado con usuario y cierre de sesión, la tabla con ID, nombre y marca, categoría, precio y estado, y el botón "Nuevo producto". El menú solo muestra las secciones implementadas que el rol puede usar. "Desactivar" no aparece en el producto que ya está inactivo.

## Formulario y validación en el servidor

| Alta | Respuesta 400 |
|---|---|
| ![Formulario de alta](f8-formulario.png) | ![Errores por campo con los valores conservados](f8-validacion-400.png) |

Para la segunda captura se quitaron del formulario los atributos `required` y `min` del navegador y se envió un nombre vacío y un precio de −50. El servidor respondió **400** con los errores junto a cada campo y conservó la marca, la categoría y la descripción capturadas.

## Teléfono

![Listado a 390 píxeles](f8-celular.png)

El sidebar se reduce a íconos y la tabla se desplaza horizontalmente.

## HTML generado en el servidor

![Ver código fuente del listado](f8-codigo-fuente.png)

Captura de *Ver código fuente* (Ctrl+U) del listado en Render: los nombres de los productos ya vienen en el HTML.

## Revisión manual

Armando realizó la revisión manual en local con sus bases de datos:
- alta, cambio de precio, desactivación conservando la fila y reactivación;
- cambio a inglés;
- formulario y tabla con un ancho móvil de 400 px;
- datos presentes en *Ver código fuente*;
- edición de precio con JavaScript deshabilitado.

También envió un precio negativo omitiendo la restricción del navegador y comprobó el error del servidor junto al campo, conservando los demás valores.

La revisión móvil detectó el logo recortado: la utilidad `d-block` de Bootstrap impedía que la regla móvil existente lo ocultara. Se retiró esa utilidad del logo y se conservó `display: block` en el CSS de escritorio.
