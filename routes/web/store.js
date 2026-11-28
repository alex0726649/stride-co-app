const express = require('express');
const controller = require('../../controllers/web/store');
const router = express.Router();

// F2 · Inicio y catálogo (rutas públicas de la tienda).
router.get('/', controller.home);
router.get('/products', controller.catalog);

module.exports = router;
