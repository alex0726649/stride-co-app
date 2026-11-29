# F1 · Inicio y cierre de sesión (S3-04)

Responsable: Armando Velázquez Barroso. Issue: [#120](https://github.com/alex0726649/stride-co-app/issues/120).

Rutas: `GET /login`, `POST /login` y `POST /logout`, públicas. El servicio de credenciales es el mismo que usa la API. Las páginas protegidas de productos e inventario pertenecen a S3-07 y S3-08; su integración con `authenticate` y `authorize` se comprueba aquí con rutas exclusivas de pruebas.

## Prototipo e implementación

| Prototipo del profesor | Implementación con Pug en Render |
|---|---|
| ![Login del prototipo](f1-prototipo.jpg) | ![Login SSR en Render](f1-implementacion.png) |

Se conservan fondo, tarjeta, tipografía y formulario. Se usan las cuentas demo reales del seed; las del prototipo son ficticias y diferentes. La implementación añade el layout de tienda y ES/EN. No necesita JavaScript para enviar formularios ni cerrar sesión.

La captura de implementación muestra el formulario real publicado en [Render](https://stride-co-app-staging.onrender.com/login?lang=en), con los campos vacíos y el idioma inglés seleccionado. En producción no aparece el recuadro de acceso demo.

## Teléfono

![Login de Render abierto en un celular real](f1-movil.jpg)

Captura tomada directamente en un celular real, con el login de Render abierto en el navegador. Se observan el formulario completo, los campos vacíos, el botón de inicio de sesión y el enlace para volver a la tienda, sin el teclado abierto. No corresponde a una emulación de 390 × 844.

## HTML generado en servidor

Captura real de **Ver código fuente** (Ctrl+U) de `https://stride-co-app-staging.onrender.com/login`, con el ajuste de línea activado. Se ven la dirección de Render, el `<title>`, la descripción y el formulario POST con los campos `email`, `password` y el destino `next`, ya presentes en el HTML recibido del servidor.

![Captura real de Ver código fuente del login en Render](f1-codigo-fuente.png)

Como evidencia adicional de la validación automatizada local, se conservan la [respuesta HTML de Supertest](f1-respuesta.html) y su [fuente en texto](f1-codigo-fuente.txt). Corresponden a un POST inválido que devuelve **400**, conserva el email `correo-invalido` y el destino `/admin`, e incluye los errores traducidos sin devolver la contraseña.

## Validación

- `test/web/auth.test.js`: español/inglés, validación por campo y email conservado, credenciales rechazadas, cookie HttpOnly/SameSite/Secure, destinos internos y externos, cierre de sesión y confirmaciones de un solo uso.
- Sesión opcional: cookie válida, inválida, expirada, usuario inactivo/eliminado, datos públicos limitados a nombre/email y permisos desde la BD.
- Rutas protegidas de prueba: 302 sin sesión y 403 HTML sin permiso; API con respuestas JSON y Bearer conservados.
- Las capturas de implementación, teléfono y código fuente corresponden al despliegue real de Render. La captura del prototipo es la referencia del profesor.
- Las pruebas automatizadas usan modelos/servicios simulados y corresponden a la ejecución local de S3-04; las capturas no sustituyen la validación integral de despliegue de S3-10.
- Resultado registrado al implementar S3-04: `npm run lint` limpio; `npm test -- --silent`, 19 suites y 441 pruebas aprobadas; `git diff --check` limpio.
