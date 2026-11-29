# F8 · Administración de productos

Responsable: Armando Velázquez Barroso. Issue: [S3-07 · #123](https://github.com/alex0726649/stride-co-app/issues/123).

## Implementación

Las rutas están en `routes/web/admin.js` y el controller en `controllers/web/admin-products.js`. Las vistas extienden `layouts/admin` y usan los mixins `table`, `statusBadge` y `formField`.

| Ruta | Permiso |
|---|---|
| `GET /admin` (302 al listado) | `products:update:any` |
| `GET /admin/products` | `products:update:any` |
| `GET /admin/products/new`, `POST /admin/products` | `products:create:any` |
| `GET /admin/products/:id/edit`, `POST /admin/products/:id` | `products:update:any` |
| `POST /admin/products/:id/delete` | `products:delete:any` |

Todas requieren sesión y autorización. El listado incluye activos e inactivos; los botones dependen de `can(...)`. Desactivar llama a `productService.deactivate` y conserva las variantes e inventario. Editar permite reactivar. Se reutiliza `services/product.service.js`, también usado por la API.

Enviar `active=false` desde los formularios de alta o edición requiere también `products:delete:any`; sin ese permiso el servidor responde 403 antes de guardar. Las pruebas comprueban el rechazo de peticiones manipuladas y que el permiso de crear o actualizar sigue siendo obligatorio.

Los formularios POST validan en el servidor, conservan valores y muestran errores traducidos con HTTP 400. Las operaciones válidas redirigen al listado (302) y muestran una confirmación una sola vez. Los productos inexistentes responden 404. Las vistas escapan los valores y funcionan mediante enlaces y formularios sin depender de JavaScript; la confirmación adicional de desactivar es progresiva.

El sidebar conserva Productos e Inventario según permisos. `/admin/inventory` muestra la pantalla existente de próxima implementación, protegida con `inventory:read:any`, mientras se desarrolla S3-08.

## Validación automatizada

`npm test -- --silent`: **528 pruebas y 22 suites aprobadas**, sin bases reales, después de corregir el permiso adicional para `active=false` detectado en la revisión del PR #138. `npm run lint` y `git diff --check`: aprobados.

`test/web/admin-products.test.js` verifica sesión, permisos por acción, controles visibles, listado activo/inactivo y vacío, español/inglés, formularios inválidos, límites de campos, conservación de valores, PRG y flash de un solo uso, reactivación, IDs inexistentes o inválidos, errores 500 y salida escapada sin datos sensibles. Las pruebas de rutas simulan los servicios; una prueba adicional comprueba que la desactivación del servicio usa `update({ active: false })` y no `destroy()`.

## Evidencias visuales pendientes

**F8 todavía no cumple toda la definición de terminado:** faltan las evidencias finales de Render y la comparación con el prototipo.

Armando realizó la revisión manual en local con sus bases de datos: alta, cambio de precio, desactivación conservando la fila, reactivación, cambio a inglés, formulario y tabla con ancho móvil de 400 px, datos presentes en Ver código fuente y edición de precio con JavaScript deshabilitado. También envió un precio negativo omitiendo la restricción del navegador y comprobó el error del servidor junto al campo, conservando los demás valores. Las capturas compartidas en la revisión muestran esos estados locales; no se presentan como evidencia de Render ni acreditan por sí solas el código HTTP de la respuesta.

La revisión móvil detectó el logo recortado: la utilidad `d-block` de Bootstrap impedía que la regla móvil existente lo ocultara. Se retiró esa utilidad del logo y se conservó `display: block` en el CSS de escritorio; a 850 px o menos se aplica la ocultación prevista del logo y la etiqueta del panel. Armando confirmó visualmente el ajuste tras recargar. Después de este cambio pasaron nuevamente las 72 pruebas del panel y las vistas base, además de ESLint y `git diff --check`.

Después del despliegue de esta rama, completar con capturas reales:

1. Abrir `docs/prototipo/stride_co_mockup.html`, iniciar la sesión de demostración y capturar Administración → Productos.
2. Iniciar sesión con permiso de administración en staging y capturar `/admin/products`, incluyendo activos e inactivos. Colocar aquí prototipo e implementación lado a lado, identificando su origen.
3. Capturar el formulario de alta o edición y un ejemplo de validación del servidor (HTTP 400).
4. Abrir **Ver código fuente** (Ctrl+U) en el listado, buscar un nombre de producto visible y capturar el HTML junto con la URL. Comprobar también el título y la descripción propios de la página.
5. Probar y capturar desde un teléfono o con un ancho equivalente; comprobar que tabla y formulario se puedan usar.
6. Deshabilitar JavaScript y comprobar alta, edición, desactivación y confirmaciones. Usar un producto de prueba y reactivarlo al terminar.

Las capturas deben mostrar la aplicación ejecutándose y señalar si proceden de local o de Render. No presentar HTML convertido en imagen como una captura del navegador.
