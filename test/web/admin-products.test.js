const request = require('supertest');
const jwt = require('jsonwebtoken');
const config = require('config');
const createError = require('http-errors');
const app = require('../../app');
const productService = require('../../services/product.service');
const inventoryService = require('../../services/inventory.service');
const { User, Role, Product } = require('../../models/relationals');
const es = require('../../locales/es.json');
const en = require('../../locales/en.json');

const user = { id: 7, active: true, role_id: 1, first_name: 'Ana', last_name: 'Demo', email: 'ana@example.com' };
const product = { id: 20, name: 'Stride Runner X', brand: 'Stride Co', category_id: 'Running', price: '1899.00', description: 'Calzado de prueba', active: true };
const form = { name: 'Runner nuevo', brand: 'Stride', category_id: 'Running', price: '1999.50', description: 'Descripción de prueba', active: 'true' };
const actions = ['read', 'create', 'update', 'delete'];
let spies;

function cookie() {
  return `access_token=${jwt.sign({ sub: '7' }, config.get('jwt.secret'), {
    issuer: config.get('jwt.issuer'), audience: config.get('jwt.audience'), expiresIn: '15m',
  })}`;
}

function asAdmin(method, path) {
  return request(app)[method](path).set('Cookie', cookie());
}

function permissions(keys) {
  Role.findByPk.mockResolvedValue({ name: 'renamed-role', permissions: keys.map(key => ({ key })) });
}

beforeEach(() => {
  User.findByPk.mockResolvedValue(user);
  permissions([...actions.map(action => `products:${action}:any`), 'inventory:read:any']);
  spies = {
    listAll: jest.spyOn(productService, 'listAll').mockResolvedValue([product, { ...product, id: 21, name: 'Producto inactivo', active: false }]),
    findById: jest.spyOn(productService, 'findById').mockResolvedValue(product),
    create: jest.spyOn(productService, 'create').mockResolvedValue(product),
    update: jest.spyOn(productService, 'update').mockResolvedValue(product),
    deactivate: jest.spyOn(productService, 'deactivate').mockResolvedValue({ ...product, active: false }),
    inventoryList: jest.spyOn(inventoryService, 'list').mockResolvedValue([]),
  };
});

afterEach(() => { for (const spy of Object.values(spies)) spy.mockRestore(); });

describe('sesión y permisos del panel', () => {
  it.each([
    ['get', '/admin'], ['get', '/admin/products'], ['get', '/admin/products/new'],
    ['get', '/admin/products/20/edit'], ['post', '/admin/products'],
    ['post', '/admin/products/20'], ['post', '/admin/products/20/delete'],
  ])('sin sesión redirige a login: %s %s', async (method, path) => {
    const res = await request(app)[method](path).type('form').send(form).expect(302);
    expect(res.headers.location).toBe(`/login?next=${encodeURIComponent(method === 'get' ? path : '/')}`);
    for (const spy of Object.values(spies)) expect(spy).not.toHaveBeenCalled();
  });

  it.each([
    ['get', '/admin/products', 'update'], ['get', '/admin/products/new', 'create'],
    ['get', '/admin/products/20/edit', 'update'], ['post', '/admin/products', 'create'],
    ['post', '/admin/products/20', 'update'], ['post', '/admin/products/20/delete', 'delete'],
  ])('sin permiso %s %s responde 403 HTML', async (method, path, denied) => {
    permissions(actions.filter(action => action !== denied).map(action => `products:${action}:any`));
    const res = await asAdmin(method, path + '?lang=en').type('form').send(form).expect(403).expect('Content-Type', /html/);
    expect(res.text).toContain(en.pages.errors.forbidden.title);
    for (const spy of Object.values(spies)) expect(spy).not.toHaveBeenCalled();
  });

  it('el usuario con solo read:any no puede entrar al panel ni crear productos', async () => {
    permissions(['products:read:any']);
    await asAdmin('get', '/admin').expect(403);
    await asAdmin('get', '/admin/products').expect(403);
    await asAdmin('get', '/admin/products/new').expect(403);
  });

  it('admin redirige al listado sin consultar productos', async () => {
    const res = await asAdmin('get', '/admin').expect(302);
    expect(res.headers.location).toBe('/admin/products');
    expect(spies.listAll).not.toHaveBeenCalled();
  });

  it('/admin lleva a inventario a quien solo puede consultarlo (rol de ventas)', async () => {
    permissions(['products:read:any', 'inventory:read:any']);
    const res = await asAdmin('get', '/admin').expect(302);
    expect(res.headers.location).toBe('/admin/inventory');
    const panel = await asAdmin('get', '/admin/inventory').expect(200);
    expect(panel.text).toContain('href="/admin/inventory"');
    expect(panel.text).not.toContain('href="/admin/products"');
  });

  it('/admin responde 403 HTML si el rol no puede ver ninguna sección', async () => {
    permissions(['products:read:any', 'orders:read:own']);
    const res = await asAdmin('get', '/admin?lang=en').expect(403).expect('Content-Type', /html/);
    expect(res.text).toContain(en.pages.errors.forbidden.title);
  });

  it('solo muestra botones y enlaces autorizados por can', async () => {
    permissions(['products:update:any']);
    const res = await asAdmin('get', '/admin/products').expect(200);
    expect(res.text).toContain('href="/admin/products/20/edit"');
    expect(res.text).not.toContain('href="/admin/products/new"');
    expect(res.text).not.toContain('action="/admin/products/20/delete"');
    expect(res.text).not.toContain('href="/admin/inventory"');
    expect(res.text).not.toContain('href="/admin/users"');
  });

  it('inventario abre el listado para quien tiene read:any y sigue protegido', async () => {
    const res = await asAdmin('get', '/admin/products').expect(200);
    expect(res.text).toContain('href="/admin/inventory"');
    await asAdmin('get', '/admin/inventory').expect(200);
    expect(spies.inventoryList).toHaveBeenCalled();
    await request(app).get('/admin/inventory').expect(302);
    permissions(['products:read:any']);
    await asAdmin('get', '/admin/inventory').expect(403);
  });
});

describe('listado y formularios SSR', () => {
  it.each([['es', es], ['en', en]])('listado en %s incluye inactivos, precios y metadatos', async (lang, catalog) => {
    const res = await asAdmin('get', `/admin/products?lang=${lang}`).expect(200).expect('Content-Type', /html/);
    expect(res.text).toContain(`<html lang="${lang}">`);
    expect(res.text).toContain(product.name);
    expect(res.text).toContain('Producto inactivo');
    expect(res.text).toContain(catalog.common.status.inactive);
    expect(res.text).toContain(catalog.admin.products.title);
    expect(res.text).toMatch(/<title>.+<\/title>/);
    expect(res.text).toContain('<meta name="description"');
    const format = new Intl.NumberFormat(lang === 'es' ? 'es-MX' : 'en-US', { style: 'currency', currency: 'MXN' });
    expect(res.text).toContain(format.format(1899));
    expect(res.text).toContain('method="post" action="/admin/products/20/delete"');
    expect(spies.listAll).toHaveBeenCalledWith();
  });

  it('muestra un estado vacío traducido', async () => {
    spies.listAll.mockResolvedValue([]);
    const res = await asAdmin('get', '/admin/products?lang=en').expect(200);
    expect(res.text).toContain(en.admin.products.empty);
  });

  it.each([['es', es], ['en', en]])('nuevo y editar en %s usan formularios POST con valores existentes', async (lang, catalog) => {
    const fresh = await asAdmin('get', `/admin/products/new?lang=${lang}`).expect(200);
    expect(fresh.text).toContain(catalog.admin.products.newTitle);
    expect(fresh.text).toContain('method="post" action="/admin/products"');
    spies.findById.mockResolvedValue({ ...product, active: false });
    const edit = await asAdmin('get', `/admin/products/20/edit?lang=${lang}`).expect(200);
    expect(edit.text).toContain(catalog.admin.products.editTitle);
    expect(edit.text).toContain(`value="${product.name}"`);
    expect(edit.text).toContain('value="false" selected');
    expect(edit.text).toContain('method="post" action="/admin/products/20"');
    expect(spies.findById).toHaveBeenCalledWith('20', { includeVariants: false });
  });

  it.each(['new', 'edit'])('escapa datos y no muestra campos privados: %s', async page => {
    const malicious = { ...product, name: '<script>alert(1)</script>', description: '<b>texto</b>', password_hash: 'privateHash', salt_key: 'privateSalt' };
    spies.listAll.mockResolvedValue([malicious]);
    spies.findById.mockResolvedValue(malicious);
    const res = await asAdmin('get', page === 'new' ? '/admin/products' : '/admin/products/20/edit').expect(200);
    expect(res.text).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(res.text).not.toMatch(/<script>alert|password_hash|salt_key|privateHash|privateSalt/);
  });

  it.each(['abc', '0', '-1', '1.5', '2147483648'])('ID inválido da 404 sin consultar: %s', async id => {
    await asAdmin('get', `/admin/products/${id}/edit`).expect(404);
    await asAdmin('post', `/admin/products/${id}/delete`).expect(404);
    expect(spies.findById).not.toHaveBeenCalled();
    expect(spies.deactivate).not.toHaveBeenCalled();
  });

  it('un producto inexistente devuelve la página 404 al editar, actualizar o desactivar', async () => {
    for (const name of ['findById', 'update', 'deactivate']) spies[name].mockRejectedValue(createError(404));
    for (const [method, path] of [['get', '/admin/products/999/edit'], ['post', '/admin/products/999'], ['post', '/admin/products/999/delete']]) {
      const res = await asAdmin(method, path).type('form').send(form).expect(404).expect('Content-Type', /html/);
      expect(res.text).toContain(es.pages.errors.notFound.title);
    }
  });
});

describe('validación y PRG', () => {
  it.each([
    ['/admin/products', 'create'], ['/admin/products/20', 'update'],
  ])('active=false requiere delete:any además del permiso de %s', async (path, action) => {
    permissions([`products:${action}:any`]);
    const res = await asAdmin('post', path).type('form').send({ ...form, active: 'false' }).expect(403);
    expect(res.text).toContain(es.pages.errors.forbidden.title);
    expect(spies.create).not.toHaveBeenCalled();
    expect(spies.update).not.toHaveBeenCalled();
    expect(spies.deactivate).not.toHaveBeenCalled();
  });

  it.each([
    ['/admin/products', 'create'], ['/admin/products/20', 'update'],
  ])('active=true sigue permitido sin delete:any: %s', async (path, action) => {
    permissions([`products:${action}:any`]);
    await asAdmin('post', path).type('form').send(form).expect(302);
    expect(spies[action]).toHaveBeenCalled();
  });

  it.each([
    ['/admin/products', 'create'], ['/admin/products/20', 'update'],
  ])('active=false se guarda con el permiso de la acción y delete:any: %s', async (path, action) => {
    permissions([`products:${action}:any`, 'products:delete:any']);
    await asAdmin('post', path).type('form').send({ ...form, active: 'false' }).expect(302);
    const data = spies[action].mock.calls[0].at(-1);
    expect(data.active).toBe(false);
  });

  it.each(['/admin/products', '/admin/products/20'])('campos vacíos producen 400 y errores por campo: %s', async path => {
    const res = await asAdmin('post', path + '?lang=en').type('form').send({ name: '', description: '', brand: '', price: '', category_id: '' }).expect(400);
    for (const key of ['invalidName', 'invalidDescription', 'invalidBrand', 'invalidPrice', 'invalidCategory']) expect(res.text).toContain(en.admin.products[key]);
    expect(spies.create).not.toHaveBeenCalled();
    expect(spies.update).not.toHaveBeenCalled();
  });

  it.each([
    ['name', 'x'.repeat(151), 'invalidName'], ['brand', 'x'.repeat(101), 'invalidBrand'],
    ['category_id', 'x'.repeat(101), 'invalidCategory'], ['price', '-1', 'invalidPrice'],
    ['price', 'no-numero', 'invalidPrice'], ['price', '100000000', 'invalidPrice'],
    ['active', 'invalid', 'invalidStatus'], ['description', ' ', 'invalidDescription'],
  ])('rechaza %s fuera de límites y conserva el formulario', async (field, value, key) => {
    const res = await asAdmin('post', '/admin/products').type('form').send({ ...form, [field]: value }).expect(400);
    expect(res.text).toContain(es.admin.products[key]);
    expect(spies.create).not.toHaveBeenCalled();
  });

  it('conserva los valores capturados y escapa contenido cuando falla la validación', async () => {
    const res = await asAdmin('post', '/admin/products/20').type('form').send({ ...form, name: '<b>Runner</b>', price: '-5', active: 'false' }).expect(400);
    expect(res.text).toContain('value="&lt;b&gt;Runner&lt;/b&gt;"');
    expect(res.text).toContain('value="-5"');
    expect(res.text).toContain('value="false" selected');
    expect(res.text).toContain('method="post" action="/admin/products/20"');
  });

  it.each([
    ['/admin/products', 'create', 'created'], ['/admin/products/20', 'update', 'updated'],
    ['/admin/products/20/delete', 'deactivate', 'deactivated'],
  ])('POST válido aplica PRG con confirmación una sola vez: %s', async (path, method, key) => {
    const agent = request.agent(app);
    const res = await agent.post(path).set('Cookie', cookie()).type('form').send({ ...form, id: 999, password_hash: 'ignore' }).expect(302);
    expect(res.headers.location).toBe('/admin/products');
    if (method === 'create') expect(spies.create).toHaveBeenCalledWith({ ...form, price: 1999.5, active: true });
    if (method === 'update') expect(spies.update).toHaveBeenCalledWith('20', { ...form, price: 1999.5, active: true });
    if (method === 'deactivate') expect(spies.deactivate).toHaveBeenCalledWith('20');
    const first = await agent.get('/admin/products').set('Cookie', cookie()).expect(200);
    expect(first.text).toContain(es.admin.products[key]);
    const again = await agent.get('/admin/products').set('Cookie', cookie()).expect(200);
    expect(again.text).not.toContain(es.admin.products[key]);
  });

  it('editar permite reactivar y crear acepta precio cero', async () => {
    await asAdmin('post', '/admin/products/20').type('form').send({ ...form, active: 'true' }).expect(302);
    expect(spies.update.mock.calls[0][1].active).toBe(true);
    await asAdmin('post', '/admin/products').type('form').send({ ...form, price: '0' }).expect(302);
    expect(spies.create.mock.calls[0][0].price).toBe(0);
  });

  it('un error esperado del servicio vuelve al formulario y uno inesperado muestra 500', async () => {
    spies.create.mockRejectedValue(createError(400, { messageKey: 'products.invalidBody' }));
    const res = await asAdmin('post', '/admin/products').type('form').send(form).expect(400);
    expect(res.text).toContain(es.products.invalidBody);
    spies.listAll.mockRejectedValue(new Error('privateDatabaseDetail'));
    const failure = await asAdmin('get', '/admin/products').expect(500);
    expect(failure.text).toContain(es.errors.internal);
    expect(failure.text).not.toContain('privateDatabaseDetail');
  });

  it('el servicio real de desactivación conserva las relaciones y no borra físicamente', async () => {
    spies.deactivate.mockRestore();
    const update = jest.fn().mockResolvedValue(undefined);
    const destroy = jest.fn();
    Product.findByPk.mockResolvedValue({ ...product, variants: [{ id: 1 }], update, destroy });
    await asAdmin('post', '/admin/products/20/delete').expect(302);
    expect(update).toHaveBeenCalledWith({ active: false });
    expect(destroy).not.toHaveBeenCalled();
  });
});
