const inventoryService = require('../../services/inventory.service');
const { fieldErrors, hasErrors } = require('../../utils/validation');

function renderList(req, res, { items, variantId = null, values = null, errors = {}, status = 200 }) {
  return res.status(status).render('admin/inventory/list', {
    title: req.__('admin.inventory.title'),
    description: req.__('admin.inventory.description'),
    items, variantId: variantId === null ? null : String(variantId), values, errors,
  });
}

async function list(req, res, next) {
  try {
    return renderList(req, res, { items: await inventoryService.list() });
  } catch (error) { return next(error); }
}

async function update(req, res, next) {
  const values = {
    stock: typeof req.body?.stock === 'string' ? req.body.stock : '',
    reserved: typeof req.body?.reserved === 'string' ? req.body.reserved : '',
  };
  const errors = fieldErrors(req);
  if (!hasErrors(errors) && Number(values.reserved) > Number(values.stock)) {
    errors.reserved = req.__('admin.inventory.excessReserved');
  }

  try {
    const items = await inventoryService.list();
    if (hasErrors(errors)) {
      return renderList(req, res, { items, variantId: req.params.variantId, values, errors, status: 400 });
    }

    await inventoryService.update(req.params.variantId, {
      stock: Number(values.stock), reserved: Number(values.reserved),
    });
    res.flash('success', 'admin.inventory.updated');
    return res.redirect('/admin/inventory');
  } catch (error) {
    if (error.status === 400) {
      // El servicio usa los mensajes de la API; el panel muestra los suyos, sin nombres de columnas.
      const excess = error.messageKey === 'inventory.excessReserved';
      const field = excess ? 'reserved' : 'stock';
      return renderList(req, res, {
        items: await inventoryService.list(), variantId: req.params.variantId, values,
        errors: { [field]: req.__(excess ? 'admin.inventory.excessReserved' : 'admin.inventory.invalidQuantity') }, status: 400,
      });
    }
    return next(error);
  }
}

module.exports = { list, update };
