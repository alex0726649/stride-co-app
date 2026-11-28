// F2 · Inicio y catálogo (S3-05). El servicio de productos se simula con jest.spyOn:
// estas pruebas no tocan la base de datos.
const request = require('supertest');
const { jest: mock } = require('@jest/globals');
const app = require('../../app');
const productService = require('../../services/product.service');
const { Product } = require('../../models/relationals');
const es = require('../../locales/es.json');
const en = require('../../locales/en.json');

const runner = {
  id: 1, name: 'Stride Runner X', brand: 'Stride-Co', price: '1899.00', category_id: 'Running', active: true,
  description: 'Ligereza y amortiguación.', password_hash: 'private-hash', salt_key: 'private-salt',
};
const velocity = { id: 3, name: 'Velocity Pro', brand: 'Stride-Co', price: '2199.00', category_id: 'Training', active: true };

const priceEs = value => new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(value);
const priceEn = value => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'MXN' }).format(value);

let listActive;
let listCategories;
let listFeatured;

beforeEach(() => {
  listActive = mock.spyOn(productService, 'listActive')
    .mockResolvedValue({ products: [runner, velocity], page: 1, totalPages: 1, total: 2 });
  listCategories = mock.spyOn(productService, 'listCategories').mockResolvedValue(['Running', 'Training', 'Urbanos']);
  listFeatured = mock.spyOn(productService, 'listFeatured').mockResolvedValue([runner, velocity]);
});

// Solo se restauran estos espías: test/setup.js también usa spyOn sobre los modelos
// y restoreAllMocks desharía esa barrera contra la base real.
function restoreServiceSpies() {
  for (const spy of [listActive, listCategories, listFeatured]) spy.mockRestore();
}

afterEach(restoreServiceSpies);

describe('GET / (portada)', () => {
  it('responde HTML con los destacados del servicio', async () => {
    const res = await request(app).get('/?lang=es').expect(200);
    expect(res.headers['content-type']).toMatch(/html/);
    expect(listFeatured).toHaveBeenCalledTimes(1);
    expect(res.text).toContain(`<title>${es.store.home.title} · Stride &amp; Co</title>`);
    expect(res.text).toContain(`<meta name="description" content="${es.store.home.description}">`);
    expect(res.text).toContain(es.store.home.featuredTitle);
    expect(res.text).toContain('Stride Runner X');
    expect(res.text).toContain('href="/products/1"');
    expect(res.text).toContain(priceEs(1899));
    expect(res.text).toContain('href="/products"');
  });

  it('muestra un estado vacío si no hay destacados', async () => {
    listFeatured.mockResolvedValue([]);
    const res = await request(app).get('/').expect(200);
    expect(res.text).toContain(es.store.home.empty);
  });

  it('responde 500 con la página de error si falla el servicio', async () => {
    listFeatured.mockRejectedValue(new Error('Falló la consulta'));
    const res = await request(app).get('/?lang=en').expect(500);
    expect(res.headers['content-type']).toMatch(/html/);
    expect(res.text).toContain(en.errors.internal);
    expect(res.text).not.toContain('Falló la consulta');
  });
});

describe('GET /products (catálogo)', () => {
  it('responde HTML con los productos, su precio y el enlace al detalle', async () => {
    const res = await request(app).get('/products').expect(200);
    expect(res.headers['content-type']).toMatch(/html/);
    expect(res.text).toContain(`<title>${es.store.catalog.title} · Stride &amp; Co</title>`);
    expect(res.text).toContain('Stride Runner X');
    expect(res.text).toContain('Velocity Pro');
    expect(res.text).toContain(priceEs(2199));
    expect(res.text).toContain('href="/products/3"');
    expect(res.text).toContain('<form class="d-flex gap-2 flex-wrap" method="get" action="/products" role="search">');
  });

  it('pasa q, category y page al servicio', async () => {
    await request(app).get('/products?q=%20runner%20&category=Running&page=2').expect(200);
    expect(listActive).toHaveBeenCalledWith({ q: 'runner', category: 'Running', page: '2' });
  });

  it('ignora parámetros que no son texto simple', async () => {
    await request(app).get('/products?q[]=a&category[x]=b&page[]=3').expect(200);
    expect(listActive).toHaveBeenCalledWith({ q: '', category: '', page: '' });
  });

  it('el título y la descripción reflejan la categoría', async () => {
    const res = await request(app).get('/products?category=Running').expect(200);
    expect(res.text).toContain('<title>Running · Stride &amp; Co</title>');
    expect(res.text).toContain(`content="${es.store.catalog.categoryDescription.replace('%s', 'Running').replace('&', '&amp;')}"`);
    expect(res.text).toContain('<option value="Running" selected>Running</option>');
    expect(res.text).toContain('<option value="Training">Training</option>');
  });

  it('el título refleja la búsqueda y la escapa', async () => {
    const res = await request(app).get('/products?q=%3Cscript%3E').expect(200);
    expect(res.text).toContain('&lt;script&gt;');
    expect(res.text).not.toContain('<script>alert');
    expect(res.text).not.toMatch(/value="<script>"/);
  });

  it('muestra el estado vacío traducido', async () => {
    listActive.mockResolvedValue({ products: [], page: 1, totalPages: 1, total: 0 });
    const res = await request(app).get('/products?q=nada').expect(200);
    expect(res.text).toContain(es.store.catalog.empty);
    expect(res.text).toContain(es.store.catalog.clear);
  });

  it('los enlaces de paginación conservan q y category', async () => {
    listActive.mockResolvedValue({ products: [runner], page: 2, totalPages: 3, total: 30 });
    const res = await request(app).get('/products?q=run&category=Running&page=2').expect(200);
    expect(res.text).toContain('href="/products?q=run&amp;category=Running"');
    expect(res.text).toContain('href="/products?q=run&amp;category=Running&amp;page=3"');
    expect(res.text).toContain('<span class="page-link" aria-current="page">2</span>');
  });

  it('no muestra campos sensibles aunque el servicio los devuelva', async () => {
    const res = await request(app).get('/products').expect(200);
    expect(res.text).not.toContain('password_hash');
    expect(res.text).not.toContain('private-hash');
    expect(res.text).not.toContain('salt_key');
  });

  it.each([['es', es, priceEs], ['en', en, priceEn]])('se muestra en %s', async (locale, catalog, price) => {
    const res = await request(app).get(`/products?lang=${locale}`).expect(200);
    expect(res.text).toContain(`<html lang="${locale}">`);
    expect(res.text).toContain(catalog.store.catalog.title);
    expect(res.text).toContain(catalog.store.catalog.searchPlaceholder);
    expect(res.text).toContain(catalog.store.card.details);
    expect(res.text).toContain(price(1899));
  });

  it('responde 500 con la página de error si falla el servicio', async () => {
    listActive.mockRejectedValue(new Error('Falló la consulta'));
    const res = await request(app).get('/products').expect(500);
    expect(res.text).toContain(es.errors.internal);
  });
});

describe('productService.listActive', () => {
  beforeEach(restoreServiceSpies);

  it('solo consulta productos activos, 12 por página y busca sin distinguir mayúsculas', async () => {
    Product.count.mockResolvedValue(30);
    Product.findAll.mockResolvedValue([]);
    const result = await productService.listActive({ q: 'run_50%', category: 'Running', page: '2' });
    const options = Product.findAll.mock.calls[0][0];
    expect(options.where.active).toBe(true);
    expect(options.where.category_id).toBe('Running');
    expect(options.limit).toBe(12);
    expect(options.offset).toBe(12);
    const [byName] = Object.getOwnPropertySymbols(options.where).map(symbol => options.where[symbol])[0];
    const [term] = Object.getOwnPropertySymbols(byName.name).map(symbol => byName.name[symbol]);
    expect(term).toBe('%run\\_50\\%%');
    expect(result).toEqual({ products: [], page: 2, totalPages: 3, total: 30 });
  });

  it.each([['abc', 1], ['0', 1], ['-3', 1], ['99', 3], ['', 1]])('normaliza page=%s a %s', async (page, expected) => {
    Product.count.mockResolvedValue(30);
    Product.findAll.mockResolvedValue([]);
    const result = await productService.listActive({ page });
    expect(result.page).toBe(expected);
  });

  it('listFeatured devuelve los primeros productos activos', async () => {
    Product.findAll.mockResolvedValue([runner]);
    await expect(productService.listFeatured()).resolves.toEqual([runner]);
    expect(Product.findAll).toHaveBeenCalledWith({ where: { active: true }, order: [['id', 'ASC']], limit: 4 });
  });
});
