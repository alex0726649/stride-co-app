const express = require('express');
const createError = require('http-errors');
const { body } = require('express-validator');
const { authenticate } = require('../../middlewares/authenticate');
const { authorize } = require('../../middlewares/authorize');
const controller = require('../../controllers/web/admin-products');
const inventoryController = require('../../controllers/web/admin-inventory');
const router = express.Router();

function validProductId(req, _res, next) {
  if (!/^[1-9]\d*$/.test(req.params.id) || Number(req.params.id) > 2147483647) return next(createError(404));
  return next();
}

const validateProduct = [
  body('name').isString().withMessage('admin.products.invalidName').bail().trim()
    .isLength({ min: 1, max: 150 }).withMessage('admin.products.invalidName'),
  body('description').isString().withMessage('admin.products.invalidDescription').bail().trim()
    .notEmpty().withMessage('admin.products.invalidDescription'),
  body('brand').isString().withMessage('admin.products.invalidBrand').bail().trim()
    .isLength({ min: 1, max: 100 }).withMessage('admin.products.invalidBrand'),
  body('category_id').isString().withMessage('admin.products.invalidCategory').bail().trim()
    .isLength({ min: 1, max: 100 }).withMessage('admin.products.invalidCategory'),
  body('price').isString().withMessage('admin.products.invalidPrice').bail().trim()
    .isFloat({ min: 0, max: 99999999.99 }).withMessage('admin.products.invalidPrice'),
  body('active').optional().isString().withMessage('admin.products.invalidStatus').bail()
    .isIn(['true', 'false']).withMessage('admin.products.invalidStatus'),
];

const validateInventory = [
  body('stock').isString().withMessage('inventory.invalidQuantity').bail().trim()
    .isInt({ min: 0, max: 2147483647 }).withMessage('inventory.invalidQuantity'),
  body('reserved').isString().withMessage('inventory.invalidQuantity').bail().trim()
    .isInt({ min: 0, max: 2147483647 }).withMessage('inventory.invalidQuantity'),
];

function validVariantId(req, _res, next) {
  if (!/^[1-9]\d*$/.test(req.params.variantId) || Number(req.params.variantId) > 2147483647) return next(createError(404));
  return next();
}

// Decisiones 2 y 3: /admin redirige al listado, protegido con products:update:any.
router.get('/admin', authenticate, authorize('products', 'update', 'any'), controller.index);
router.get('/admin/products', authenticate, authorize('products', 'update', 'any'), controller.list);
router.get('/admin/products/new', authenticate, authorize('products', 'create', 'any'), controller.newProduct);
router.post('/admin/products', authenticate, authorize('products', 'create', 'any'), validateProduct, controller.create);
router.get('/admin/products/:id/edit', authenticate, authorize('products', 'update', 'any'), validProductId, controller.edit);
router.post('/admin/products/:id', authenticate, authorize('products', 'update', 'any'), validProductId, validateProduct, controller.update);
router.post('/admin/products/:id/delete', authenticate, authorize('products', 'delete', 'any'), validProductId, controller.deactivate);
router.get('/admin/inventory', authenticate, authorize('inventory', 'read', 'any'), inventoryController.list);
router.post('/admin/inventory/:variantId', authenticate, authorize('inventory', 'update', 'any'), validVariantId, validateInventory, inventoryController.update);

module.exports = router;
