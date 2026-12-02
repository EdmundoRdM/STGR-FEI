const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const authMiddleware = require('../middlewares/authMiddleware');
const { loginLimiter } = require('../middlewares/rateLimitMiddleware');
const { validarLoginBody } = require('../middlewares/validationMiddleware');

/**
 * @swagger
 * tags:
 *   name: Autenticación
 *   description: Gestión de inicio de sesión y credenciales de usuarios
 */

/**
 * @swagger
 * /api/auth/login:
 *   post:
 *     summary: Iniciar sesión en el sistema SGTR-FEI
 *     tags: [Autenticación]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [correo, contrasenia]
 *             properties:
 *               correo:
 *                 type: string
 *                 example: 'profesor@uv.mx'
 *               contrasenia:
 *                 type: string
 *                 example: 'Password123!'
 *               password:
 *                 type: string
 *                 description: Alias opcional de contrasenia
 *     responses:
 *       200:
 *         description: Autenticación exitosa (retorna token JWT y cookie HttpOnly)
 *       401:
 *         description: Credenciales incorrectas
 *       429:
 *         description: Demasiados intentos de inicio de sesión
 */
router.post('/login', loginLimiter, validarLoginBody, authController.login);

/**
 * @swagger
 * /api/auth/logout:
 *   post:
 *     summary: Cerrar sesión y limpiar la cookie de autenticación
 *     tags: [Autenticación]
 *     responses:
 *       200:
 *         description: Sesión cerrada exitosamente
 */
router.post('/logout', authController.logout);

/**
 * @swagger
 * /api/auth/me:
 *   get:
 *     summary: Obtener el perfil del usuario autenticado desde el token JWT
 *     tags: [Autenticación]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Datos del usuario autenticado
 *       401:
 *         description: No autorizado
 */
router.get('/me', authMiddleware, authController.me);

module.exports = router;
