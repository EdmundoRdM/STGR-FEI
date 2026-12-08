const express = require('express');
const router = express.Router();
const historialController = require('../controllers/historialController');
const authMiddleware = require('../middlewares/authMiddleware');

router.use(authMiddleware);

router.get('/filtros', historialController.obtenerFiltros);
router.get('/', historialController.listarHistorial);

module.exports = router;
