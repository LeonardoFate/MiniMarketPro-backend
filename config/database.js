const mysql = require('mysql2');
require('dotenv').config();

// Configuración de la base de datos
const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 3307,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'minimarketpro',
  charset: 'utf8mb4',
  timezone: 'local',
  acquireTimeout: 60000,
  timeout: 60000,
  reconnect: true
};

// Pool de conexiones para mejor rendimiento
const pool = mysql.createPool({
  ...dbConfig,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  acquireTimeout: 60000,
  timeout: 60000
});

// Promisificar para usar async/await
const promisePool = pool.promise();

// Función para testear la conexión
const testConnection = async () => {
  try {
    const connection = await promisePool.getConnection();
    console.log('✅ Conexión a MySQL exitosa');
    connection.release();
    return true;
  } catch (error) {
    console.error('❌ Error conectando a MySQL:', error.message);
    return false;
  }
};

// ✅ FUNCIÓN QUERY MEJORADA - Maneja mejor los parámetros LIMIT/OFFSET
const query = async (sql, params = []) => {
  try {
    // Verificar si la query contiene LIMIT/OFFSET al final y usar query() en lugar de execute()
    const hasLimitOffset = /LIMIT\s+\?\s+OFFSET\s+\?$/i.test(sql.trim());
    
    if (hasLimitOffset) {
      // Para queries con LIMIT/OFFSET, usar query() que es más flexible
      console.log('🔄 Usando query() para LIMIT/OFFSET');
      const [rows] = await promisePool.query(sql, params);
      return rows;
    } else {
      // Para otras queries, usar execute() que es más seguro
      const [rows] = await promisePool.execute(sql, params);
      return rows;
    }
  } catch (error) {
    console.error('Error en query:', error.message);
    console.error('SQL:', sql);
    console.error('Params:', params);
    throw error;
  }
};

// Función para transacciones
const transaction = async (callback) => {
  const connection = await promisePool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await callback(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
};

module.exports = {
  pool: promisePool,
  query,
  transaction,
  testConnection
};