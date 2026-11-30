// Secciones del panel administrativo, en el orden del menu.
// Las usan el layout del panel (menu) y GET /admin (primera seccion permitida).
// Cada seccion indica el permiso que pide su listado en routes/web/admin.js.
module.exports = Object.freeze([
  { href: '/admin/products', icon: 'box-seam', label: 'admin.nav.products', resource: 'products', action: 'update' },
  { href: '/admin/inventory', icon: 'stack', label: 'admin.nav.inventory', resource: 'inventory', action: 'read' },
]);
