const express = require('express');
const { query } = require('../config/database');
const { authenticateToken, requireStaff } = require('../middleware/auth');
const { validate, schemas } = require('../middleware/validation');

const router = express.Router();

// Obtener todos los clientes
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { busqueda, activos_solo } = req.query;
    
    let sql = 'SELECT * FROM clientes WHERE 1=1';
    const params = [];

    if (activos_solo === 'true') {
      sql += ' AND activo = TRUE';
    }

    if (busqueda) {
      sql += ' AND (nombre LIKE ? OR correo LIKE ? OR telefono LIKE ? OR cedula LIKE ?)';
      const searchTerm = `%${busqueda}%`;
      params.push(searchTerm, searchTerm, searchTerm, searchTerm);
    }

    sql += ' ORDER BY nombre';

    const clientes = await query(sql, params);
    
    res.json({
      success: true,
      data: clientes
    });

  } catch (error) {
    console.error('Error obteniendo clientes:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

// Crear cliente
router.post('/', authenticateToken, requireStaff, validate(schemas.cliente), async (req, res) => {
  try {
    const { nombre, correo, telefono, cedula, direccion } = req.body;

    const result = await query(`
      INSERT INTO clientes (nombre, correo, telefono, cedula, direccion) 
      VALUES (?, ?, ?, ?, ?)
    `, [nombre, correo || null, telefono || null, cedula, direccion || null]);

    res.status(201).json({
      success: true,
      message: 'Cliente creado exitosamente',
      data: { id: result.insertId }
    });

  } catch (error) {
    console.error('Error creando cliente:', error);
    if (error.code === 'ER_DUP_ENTRY') {
      res.status(400).json({
        success: false,
        message: 'La cédula ya está registrada'
      });
    } else {
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
      });
    }
  }
});

// Actualizar cliente
router.put('/:id', authenticateToken, requireStaff, validate(schemas.cliente), async (req, res) => {
  try {
    const { id } = req.params;
    const { nombre, correo, telefono, cedula, direccion } = req.body;

    const result = await query(`
      UPDATE clientes 
      SET nombre = ?, correo = ?, telefono = ?, cedula = ?, direccion = ? 
      WHERE id = ?
    `, [nombre, correo || null, telefono || null, cedula, direccion || null, id]);

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'Cliente no encontrado'
      });
    }

    res.json({
      success: true,
      message: 'Cliente actualizado exitosamente'
    });

  } catch (error) {
    console.error('Error actualizando cliente:', error);
    if (error.code === 'ER_DUP_ENTRY') {
      res.status(400).json({
        success: false,
        message: 'La cédula ya está registrada'
      });
    } else {
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
      });
    }
  }
});

// Eliminar cliente (soft delete)
router.delete('/:id', authenticateToken, requireStaff, async (req, res) => {
  try {
    const { id } = req.params;

    const result = await query('UPDATE clientes SET activo = FALSE WHERE id = ?', [id]);
    
    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'Cliente no encontrado'
      });
    }

    res.json({
      success: true,
      message: 'Cliente eliminado exitosamente'
    });

  } catch (error) {
    console.error('Error eliminando cliente:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

module.exports = router;