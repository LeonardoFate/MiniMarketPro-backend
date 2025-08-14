const express = require('express');
const { query, transaction } = require('../config/database');
const { authenticateToken, requireStaff } = require('../middleware/auth');
const { validate, schemas } = require('../middleware/validation');
const { v4: uuidv4 } = require('crypto');

const router = express.Router();

// Obtener todas las ventas
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { fecha_inicio, fecha_fin, cliente_id, usuario_id } = req.query;
    
    // ✅ CORRECCIÓN: Validar y convertir limit/offset correctamente
    let limit = parseInt(req.query.limit) || 50;
    let offset = parseInt(req.query.offset) || 0;
    
    // Validar que sean números positivos
    if (isNaN(limit) || limit < 1) limit = 50;
    if (isNaN(offset) || offset < 0) offset = 0;
    if (limit > 1000) limit = 1000; // Prevenir consultas muy grandes
    
    console.log('📊 Parámetros validados:', { limit, offset, fecha_inicio, fecha_fin });
    
    let sql = `
      SELECT v.*, u.usuario as vendedor_nombre
      FROM ventas v 
      LEFT JOIN usuarios u ON v.usuario_id = u.id
      WHERE 1=1
    `;
    const params = [];

    if (fecha_inicio) {
      sql += ' AND DATE(v.fecha_venta) >= ?';
      params.push(fecha_inicio);
    }

    if (fecha_fin) {
      sql += ' AND DATE(v.fecha_venta) <= ?';
      params.push(fecha_fin);
    }

    if (cliente_id) {
      sql += ' AND v.cliente_id = ?';
      params.push(cliente_id);
    }

    if (usuario_id) {
      sql += ' AND v.usuario_id = ?';
      params.push(usuario_id);
    }

    sql += ` 
      ORDER BY v.fecha_venta DESC 
      LIMIT ? OFFSET ?
    `;
    
    // ✅ CORRECCIÓN: Asegurar que son números enteros
    params.push(limit, offset);

    console.log('📊 Ejecutando query ventas:', sql);
    console.log('📊 Parámetros:', params);
    console.log('📊 Tipos de parámetros:', params.map(p => `${typeof p}: ${p}`));

    const ventas = await query(sql, params);
    
    // Agregar información adicional a cada venta
    const ventasConInfo = await Promise.all(ventas.map(async (venta) => {
      try {
        // Contar items de la venta
        const itemsCount = await query(
          'SELECT COUNT(*) as total_items FROM venta_detalles WHERE venta_id = ?',
          [venta.id]
        );
        
        return {
          ...venta,
          total_items: itemsCount[0]?.total_items || 0
        };
      } catch (error) {
        console.error('Error obteniendo info adicional para venta:', venta.id, error);
        return {
          ...venta,
          total_items: 0
        };
      }
    }));
    
    res.json({
      success: true,
      data: ventasConInfo
    });

  } catch (error) {
    console.error('Error obteniendo ventas:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// Obtener detalles de una venta
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    
    console.log('📊 Obteniendo venta por ID:', id);
    
    // Obtener venta
    const ventas = await query(`
      SELECT v.*, u.usuario as vendedor_nombre
      FROM ventas v 
      LEFT JOIN usuarios u ON v.usuario_id = u.id
      WHERE v.id = ?
    `, [id]);

    if (ventas.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Venta no encontrada'
      });
    }

    // Obtener detalles
    const detalles = await query(`
      SELECT vd.*, p.nombre as producto_nombre_actual
      FROM venta_detalles vd
      LEFT JOIN productos p ON vd.producto_id = p.id
      WHERE vd.venta_id = ?
      ORDER BY vd.id
    `, [id]);

    const venta = ventas[0];
    venta.items = detalles;

    res.json({
      success: true,
      data: venta
    });

  } catch (error) {
    console.error('Error obteniendo venta:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// Crear nueva venta
router.post('/', authenticateToken, requireStaff, validate(schemas.venta), async (req, res) => {
  try {
    const { cliente_nombre, cliente_cedula, items } = req.body;
    const ventaId = uuidv4();

    console.log('📊 Creando nueva venta:', { cliente_nombre, cliente_cedula, items: items.length, ventaId });

    const result = await transaction(async (connection) => {
      // Verificar stock y calcular total
      let total = 0;
      const productosActualizados = [];

      for (const item of items) {
        console.log('📦 Verificando producto:', item.producto_id);
        
        // Verificar producto y stock
        const [productos] = await connection.execute(
          'SELECT id, nombre, stock, precio FROM productos WHERE id = ? AND activo = TRUE',
          [item.producto_id]
        );

        if (productos.length === 0) {
          throw new Error(`Producto ${item.producto_id} no encontrado o inactivo`);
        }

        const producto = productos[0];
        console.log('📦 Producto encontrado:', producto);

        if (producto.stock < item.cantidad) {
          throw new Error(`Stock insuficiente para ${producto.nombre}. Stock disponible: ${producto.stock}`);
        }

        // Calcular subtotal
        const subtotal = item.precio_unitario * item.cantidad;
        total += subtotal;

        productosActualizados.push({
          ...item,
          producto_nombre: producto.nombre,
          subtotal,
          stock_anterior: producto.stock,
          stock_nuevo: producto.stock - item.cantidad
        });
      }

      console.log('💰 Total calculado:', total);

      // Buscar o crear cliente
      let clienteId = null;
      try {
        const [clientes] = await connection.execute(
          'SELECT id FROM clientes WHERE cedula = ?',
          [cliente_cedula]
        );

        if (clientes.length > 0) {
          clienteId = clientes[0].id;
          console.log('👤 Cliente existente encontrado:', clienteId);
          
          // Actualizar nombre si es diferente
          await connection.execute(
            'UPDATE clientes SET nombre = ? WHERE id = ?',
            [cliente_nombre, clienteId]
          );
        } else {
          console.log('👤 Creando nuevo cliente');
          
          // Crear nuevo cliente
          const [result] = await connection.execute(`
            INSERT INTO clientes (nombre, cedula) VALUES (?, ?)
          `, [cliente_nombre, cliente_cedula]);
          clienteId = result.insertId;
          
          console.log('👤 Cliente creado con ID:', clienteId);
        }
      } catch (error) {
        console.error('Error gestionando cliente:', error);
        // Continuar sin cliente_id si hay error
        console.log('⚠️ Continuando sin vincular cliente');
      }

      // Crear venta
      console.log('📝 Insertando venta en BD');
      await connection.execute(`
        INSERT INTO ventas (id, cliente_id, cliente_nombre, cliente_cedula, total, usuario_id)
        VALUES (?, ?, ?, ?, ?, ?)
      `, [ventaId, clienteId, cliente_nombre, cliente_cedula, total, req.user.id]);

      // Crear detalles y actualizar stock
      for (const item of productosActualizados) {
        console.log('📋 Insertando detalle:', item.producto_id);
        
        // Insertar detalle
        await connection.execute(`
          INSERT INTO venta_detalles (venta_id, producto_id, producto_nombre, cantidad, precio_unitario, subtotal)
          VALUES (?, ?, ?, ?, ?, ?)
        `, [ventaId, item.producto_id, item.producto_nombre, item.cantidad, item.precio_unitario, item.subtotal]);

        // Actualizar stock
        console.log('📦 Actualizando stock de', item.producto_id, 'de', item.stock_anterior, 'a', item.stock_nuevo);
        await connection.execute(
          'UPDATE productos SET stock = stock - ? WHERE id = ?',
          [item.cantidad, item.producto_id]
        );

        // Registrar movimiento de inventario
        await connection.execute(`
          INSERT INTO movimientos_inventario (producto_id, tipo, cantidad, stock_anterior, stock_nuevo, motivo, usuario_id)
          VALUES (?, 'salida', ?, ?, ?, CONCAT('Venta #', ?), ?)
        `, [item.producto_id, item.cantidad, item.stock_anterior, item.stock_nuevo, ventaId, req.user.id]);
      }

      return { ventaId, total };
    });

    console.log('✅ Venta creada exitosamente:', result);

    res.status(201).json({
      success: true,
      message: 'Venta registrada exitosamente',
      data: { 
        id: result.ventaId,
        total: result.total
      }
    });

  } catch (error) {
    console.error('❌ Error creando venta:', error);
    res.status(400).json({
      success: false,
      message: error.message || 'Error interno del servidor'
    });
  }
});

// Estadísticas de ventas
router.get('/estadisticas/resumen', authenticateToken, async (req, res) => {
  try {
    const { fecha_inicio, fecha_fin } = req.query;
    
    let whereClause = 'WHERE 1=1';
    const params = [];

    if (fecha_inicio) {
      whereClause += ' AND DATE(fecha_venta) >= ?';
      params.push(fecha_inicio);
    }

    if (fecha_fin) {
      whereClause += ' AND DATE(fecha_venta) <= ?';
      params.push(fecha_fin);
    }

    console.log('📊 Obteniendo estadísticas con filtros:', { fecha_inicio, fecha_fin });

    // Resumen general
    const resumenQuery = `
      SELECT 
        COUNT(*) as total_ventas,
        COALESCE(SUM(total), 0) as total_ingresos,
        COALESCE(AVG(total), 0) as venta_promedio,
        COUNT(DISTINCT cliente_cedula) as clientes_unicos
      FROM ventas 
      ${whereClause}
    `;
    
    console.log('📊 Query resumen:', resumenQuery, params);
    
    const resumen = await query(resumenQuery, params);

    // Ventas por día (últimos 7 días si no se especifica rango)
    let ventasPorDia;
    if (!fecha_inicio && !fecha_fin) {
      ventasPorDia = await query(`
        SELECT 
          DATE(fecha_venta) as fecha,
          COUNT(*) as cantidad_ventas,
          COALESCE(SUM(total), 0) as total_dia
        FROM ventas 
        WHERE fecha_venta >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)
        GROUP BY DATE(fecha_venta)
        ORDER BY fecha DESC
      `);
    } else {
      const ventasPorDiaQuery = `
        SELECT 
          DATE(fecha_venta) as fecha,
          COUNT(*) as cantidad_ventas,
          COALESCE(SUM(total), 0) as total_dia
        FROM ventas 
        ${whereClause}
        GROUP BY DATE(fecha_venta)
        ORDER BY fecha DESC
      `;
      ventasPorDia = await query(ventasPorDiaQuery, params);
    }

    // Top productos vendidos
    const topProductosQuery = `
      SELECT 
        vd.producto_nombre,
        SUM(vd.cantidad) as total_vendido,
        COALESCE(SUM(vd.subtotal), 0) as total_ingresos
      FROM venta_detalles vd
      INNER JOIN ventas v ON vd.venta_id = v.id
      ${whereClause.replace('WHERE', 'WHERE')}
      GROUP BY vd.producto_id, vd.producto_nombre
      ORDER BY total_vendido DESC
      LIMIT 10
    `;
    
    const topProductos = await query(topProductosQuery, params);

    res.json({
      success: true,
      data: {
        resumen: resumen[0] || {
          total_ventas: 0,
          total_ingresos: 0,
          venta_promedio: 0,
          clientes_unicos: 0
        },
        ventas_por_dia: ventasPorDia || [],
        top_productos: topProductos || []
      }
    });

  } catch (error) {
    console.error('Error obteniendo estadísticas:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

module.exports = router;