# F2 · Inicio y catálogo

| Dato | Valor |
|---|---|
| Tarjeta | S3-05 |
| Responsable | José Alejandro Pérez Millán |
| Rutas | `GET /`, `GET /products?q=&category=&page=` |
| Permiso | Pública |
| Servicio | `services/product.service.js`: `listFeatured`, `listActive` y `listCategories` (el mismo que usa `/api/products`) |
| Vistas | `views/store/home.pug` y `views/store/catalog.pug` (layout `store`, mixin `productCard`, partial `pagination`) |
| Pruebas | `test/web/catalog.test.js` |

## Prototipo e implementación

| Prototipo | Implementación |
|---|---|
| ![Prototipo del catálogo](f2-prototipo.png) | ![Catálogo implementado](f2-implementacion.png) |

## Código fuente

Los productos y sus precios llegan en el HTML que envía el servidor, sin depender de JavaScript.

![HTML enviado por el servidor con los productos](f2-codigo-fuente.png)

## Estados y variantes de la pantalla

| Captura | Qué muestra |
|---|---|
| ![Inicio](f2-inicio.png) | Portada con los 4 primeros productos activos como destacados (decisión 1 del Sprint 3). |
| ![Búsqueda](f2-busqueda.png) | Búsqueda `q=trail`: el título cambia a «Resultados para “trail”». |
| ![Filtro por categoría](f2-filtro-categoria.png) | Filtro `category=Running`: título «Running · Stride & Co». |
| ![Página 2 en inglés](f2-pagina-2-en.png) | Página 2 del catálogo en inglés, con los precios en `MX$`. |
| ![Celular](f2-celular.png) | Ancho de teléfono (390 px), sin desplazamiento horizontal. |

## Verificación con el seed

| Revisión | Resultado |
|---|---|
| Solo productos activos | 13 activos; el producto inactivo del seed no aparece |
| Paginación | 12 por página: la página 1 con 12 productos y la página 2 con 1 |
| Categorías | Salen de la base: Outdoor, Running, Training y Urbanos |
| Búsqueda | En nombre y marca, sin distinguir mayúsculas |
| Formulario | `method="get"`: la URL con filtros se puede recargar y compartir |
| Idioma | `<html lang>` y textos en es y en; precios con `Intl.NumberFormat` |
| Estado vacío | Mensaje traducido y botón para limpiar los filtros |
| Errores | Un `page` inválido o fuera de rango se normaliza; si falla el servicio, `500` con la página de error |
