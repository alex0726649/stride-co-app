const productService = require('../../services/product.service');
const createError = require('http-errors');
const { fieldErrors, hasErrors } = require('../../utils/validation');

const FIELDS = ['name', 'description', 'brand', 'category_id', 'price', 'active'];

function submittedValues(body) {
  return Object.fromEntries(FIELDS.map(field => [field, typeof body?.[field] === 'string' ? body[field] : '']));
}

function productData(values) {
  return { ...values, price: Number(values.price), active: values.active !== 'false' };
}

function renderForm(req, res, { id = null, values, errors = {}, status = 200 }) {
  const editing = id !== null;
  return res.status(status).render('admin/products/form', {
    title: req.__(editing ? 'admin.products.editTitle' : 'admin.products.newTitle'),
    description: editing ? req.__('admin.products.editDescription', values.name) : req.__('admin.products.newDescription'),
    values, errors, editing,
    formAction: editing ? `/admin/products/${id}` : '/admin/products',
  });
}

// GET /admin: redirige a la primera seccion permitida segun los permisos de la BD.
// Si el rol no puede ver ninguna, 403. No muestra datos: cada destino tiene su authorize.
function index(req, res, next) {
  const section = req.app.locals.adminSections
    .find(item => res.locals.can(item.resource, item.action, 'any'));
  if (!section) return next(createError(403));
  return res.redirect(section.href);
}

async function list(req, res, next) {
  try {
    const products = await productService.listAll();
    return res.render('admin/products/list', {
      title: req.__('admin.products.title'), description: req.__('admin.products.description'), products,
    });
  } catch (error) { return next(error); }
}

function newProduct(req, res) {
  return renderForm(req, res, { values: { name: '', description: '', brand: '', category_id: '', price: '', active: 'true' } });
}

async function edit(req, res, next) {
  try {
    const product = await productService.findById(req.params.id, { includeVariants: false });
    const values = Object.fromEntries(FIELDS.map(field => [field, String(product[field] ?? '')]));
    return renderForm(req, res, { id: req.params.id, values });
  } catch (error) { return next(error); }
}

function save(editing) {
  return async (req, res, next) => {
    const values = submittedValues(req.body);
    const id = editing ? req.params.id : null;
    const errors = fieldErrors(req);
    if (hasErrors(errors)) return renderForm(req, res, { id, values, errors, status: 400 });
    if (values.active === 'false' && !res.locals.can('products', 'delete', 'any')) {
      return next(createError(403));
    }
    try {
      if (editing) await productService.update(id, productData(values));
      else await productService.create(productData(values));
      res.flash('success', editing ? 'admin.products.updated' : 'admin.products.created');
      return res.redirect('/admin/products');
    } catch (error) {
      if (error.status === 400) {
        return renderForm(req, res, { id, values, errors: { form: req.__(error.messageKey || 'products.invalidBody') }, status: 400 });
      }
      return next(error);
    }
  };
}

async function deactivate(req, res, next) {
  try {
    await productService.deactivate(req.params.id);
    res.flash('success', 'admin.products.deactivated');
    return res.redirect('/admin/products');
  } catch (error) { return next(error); }
}

module.exports = { index, list, newProduct, edit, create: save(false), update: save(true), deactivate };
