const express = require('express');
const { query, transaction } = require('../config/database');
const { authenticateToken, requireStaff, requireAdmin } = require('../middleware/auth');
const { validate, schemas } = require('../middleware/validation');
const { v4: uuidv4 } = require('crypto');

const router = express.Router();

// Obtener todos los productos
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { categoria, busqueda, activos_solo } = req.query;
    
    let sql = `
      SELECT p.*, c.nombre as categoria_nombre 
      FROM productos p 
      LEFT JOIN categorias c ON p.categoria_id = c.id 
      WHERE 1=1
    `;
    const params = [];

    if (activos_solo === 'true') {
      sql += ' AND p.activo = TRUE';
    }

    if (categoria) {
      sql += ' AND p.categoria_id = ?';
      params.push(categoria);
    }

    if (busqueda) {
      sql += ' AND (p.nombre LIKE ? OR p.id LIKE ? OR p.codigo_barras LIKE ?)';
      const searchTerm = `%${busqueda}%`;
      params.push(searchTerm, searchTerm, searchTerm);
    }

    sql += ' ORDER BY p.nombre';

    const productos = await query(sql, params);
    
    res.json({
      success: true,
      data: productos
    });

  } catch (error) {
    console.error('Error obteniendo productos:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

// Obtener producto por ID
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    
    const productos = await query(`
      SELECT p.*, c.nombre as categoria_nombre 
      FROM productos p 
      LEFT JOIN categorias c ON p.categoria_id = c.id 
      WHERE p.id = ?
    `, [id]);

    if (productos.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Producto no encontrado'
      });
    }

    res.json({
      success: true,
      data: productos[0]
    });

  } catch (error) {
    console.error('Error obteniendo producto:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

// Crear producto
router.post('/', authenticateToken, requireAdmin, validate(schemas.producto), async (req, res) => {
  try {
    const producto = req.body;
    
    // Generar ID si no se proporciona
    if (!producto.id) {
      producto.id = uuidv4();
    }

    // Verificar que el ID no exista
    const existing = await query('SELECT id FROM productos WHERE id = ?', [producto.id]);
    if (existing.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'El ID del producto ya existe'
      });
    }

    // Verificar que la categoría existe
    const categoria = await query('SELECT id FROM categorias WHERE id = ? AND activo = TRUE', [producto.categoria_id]);
    if (categoria.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'La categoría no existe o está inactiva'
      });
    }

    await transaction(async (connection) => {
      // Insertar producto
      await connection.execute(`
        INSERT INTO productos (id, nombre, categoria_id, precio, stock, stock_minimo, fecha_caducidad, codigo_barras)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `, [
        producto.id,
        producto.nombre,
        producto.categoria_id,
        producto.precio,
        producto.stock,
        producto.stock_minimo || 5,
        producto.fecha_caducidad || null,
        producto.codigo_barras || null
      ]);

      // Registrar movimiento de inventario inicial
      if (producto.stock > 0) {
        await connection.execute(`
          INSERT INTO movimientos_inventario (producto_id, tipo, cantidad, stock_anterior, stock_nuevo, motivo, usuario_id)
          VALUES (?, 'entrada', ?, 0, ?, 'Stock inicial', ?)
        `, [producto.id, producto.stock, producto.stock, req.user.id]);
      }
    });

    res.status(201).json({
      success: true,
      message: 'Producto creado exitosamente',
      data: { id: producto.id }
    });

  } catch (error) {
    console.error('Error creando producto:', error);
    if (error.code === 'ER_DUP_ENTRY') {
      res.status(400).json({
        success: false,
        message: 'El producto ya existe'
      });
    } else {
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
      });
    }
  }
});

// Actualizar producto
router.put('/:id', authenticateToken, requireAdmin, validate(schemas.productoUpdate), async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;

    // Verificar que el producto existe
    const existing = await query('SELECT stock FROM productos WHERE id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Producto no encontrado'
      });
    }

    const stockAnterior = existing[0].stock;

    // Si se actualiza la categoría, verificar que existe
    if (updates.categoria_id) {
      const categoria = await query('SELECT id FROM categorias WHERE id = ? AND activo = TRUE', [updates.categoria_id]);
      if (categoria.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'La categoría no existe o está inactiva'
        });
      }
    }

    // Construir query de actualización dinámicamente
    const fields = [];
    const values = [];
    
    Object.keys(updates).forEach(key => {
      fields.push(`${key} = ?`);
      values.push(updates[key]);
    });

    if (fields.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No hay campos para actualizar'
      });
    }

    values.push(id);

    await transaction(async (connection) => {
      // Actualizar producto
      await connection.execute(
        `UPDATE productos SET ${fields.join(', ')} WHERE id = ?`,
        values
      );

      // Si se cambió el stock, registrar movimiento
      if (updates.stock !== undefined && updates.stock !== stockAnterior) {
        const diferencia = updates.stock - stockAnterior;
        const tipo = diferencia > 0 ? 'entrada' : 'salida';
        
        await connection.execute(`
          INSERT INTO movimientos_inventario (producto_id, tipo, cantidad, stock_anterior, stock_nuevo, motivo, usuario_id)
          VALUES (?, ?, ?, ?, ?, 'Ajuste manual', ?)
        `, [id, tipo, Math.abs(diferencia), stockAnterior, updates.stock, req.user.id]);
      }
    });

    res.json({
      success: true,
      message: 'Producto actualizado exitosamente'
    });

  } catch (error) {
    console.error('Error actualizando producto:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

// Eliminar producto (soft delete)
router.delete('/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    const result = await query('UPDATE productos SET activo = FALSE WHERE id = ?', [id]);
    
    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'Producto no encontrado'
      });
    }

    res.json({
      success: true,
      message: 'Producto eliminado exitosamente'
    });

  } catch (error) {
    console.error('Error eliminando producto:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

// Obtener productos con stock bajo
router.get('/alertas/stock-bajo', authenticateToken, async (req, res) => {
  try {
    const productos = await query(`
      SELECT p.*, c.nombre as categoria_nombre 
      FROM productos p 
      LEFT JOIN categorias c ON p.categoria_id = c.id 
      WHERE p.stock <= p.stock_minimo AND p.activo = TRUE
      ORDER BY p.stock ASC
    `);

    res.json({
      success: true,
      data: productos
    });

  } catch (error) {
    console.error('Error obteniendo productos con stock bajo:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

// Ajustar stock de producto
router.post('/:id/ajustar-stock', authenticateToken, requireStaff, validate(schemas.ajusteInventario), async (req, res) => {
  try {
    const { id } = req.params;
    const { nuevo_stock, motivo } = req.body;

    const existing = await query('SELECT stock FROM productos WHERE id = ? AND activo = TRUE', [id]);
    if (existing.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Producto no encontrado'
      });
    }

    const stockAnterior = existing[0].stock;
    const diferencia = nuevo_stock - stockAnterior;

    await transaction(async (connection) => {
      // Actualizar stock
      await connection.execute(
        'UPDATE productos SET stock = ? WHERE id = ?',
        [nuevo_stock, id]
      );

      // Registrar movimiento
      const tipo = diferencia === 0 ? 'ajuste' : (diferencia > 0 ? 'entrada' : 'salida');
      await connection.execute(`
        INSERT INTO movimientos_inventario (producto_id, tipo, cantidad, stock_anterior, stock_nuevo, motivo, usuario_id)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `, [id, tipo, Math.abs(diferencia), stockAnterior, nuevo_stock, motivo, req.user.id]);
    });

    res.json({
      success: true,
      message: 'Stock ajustado exitosamente'
    });

  } catch (error) {
    console.error('Error ajustando stock:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

module.exports = router;