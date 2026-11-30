# F10 · Inventario (S3-08)

Responsable: Jenny Guadalupe Quintana Sánchez.

## Implementación

Las rutas están en `routes/web/admin.js` y el controller en `controllers/web/admin-inventory.js`. La vista `views/admin/inventory/list.pug` extiende `layouts/admin` y usa los mixins `table` y `statusBadge`. Los datos salen de `services/inventory.service.js`, el mismo servicio que usa `PUT /api/inventory/:id`. El servicio calcula `disponible = stock − reserved` y valida `0 ≤ reserved ≤ stock`.

| Ruta | Permiso |
|---|---|
| `GET /admin/inventory` | `inventory:read:any` (admin y ventas) |
| `POST /admin/inventory/:variantId` | `inventory:update:any` (solo admin) |

- **Ajuste en línea:** cada fila tiene su propio formulario `POST` (atributo `form` de HTML), así que funciona sin JavaScript. El navegador solo envía `stock` y `reserved`.
- **Validación en el servidor:** se aceptan enteros de 0 a 2,147,483,647 con `reserved ≤ stock`. Si falla, responde **400** con la misma tabla, el error junto a la fila y los valores capturados.
- **PRG:** si es válido, 302 a `/admin/inventory` con "Inventario actualizado", que se muestra una sola vez.
- **404** si la variante no existe o no tiene inventario.
- **Controles según permisos:** los campos y el botón "Guardar" aparecen solo con `can('inventory', 'update', 'any')`. Ventas ve la tabla en modo lectura, y si envía un `POST` de todos modos recibe 403. El rol cliente recibe 403 en la pantalla.

## Prototipo e implementación

Capturas tomadas en local con PostgreSQL y el seed del proyecto (Chrome a 1280 × 800 y 390 × 844).

| Prototipo del profesor | Implementación con Pug (administrador) |
|---|---|
| ![Inventario en el prototipo](f10-prototipo.png) | ![Inventario SSR editable](f10-implementacion.png) |

Se conservan las columnas de SKU, producto, existencias, reservadas y disponible. Se agregan talla y color de la variante, y la insignia "Agotado" cuando el disponible llega a 0. El botón "Ajustar" del prototipo abre un modal con JavaScript; aquí los campos están en la fila para que el ajuste funcione sin JavaScript.

## Validación y confirmación

| Respuesta 400 | Después del PRG |
|---|---|
| ![Error de reservadas mayor que existencias](f10-validacion-400.png) | ![Confirmación de un solo uso](f10-actualizado.png) |

En la primera captura se enviaron 3 existencias y 9 reservadas, sin la validación del navegador. El servidor respondió **400** con el error junto a la fila y conservó lo escrito.

## Vista de ventas (solo lectura)

![Inventario para el rol de ventas](f10-sales-lectura.png)

Con el usuario `sales`, `GET /admin` redirige a esta pantalla. El menú solo muestra Inventario, y la tabla no tiene campos ni botones.

## Teléfono

![Inventario a 390 píxeles](f10-celular.png)

## HTML generado en el servidor

![Ver código fuente del inventario](f10-codigo-fuente.png)

Captura de *Ver código fuente* (Ctrl+U) en Render: los SKU, las existencias y los disponibles ya vienen en el HTML.

## Validación automatizada

`test/web/admin-inventory.test.js` (servicios simulados, sin bases) cubre:
- sin sesión → 302 a `/login`;
- 403 sin `inventory:read:any` y 403 en el `POST` sin `inventory:update:any`;
- tabla con los datos y estado vacío;
- 400 con valores negativos, decimales, fuera de rango, `reserved > stock` y campos faltantes, conservando lo escrito;
- PRG con confirmación de un solo uso;
- 404 para una variante sin inventario;
- mensajes en español e inglés.

Además se revisó contra PostgreSQL con el seed:
- un ajuste válido responde 302;
- `reserved > stock` responde 400;
- una variante inexistente responde 404;
- ventas no puede guardar (403) y el rol cliente no puede entrar (403).
