const productService = require('../../services/product.service');

const MAX_QUERY_LENGTH = 100;

// Solo se aceptan textos simples: ?q[]=x o ?q[a]=x se tratan como vacíos.
function textParam(value) {
  return typeof value === 'string' ? value.trim().slice(0, MAX_QUERY_LENGTH) : '';
}

// GET /  ->  portada con los productos destacados.
async function home(req, res, next) {
  try {
    const featured = await productService.listFeatured();
    res.render('store/home', {
      title: `${req.__('store.home.title')} · ${req.__('site.name')}`,
      description: req.__('store.home.description'),
      featured,
    });
  } catch (error) {
    next(error);
  }
}

// GET /products?q=&category=&page=  ->  catálogo con búsqueda, filtro y paginación.
// El servicio normaliza la página (inválida o fuera de rango) y solo devuelve productos activos.
async function catalog(req, res, next) {
  try {
    const q = textParam(req.query.q);
    const category = textParam(req.query.category);
    const page = textParam(req.query.page);

    const [result, categories] = await Promise.all([
      productService.listActive({ q, category, page }),
      productService.listCategories(),
    ]);

    let heading = req.__('store.catalog.title');
    let description = req.__('store.catalog.description');
    if (q) {
      heading = req.__('store.catalog.searchTitle', q);
      description = req.__('store.catalog.searchDescription', q);
    } else if (category) {
      heading = category;
      description = req.__('store.catalog.categoryDescription', category);
    }

    res.render('store/catalog', {
      title: `${heading} · ${req.__('site.name')}`,
      description,
      heading,
      q,
      category,
      categories,
      products: result.products,
      page: result.page,
      totalPages: result.totalPages,
      total: result.total,
      basePath: '/products',
    });
  } catch (error) {
    next(error);
  }
}

module.exports = { home, catalog };
