const request = require('supertest');
const jwt = require('jsonwebtoken');
const config = require('config');
const createError = require('http-errors');
const app = require('../../app');
const inventoryService = require('../../services/inventory.service');
const { User, Role } = require('../../models/relationals');
const es = require('../../locales/es.json');
const en = require('../../locales/en.json');

const user = { id: 7, active: true, role_id: 1, first_name: 'Ana', last_name: 'Demo', email: 'ana@example.com' };
const inventory = [
  { id: 3, variant_id: 20, stock: 10, reserved: 2, available: 8, variant: { id: 20, sku: 'STRIDE-20', size: '26', color: 'Negro', product: { name: 'Runner Uno' } } },
  { id: 4, variant_id: 21, stock: 4, reserved: 4, available: 0, variant: { id: 21, sku: 'STRIDE-21', size: '27', color: 'Azul', product: { name: 'Runner Dos' } } },
];
let spies;

function cookie() {
  return `access_token=${jwt.sign({ sub: '7' }, config.get('jwt.secret'), {
    issuer: config.get('jwt.issuer'), audience: config.get('jwt.audience'), expiresIn: '15m',
  })}`;
}

function asUser(method, path) {
  return request(app)[method](path).set('Cookie', cookie());
}

function permissions(keys) {
  Role.findByPk.mockResolvedValue({ name: 'renamed-role', permissions: keys.map(key => ({ key })) });
}

beforeEach(() => {
  User.findByPk.mockResolvedValue(user);
  permissions(['inventory:read:any', 'inventory:update:any']);
  spies = {
    list: jest.spyOn(inventoryService, 'list').mockResolvedValue(inventory),
    update: jest.spyOn(inventoryService, 'update').mockResolvedValue(inventory[0]),
  };
});

afterEach(() => { for (const spy of Object.values(spies)) spy.mockRestore(); });

describe('acceso RBAC al inventario SSR', () => {
  it('sin sesión redirige a login y no consulta ni actualiza', async () => {
    const get = await request(app).get('/admin/inventory').expect(302);
    expect(get.headers.location).toBe(`/login?next=${encodeURIComponent('/admin/inventory')}`);
    const post = await request(app).post('/admin/inventory/20').type('form').send({ stock: '10', reserved: '2' }).expect(302);
    expect(post.headers.location).toBe(`/login?next=${encodeURIComponent('/')}`);
    expect(spies.list).not.toHaveBeenCalled();
    expect(spies.update).not.toHaveBeenCalled();
  });

  it('user sin inventory:read:any recibe 403', async () => {
    permissions([]);
    const res = await asUser('get', '/admin/inventory').expect(403).expect('Content-Type', /html/);
    expect(res.text).toContain(es.pages.errors.forbidden.title);
    expect(spies.list).not.toHaveBeenCalled();
  });

  it('sales puede ver la tabla, pero no ve formularios ni puede enviar ajustes', async () => {
    permissions(['inventory:read:any']);
    const res = await asUser('get', '/admin/inventory').expect(200);
    expect(res.text).toContain('Runner Uno');
    expect(res.text).not.toContain('method="post" action="/admin/inventory/20"');
    await asUser('post', '/admin/inventory/20').type('form').send({ stock: '12', reserved: '1' }).expect(403);
    expect(spies.update).not.toHaveBeenCalled();
  });

  it('admin puede consultar y ajustar, con permisos exigidos en cada ruta', async () => {
    const page = await asUser('get', '/admin/inventory').expect(200);
    expect(page.text).toContain('method="post" action="/admin/inventory/20"');
    permissions(['inventory:update:any']);
    await asUser('get', '/admin/inventory').expect(403);
    expect(spies.list).toHaveBeenCalledTimes(1);
  });

  it.each([['es', es], ['en', en]])('lista datos, metadatos y agotados en %s', async (lang, catalog) => {
    const res = await asUser('get', `/admin/inventory?lang=${lang}`).expect(200).expect('Content-Type', /html/);
    expect(res.text).toContain(`<html lang="${lang}">`);
    expect(res.text).toContain(catalog.admin.inventory.title);
    expect(res.text).toContain('<meta name="description"');
    for (const value of ['STRIDE-20', 'Runner Uno', '26', 'Negro', '10', '2', '8']) expect(res.text).toContain(value);
    expect(res.text).toContain(catalog.common.status.soldOut);
    expect(spies.list).toHaveBeenCalledWith();
  });

  it('muestra una tabla vacía traducida', async () => {
    spies.list.mockResolvedValue([]);
    const res = await asUser('get', '/admin/inventory?lang=en').expect(200);
    expect(res.text).toContain(en.admin.inventory.empty);
  });

  it.each(['abc', '0', '-1', '1.5', '2147483648'])('ID de variante inválido da 404 sin consultar servicio: %s', async id => {
    await asUser('post', `/admin/inventory/${id}`).type('form').send({ stock: '2', reserved: '1' }).expect(404);
    expect(spies.list).not.toHaveBeenCalled();
    expect(spies.update).not.toHaveBeenCalled();
  });
});

describe('ajuste de inventario y validación', () => {
  it.each([
    [{ stock: '-1', reserved: '0' }, 'invalidQuantity'],
    [{ stock: '1.5', reserved: '0' }, 'invalidQuantity'],
    [{ stock: '2147483648', reserved: '0' }, 'invalidQuantity'],
    [{ stock: '5', reserved: '6' }, 'excessReserved'],
  ])('rechaza cantidades inválidas y conserva sus valores: %j', async (values, key) => {
    const res = await asUser('post', '/admin/inventory/20?lang=es').type('form').send(values).expect(400);
    expect(res.text).toContain(es.admin.inventory[key]);
    expect(res.text).not.toContain(es.inventory[key]);
    expect(res.text).toContain(`value="${values.stock}"`);
    expect(res.text).toContain(`value="${values.reserved}"`);
    expect(spies.update).not.toHaveBeenCalled();
  });

  it('exige ambos campos', async () => {
    const res = await asUser('post', '/admin/inventory/20').type('form').send({ stock: '3' }).expect(400);
    expect(res.text).toContain(es.admin.inventory.invalidQuantity);
    expect(spies.update).not.toHaveBeenCalled();
  });

  it('una cantidad válida aplica PRG y muestra una sola confirmación', async () => {
    const agent = request.agent(app);
    const post = await agent.post('/admin/inventory/20').set('Cookie', cookie()).type('form')
      .send({ stock: '15', reserved: '4', id: '999', active: 'false' }).expect(302);
    expect(post.headers.location).toBe('/admin/inventory');
    expect(spies.update).toHaveBeenCalledWith('20', { stock: 15, reserved: 4 });
    const first = await agent.get('/admin/inventory').set('Cookie', cookie()).expect(200);
    expect(first.text).toContain(es.admin.inventory.updated);
    const again = await agent.get('/admin/inventory').set('Cookie', cookie()).expect(200);
    expect(again.text).not.toContain(es.admin.inventory.updated);
  });

  it('variante sin inventario responde 404', async () => {
    spies.update.mockRejectedValue(createError(404));
    const res = await asUser('post', '/admin/inventory/999').type('form')
      .send({ stock: '4', reserved: '2' }).expect(404).expect('Content-Type', /html/);
    expect(res.text).toContain(es.pages.errors.notFound.title);
  });

  it('servicio valida también la relación entre cantidades', async () => {
    spies.update.mockRejectedValue(createError(400, { messageKey: 'inventory.excessReserved' }));
    const res = await asUser('post', '/admin/inventory/20').type('form')
      .send({ stock: '5', reserved: '4' }).expect(400);
    expect(res.text).toContain(es.admin.inventory.excessReserved);
  });

  it('muestra los errores del panel en inglés', async () => {
    const res = await asUser('post', '/admin/inventory/20?lang=en').type('form')
      .send({ stock: '5', reserved: '6' }).expect(400);
    expect(res.text).toContain(en.admin.inventory.excessReserved);
  });
});
