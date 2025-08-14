const mysql = require('mysql2/promise');
const fs = require('fs').promises;
const path = require('path');
require('dotenv').config();

const initDatabase = async () => {
  let connection;

  try {
    console.log('🔄 Iniciando configuración de base de datos...');

    // Conectar a MySQL sin especificar base de datos
    connection = await mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      port: process.env.DB_PORT || 3306,
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      multipleStatements: true
    });

    console.log('✅ Conectado a MySQL');

    // Leer y ejecutar el script SQL
    const sqlPath = path.join(__dirname, 'database.sql');
    const sqlContent = await fs.readFile(sqlPath, 'utf8');

    console.log('🔄 Ejecutando script de base de datos...');
    await connection.execute(sqlContent);

    console.log('✅ Base de datos configurada exitosamente');
    
    // Verificar que se crearon las tablas
    await connection.execute(`USE ${process.env.DB_NAME || 'minimarketpro'}`);
    const [tables] = await connection.execute('SHOW TABLES');
    
    console.log('📊 Tablas creadas:');
    tables.forEach(table => {
      console.log(`   - ${Object.values(table)[0]}`);
    });

    console.log('');
    console.log('🎉 ¡Configuración completada!');
    console.log('');
    console.log('👥 Usuarios por defecto creados:');
    console.log('   - admin / admin123 (Administrador)');
    console.log('   - kenny / kenny123 (Empleado)');
    console.log('   - ricardo / ricardo123 (Empleado)');
    console.log('');
    console.log('📦 Productos de ejemplo agregados');
    console.log('🏷️  Categorías por defecto creadas');
    console.log('');
    console.log('🚀 Ahora puedes ejecutar: npm run dev');
    console.log('');

  } catch (error) {
    console.error('❌ Error configurando base de datos:', error.message);
    
    if (error.code === 'ER_ACCESS_DENIED_ERROR') {
      console.log('');
      console.log('💡 Verifica las credenciales de MySQL en el archivo .env:');
      console.log('   DB_HOST, DB_USER, DB_PASSWORD');
    } else if (error.code === 'ECONNREFUSED') {
      console.log('');
      console.log('💡 Asegúrate de que MySQL esté ejecutándose');
    }
    
    process.exit(1);
  } finally {
    if (connection) {
      await connection.end();
    }
  }
};

// Ejecutar solo si es llamado directamente
if (require.main === module) {
  initDatabase();
}

module.exports = initDatabase;