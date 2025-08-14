const Joi = require('joi');

// Validador genérico
const validate = (schema) => {
  return (req, res, next) => {
    const { error } = schema.validate(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        message: 'Datos inválidos',
        errors: error.details.map(detail => detail.message)
      });
    }
    next();
  };
};

// Esquemas de validación
const schemas = {
  // Login
  login: Joi.object({
    usuario: Joi.string().alphanum().min(3).max(30).required(),
    contrasena: Joi.string().min(3).required()
  }),

  // Usuario
  usuario: Joi.object({
    usuario: Joi.string().alphanum().min(3).max(50).required(),
    contrasena: Joi.string().min(3).required(),
    rol: Joi.string().valid('admin', 'empleado', 'visitante').default('empleado')
  }),

  usuarioUpdate: Joi.object({
    contrasena: Joi.string().min(3).optional(),
    rol: Joi.string().valid('admin', 'empleado', 'visitante').optional(),
    activo: Joi.boolean().optional()
  }),

  // Categoría
  categoria: Joi.object({
    nombre: Joi.string().min(1).max(100).required(),
    descripcion: Joi.string().max(500).optional().allow('')
  }),

  // Producto
  producto: Joi.object({
    id: Joi.string().max(50).optional(),
    nombre: Joi.string().min(1).max(200).required(),
    categoria_id: Joi.number().integer().positive().required(),
    precio: Joi.number().precision(2).min(0).required(),
    stock: Joi.number().integer().min(0).required(),
    stock_minimo: Joi.number().integer().min(0).default(5),
    fecha_caducidad: Joi.date().allow(null).optional(),
    codigo_barras: Joi.string().max(100).optional().allow('')
  }),

  productoUpdate: Joi.object({
    nombre: Joi.string().min(1).max(200).optional(),
    categoria_id: Joi.number().integer().positive().optional(),
    precio: Joi.number().precision(2).min(0).optional(),
    stock: Joi.number().integer().min(0).optional(),
    stock_minimo: Joi.number().integer().min(0).optional(),
    fecha_caducidad: Joi.date().allow(null).optional(),
    codigo_barras: Joi.string().max(100).optional().allow(''),
    activo: Joi.boolean().optional()
  }),

  // Cliente
  cliente: Joi.object({
    nombre: Joi.string().min(1).max(200).required(),
    correo: Joi.string().email().max(100).optional().allow(''),
    telefono: Joi.string().max(20).optional().allow(''),
    cedula: Joi.string().max(20).required(),
    direccion: Joi.string().max(500).optional().allow('')
  }),

  // Venta
  venta: Joi.object({
    cliente_nombre: Joi.string().min(1).max(200).required(),
    cliente_cedula: Joi.string().max(20).required(),
    items: Joi.array().items(
      Joi.object({
        producto_id: Joi.string().required(),
        cantidad: Joi.number().integer().positive().required(),
        precio_unitario: Joi.number().precision(2).positive().required()
      })
    ).min(1).required()
  }),

  // Ajuste de inventario
  ajusteInventario: Joi.object({
    producto_id: Joi.string().required(),
    nuevo_stock: Joi.number().integer().min(0).required(),
    motivo: Joi.string().max(200).required()
  })
};

module.exports = {
  validate,
  schemas
};