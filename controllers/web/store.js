const productService = require('../../services/product.service');

const MAX_QUERY_LENGTH = 100;
const LOW_STOCK = 5;
const META_LENGTH = 155;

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

// Recorta la descripcion para <meta name="description"> sin cortar a media palabra.
function metaDescription(text) {
  const clean = typeof text === 'string' ? text.replace(/\s+/g, ' ').trim() : '';
  if (clean.length <= META_LENGTH) return clean;
  const cut = clean.slice(0, META_LENGTH - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > 0 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}

function variantStatus(available) {
  if (available <= 0) return 'soldOut';
  return available <= LOW_STOCK ? 'low' : 'active';
}

// GET /products/:id  ->  detalle con variantes y disponibilidad.
// El servicio responde 404 si el id no es valido, el producto no existe o esta inactivo.
async function detail(req, res, next) {
  try {
    const product = await productService.findActiveById(req.params.id);
    const variants = [...product.variants]
      .sort((a, b) => String(a.size).localeCompare(String(b.size), undefined, { numeric: true })
        || String(a.color).localeCompare(String(b.color)))
      .map(variant => ({
        size: variant.size,
        color: variant.color,
        available: Math.max(0, variant.available),
        status: variantStatus(variant.available),
      }));

    res.render('store/detail', {
      title: `${product.name} · ${req.__('site.name')}`,
      description: metaDescription(product.description) || req.__('site.description'),
      product,
      variants,
      soldOut: variants.every(variant => variant.available <= 0),
    });
  } catch (error) {
    next(error);
  }
}

module.exports = { home, catalog, detail, metaDescription };
