const express = require('express');
const { query } = require('../config/database');
const { authenticateToken, requireStaff } = require('../middleware/auth');
const { validate, schemas } = require('../middleware/validation');

const router = express.Router();

// Obtener todas las categorías
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { activas_solo } = req.query;
    
    let sql = 'SELECT * FROM categorias WHERE 1=1';
    const params = [];

    if (activas_solo === 'true') {
      sql += ' AND activo = TRUE';
    }

    sql += ' ORDER BY nombre';

    const categorias = await query(sql, params);
    
    res.json({
      success: true,
      data: categorias
    });

  } catch (error) {
    console.error('Error obteniendo categorías:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

// Crear categoría
router.post('/', authenticateToken, requireStaff, validate(schemas.categoria), async (req, res) => {
  try {
    const { nombre, descripcion } = req.body;

    const result = await query(
      'INSERT INTO categorias (nombre, descripcion) VALUES (?, ?)',
      [nombre, descripcion || null]
    );

    res.status(201).json({
      success: true,
      message: 'Categoría creada exitosamente',
      data: { id: result.insertId }
    });

  } catch (error) {
    console.error('Error creando categoría:', error);
    if (error.code === 'ER_DUP_ENTRY') {
      res.status(400).json({
        success: false,
        message: 'La categoría ya existe'
      });
    } else {
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
      });
    }
  }
});

// Actualizar categoría
router.put('/:id', authenticateToken, requireStaff, validate(schemas.categoria), async (req, res) => {
  try {
    const { id } = req.params;
    const { nombre, descripcion } = req.body;

    const result = await query(
      'UPDATE categorias SET nombre = ?, descripcion = ? WHERE id = ?',
      [nombre, descripcion || null, id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'Categoría no encontrada'
      });
    }

    res.json({
      success: true,
      message: 'Categoría actualizada exitosamente'
    });

  } catch (error) {
    console.error('Error actualizando categoría:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

// Eliminar categoría
router.delete('/:id', authenticateToken, requireStaff, async (req, res) => {
  try {
    const { id } = req.params;

    // Verificar si hay productos usando esta categoría
    const productos = await query(
      'SELECT COUNT(*) as count FROM productos WHERE categoria_id = ? AND activo = TRUE',
      [id]
    );

    if (productos[0].count > 0) {
      return res.status(400).json({
        success: false,
        message: 'No se puede eliminar la categoría porque tiene productos asociados'
      });
    }

    const result = await query('UPDATE categorias SET activo = FALSE WHERE id = ?', [id]);
    
    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'Categoría no encontrada'
      });
    }

    res.json({
      success: true,
      message: 'Categoría eliminada exitosamente'
    });

  } catch (error) {
    console.error('Error eliminando categoría:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

module.exports = router;