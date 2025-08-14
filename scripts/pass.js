const bcrypt = require('bcryptjs');
const mysql = require('mysql2/promise');
require('dotenv').config();

const fixPasswords = async () => {
  let connection;

  try {
    console.log('🔧 Corrigiendo contraseñas en la base de datos...');

    // Conectar a MySQL
    connection = await mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT) || 3307,
      user: process.env.DB_USER || 'myuser',
      password: process.env.DB_PASSWORD || 'mypassword',
      database: process.env.DB_NAME || 'minimarketpro'
    });

    console.log('✅ Conectado a MySQL');

    // Generar hashes correctos
    const adminHash = await bcrypt.hash('admin123', 10);
    const kennyHash = await bcrypt.hash('kenny123', 10);
    const ricardoHash = await bcrypt.hash('ricardo123', 10);

    console.log('🔐 Hashes generados:');
    console.log('  admin123 ->', adminHash);
    console.log('  kenny123 ->', kennyHash);
    console.log('  ricardo123 ->', ricardoHash);

    // Actualizar contraseñas
    await connection.execute(
      'UPDATE usuarios SET contrasena = ? WHERE usuario = ?',
      [adminHash, 'admin']
    );

    await connection.execute(
      'UPDATE usuarios SET contrasena = ? WHERE usuario = ?',
      [kennyHash, 'kenny']
    );

    await connection.execute(
      'UPDATE usuarios SET contrasena = ? WHERE usuario = ?',
      [ricardoHash, 'ricardo']
    );

    console.log('✅ Contraseñas actualizadas exitosamente');

    // Verificar usuarios
    const [users] = await connection.execute('SELECT usuario, rol FROM usuarios');
    console.log('👥 Usuarios en la base de datos:');
    users.forEach(user => {
      console.log(`  - ${user.usuario} (${user.rol})`);
    });

    console.log('');
    console.log('🎉 ¡Contraseñas corregidas!');
    console.log('');
    console.log('Ahora puedes usar:');
    console.log('• admin / admin123');
    console.log('• kenny / kenny123');
    console.log('• ricardo / ricardo123');

  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    if (connection) {
      await connection.end();
    }
  }
};

// Ejecutar si es llamado directamente
if (require.main === module) {
  fixPasswords();
}

module.exports = fixPasswords;