# F3 · Detalle de producto (S3-06)

Responsable: Osvaldo Hernández Juárez.

Ruta: `GET /products/:id`, pública. El controller web (`controllers/web/store.js`) usa `productService.findActiveById`, el mismo servicio de productos que usa la API. El servicio calcula `disponible = stock − reserved` por variante y responde 404 si el id no es un entero positivo, si el producto no existe o si está inactivo.

## Prototipo e implementación

| Prototipo del profesor | Implementación con Pug |
|---|---|
| ![Detalle en el prototipo](f3-prototipo.png) | ![Detalle SSR](f3-implementacion.png) |

Se conservan la ilustración del tenis, la categoría y la marca, el nombre, el precio, la descripción, las variantes con su disponibilidad y la nota de envío. El prototipo usa un `<select>` y el botón "Agregar a la bolsa". Como F4 (bolsa) no se implementa en este entregable, las variantes se muestran como lista de solo lectura y el botón se omite, para no dejar una acción rota.

## Variante agotada

![Producto agotado](f3-agotado.png)

Una variante con `disponible = 0` lleva la insignia "Agotado"; con 5 piezas o menos, "Pocas piezas". Si todas las variantes están agotadas, se avisa debajo de la lista.

## Teléfono

![Detalle a 390 píxeles](f3-celular.png)

## HTML generado en el servidor

![Ver código fuente del detalle](f3-codigo-fuente.png)

Captura de *Ver código fuente* (Ctrl+U): el nombre, el precio, las variantes y la disponibilidad ya vienen en el HTML. También vienen `<title>` con el nombre del producto y `<meta name="description">` con su descripción, recortada a 155 caracteres.

## Validación

- `test/web/product-detail.test.js` (servicio simulado):
  - 200 en HTML con los datos;
  - variantes ordenadas por talla, con las insignias de agotado y pocas piezas;
  - `<title>` y `meta` generados del producto;
  - español e inglés;
  - estados de agotado y sin variantes;
  - sin botón de bolsa;
  - datos escapados y sin `password_hash` ni `salt_key`;
  - 404 y 500 con su página de error.
- Las mismas pruebas con el servicio real y los modelos simulados cubren:
  - 404 para `abc`, `0`, `1.5`, `-3` y `2147483648`, sin consultar la base;
  - 404 si el producto no existe o está inactivo;
  - el cálculo `stock − reserved`, omitiendo las variantes inactivas.
- Revisado también contra PostgreSQL con el seed:
  - Stride Runner X muestra 18 disponibles (20 − 2);
  - City Walk sale como agotado;
  - el producto inactivo responde 404.
