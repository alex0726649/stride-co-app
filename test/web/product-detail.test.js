// F3 · Detalle de producto (S3-06). Las pruebas de la vista simulan el servicio con
// jest.spyOn; las del final usan el servicio real con los modelos simulados por test/setup.js.
// Ninguna toca la base de datos.
const request = require('supertest');
const { jest: mock } = require('@jest/globals');
const app = require('../../app');
const productService = require('../../services/product.service');
const serviceError = require('../../services/service-error');
const { metaDescription } = require('../../controllers/web/store');
const { Product } = require('../../models/relationals');
const es = require('../../locales/es.json');
const en = require('../../locales/en.json');

const priceEs = value => new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(value);
const priceEn = value => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'MXN' }).format(value);
const fill = (text, ...values) => values.reduce((out, value) => out.replace('%s', value), text);

const zapatoVolador = {
  id: 7,
  name: 'Zapato Volador 3000',
  brand: 'Stride Co',
  category_id: 'Running',
  price: '1899.00',
  active: true,
  description: 'Ligereza y amortiguación para tus kilómetros diarios.',
  variants: [
    { id: 21, size: '28', color: 'Negro', active: true, available: 0 },
    { id: 20, size: '26', color: 'Negro', active: true, available: 18 },
    { id: 22, size: '27', color: 'Azul', active: true, available: 3 },
  ],
};

let findActiveById;

beforeEach(() => {
  findActiveById = mock.spyOn(productService, 'findActiveById').mockResolvedValue(zapatoVolador);
});

// Solo se restaura este espía: test/setup.js también usa spyOn sobre los modelos.
afterEach(() => findActiveById.mockRestore());

describe('GET /products/:id', () => {
  it('responde HTML generado en el servidor con el producto y sus variantes', async () => {
    const res = await request(app).get('/products/7?lang=es').expect(200);

    expect(findActiveById).toHaveBeenCalledWith('7');
    expect(res.headers['content-type']).toMatch(/text\/html/);
    expect(res.text).toMatch(/^<!DOCTYPE html>/);
    expect(res.text).toContain('<h1 class="fw-bold mt-2">Zapato Volador 3000</h1>');
    expect(res.text).toContain(priceEs(1899));
    expect(res.text).toContain('Ligereza y amortiguación para tus kilómetros diarios.');
    expect(res.text).toContain(fill(es.store.detail.sizeColor, '26', 'Negro'));
    expect(res.text).toContain(fill(es.store.detail.available, '18'));
    expect(res.text).toContain(fill(es.store.detail.available, '3'));
  });

  it('ordena las variantes por talla y marca agotado y pocas piezas', async () => {
    const res = await request(app).get('/products/7?lang=es').expect(200);

    const order = ['26', '27', '28'].map(size => res.text.indexOf(fill(es.store.detail.sizeColor, size, '')));
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(res.text).toContain(`>${es.common.status.soldOut}</span>`);
    expect(res.text).toContain(`>${es.common.status.low}</span>`);
    expect(res.text).not.toContain(es.store.detail.soldOut);
  });

  it('genera <title> y <meta description> a partir del producto', async () => {
    const res = await request(app).get('/products/7?lang=es').expect(200);

    expect(res.text).toContain('<title>Zapato Volador 3000 · Stride &amp; Co</title>');
    expect(res.text).toContain(
      '<meta name="description" content="Ligereza y amortiguación para tus kilómetros diarios.">'
    );
  });

  it('recorta descripciones largas para la meta descripción', () => {
    const long = `${'palabra '.repeat(40)}final`;
    const meta = metaDescription(long);

    expect(meta.length).toBeLessThanOrEqual(155);
    expect(meta.endsWith('…')).toBe(true);
    expect(meta).not.toMatch(/palab…$/);
    expect(metaDescription('  corta  \n descripción ')).toBe('corta descripción');
  });

  it('se muestra en inglés', async () => {
    const res = await request(app).get('/products/7?lang=en').expect(200);

    expect(res.text).toContain('lang="en"');
    expect(res.text).toContain(priceEn(1899));
    expect(res.text).toContain(fill(en.store.detail.sizeColor, '27', 'Azul'));
    expect(res.text).toContain(en.store.detail.back);
    expect(res.text).not.toContain(es.store.detail.back);
  });

  it('avisa cuando todas las variantes están agotadas', async () => {
    findActiveById.mockResolvedValue({
      ...zapatoVolador,
      variants: [{ id: 30, size: '25', color: 'Gris', active: true, available: 0 }],
    });
    const res = await request(app).get('/products/7?lang=es').expect(200);

    expect(res.text).toContain(es.store.detail.soldOut);
  });

  it('muestra un estado vacío si el producto no tiene variantes activas', async () => {
    findActiveById.mockResolvedValue({ ...zapatoVolador, variants: [] });
    const res = await request(app).get('/products/7?lang=es').expect(200);

    expect(res.text).toContain(es.store.detail.noVariants);
  });

  it('no ofrece agregar a la bolsa porque F4 no se implementa', async () => {
    const res = await request(app).get('/products/7?lang=es').expect(200);

    expect(res.text).not.toMatch(/bag-plus|\/cart\/items/);
    expect(res.text).not.toContain('<form method="post"');
  });

  it('escapa los datos del producto y no expone datos sensibles', async () => {
    findActiveById.mockResolvedValue({
      ...zapatoVolador,
      name: '<script>alert(1)</script>',
      password_hash: 'hash-secreto',
      salt_key: 'sal-secreta',
    });
    const res = await request(app).get('/products/7?lang=es').expect(200);

    expect(res.text).not.toContain('<script>alert(1)</script>');
    expect(res.text).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(res.text).not.toMatch(/password_hash|salt_key|hash-secreto|sal-secreta/);
  });

  it('responde 404 con la página de error si el servicio no encuentra el producto', async () => {
    findActiveById.mockRejectedValue(serviceError(404, 'products.notFound'));
    const res = await request(app).get('/products/999?lang=es').expect(404);

    expect(res.headers['content-type']).toMatch(/text\/html/);
    expect(res.text).toContain(es.errors.notFound);
  });

  it('responde 500 con la página de error si falla la consulta', async () => {
    findActiveById.mockRejectedValue(new Error('Falló la base'));
    const res = await request(app).get('/products/7?lang=en').expect(500);

    expect(res.headers['content-type']).toMatch(/text\/html/);
    expect(res.text).not.toContain('Falló la base');
  });
});

describe('GET /products/:id con el servicio real', () => {
  beforeEach(() => findActiveById.mockRestore());

  it('responde 404 si el id no es un entero, sin consultar la base', async () => {
    for (const id of ['abc', '0', '1.5', '-3', '2147483648']) {
      const res = await request(app).get(`/products/${id}`).expect(404);
      expect(res.headers['content-type']).toMatch(/text\/html/);
    }
    expect(Product.findByPk).not.toHaveBeenCalled();
  });

  it('responde 404 si el producto no existe', async () => {
    Product.findByPk.mockResolvedValue(null);
    await request(app).get('/products/999').expect(404);
  });

  it('responde 404 si el producto está inactivo', async () => {
    Product.findByPk.mockResolvedValue({ ...zapatoVolador, active: false, variants: [] });
    await request(app).get('/products/7').expect(404);
  });

  it('calcula disponible = stock − reserved en el servicio y omite variantes inactivas', async () => {
    Product.findByPk.mockResolvedValue({
      ...zapatoVolador,
      variants: [
        { id: 20, size: '26', color: 'Negro', active: true, inventory: { stock: 20, reserved: 2 } },
        { id: 23, size: '29', color: 'Verde', active: false, inventory: { stock: 9, reserved: 0 } },
        { id: 24, size: '30', color: 'Rojo', active: true, inventory: null },
      ],
    });
    const res = await request(app).get('/products/7?lang=es').expect(200);

    expect(res.text).toContain(fill(es.store.detail.available, '18'));
    expect(res.text).not.toContain(fill(es.store.detail.sizeColor, '29', 'Verde'));
    expect(res.text).toContain(fill(es.store.detail.sizeColor, '30', 'Rojo'));
    expect(res.text).toContain(fill(es.store.detail.available, '0'));
  });
});
