# MiniMarketPro Backend API

Backend completo para el sistema de gestión de minimarket MiniMarketPro, desarrollado con Node.js, Express y MySQL.

## 🚀 Características

- **Autenticación JWT** - Sistema seguro de login con tokens
- **Gestión de productos** - CRUD completo con control de inventario
- **Sistema de ventas** - Procesamiento de ventas con actualización automática de stock
- **Gestión de clientes** - Base de datos de clientes
- **Control de usuarios** - Diferentes roles (admin, empleado, visitante)
- **Categorías** - Organización de productos por categorías
- **Movimientos de inventario** - Trazabilidad completa de stock
- **API RESTful** - Endpoints bien estructurados
- **Validaciones** - Validación robusta de datos con Joi
- **Seguridad** - Rate limiting, CORS, encriptación de contraseñas

## 📋 Requisitos

- **Node.js** v16 o superior
- **MySQL** v8.0 o superior
- **npm** o **yarn**

## 🛠️ Instalación

### 1. Clonar e instalar dependencias

```bash
# Crear directorio del backend
mkdir minimarketpro-backend
cd minimarketpro-backend

# Copiar los archivos del proyecto
# Instalar dependencias
npm install
```

### 2. Configurar variables de entorno

Crear archivo `.env` en la raíz:

```env
# Configuración del servidor
PORT=3001
NODE_ENV=development

# Configuración de MySQL
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=tu_password_mysql
DB_NAME=minimarketpro

# JWT Secret (cambiar por una clave segura)
JWT_SECRET=tu_clave_secreta_muy_segura_aqui_123456789

# CORS
CORS_ORIGIN=http://localhost:3000
```

### 3. Configurar base de datos

```bash
# Inicializar base de datos (crea tablas y datos iniciales)
npm run init-db
```

### 4. Ejecutar servidor

```bash
# Desarrollo (con auto-restart)
npm run dev

# Producción
npm start
```

## 🗄️ Estructura de Base de Datos

### Tablas principales:

- **usuarios** - Usuarios del sistema con roles
- **categorias** - Categorías de productos
- **productos** - Inventario de productos
- **clientes** - Base de datos de clientes
- **ventas** - Registro de ventas
- **venta_detalles** - Detalles de cada venta
- **movimientos_inventario** - Historial de movimientos de stock

## 🔐 Autenticación

### Login
```http
POST /api/auth/login
Content-Type: application/json

{
  "usuario": "admin",
  "contrasena": "admin123"
}
```

### Usuarios por defecto:
- **admin** / admin123 (Administrador)
- **kenny** / kenny123 (Empleado)
- **ricardo** / ricardo123 (Empleado)

## 📚 API Endpoints

### Autenticación
- `POST /api/auth/login` - Iniciar sesión
- `GET /api/auth/verify` - Verificar token
- `POST /api/auth/logout` - Cerrar sesión

### Productos
- `GET /api/productos` - Listar productos
- `GET /api/productos/:id` - Obtener producto
- `POST /api/productos` - Crear producto (admin)
- `PUT /api/productos/:id` - Actualizar producto (admin)
- `DELETE /api/productos/:id` - Eliminar producto (admin)
- `GET /api/productos/alertas/stock-bajo` - Productos con stock bajo
- `POST /api/productos/:id/ajustar-stock` - Ajustar stock

### Ventas
- `GET /api/ventas` - Listar ventas
- `GET /api/ventas/:id` - Obtener venta con detalles
- `POST /api/ventas` - Crear nueva venta
- `GET /api/ventas/estadisticas/resumen` - Estadísticas

### Categorías
- `GET /api/categorias` - Listar categorías
- `POST /api/categorias` - Crear categoría
- `PUT /api/categorias/:id` - Actualizar categoría
- `DELETE /api/categorias/:id` - Eliminar categoría

### Clientes
- `GET /api/clientes` - Listar clientes
- `POST /api/clientes` - Crear cliente
- `PUT /api/clientes/:id` - Actualizar cliente

### Usuarios (solo admin)
- `GET /api/usuarios` - Listar usuarios
- `POST /api/usuarios` - Crear usuario
- `PUT /api/usuarios/:id` - Actualizar usuario
- `DELETE /api/usuarios/:id` - Eliminar usuario

## 🔒 Roles y Permisos

### Admin
- Acceso completo a todos los endpoints
- Gestión de productos, usuarios, categorías
- Todas las operaciones de ventas e inventario

### Empleado
- Gestión de ventas, clientes, categorías
- Consulta de productos e inventario
- No puede gestionar usuarios ni eliminar productos

### Visitante
- Solo consulta de datos
- Sin permisos de modificación

## 📊 Ejemplos de Uso

### Crear una venta
```http
POST /api/ventas
Authorization: Bearer your_jwt_token
Content-Type: application/json

{
  "cliente_nombre": "Juan Pérez",
  "cliente_cedula": "1234567890",
  "items": [
    {
      "producto_id": "P001",
      "cantidad": 2,
      "precio_unitario": 1.50
    },
    {
      "producto_id": "P002",
      "cantidad": 1,
      "precio_unitario": 2.25
    }
  ]
}
```

### Crear producto
```http
POST /api/productos
Authorization: Bearer your_jwt_token
Content-Type: application/json

{
  "nombre": "Coca Cola 500ml",
  "categoria_id": 1,
  "precio": 1.50,
  "stock": 50,
  "stock_minimo": 10,
  "codigo_barras": "7501055301126"
}
```

## 🛡️ Seguridad

- **JWT Tokens** - Autenticación segura
- **bcrypt** - Encriptación de contraseñas
- **Rate Limiting** - Protección contra ataques
- **CORS** - Control de acceso desde el frontend
- **Validación de datos** - Joi para validar inputs
- **SQL Injection** - Protección con prepared statements

## 🔧 Scripts Disponibles

```bash
npm start          # Ejecutar en producción
npm run dev        # Ejecutar en desarrollo con nodemon
npm run init-db    # Inicializar base de datos
```

## 📁 Estructura del Proyecto

```
minimarketpro-backend/
├── config/
│   └── database.js         # Configuración de MySQL
├── middleware/
│   ├── auth.js            # Middleware de autenticación
│   └── validation.js      # Validaciones con Joi
├── routes/
│   ├── auth.js           # Rutas de autenticación
│   ├── productos.js      # Rutas de productos
│   ├── ventas.js         # Rutas de ventas
│   ├── categorias.js     # Rutas de categorías
│   ├── clientes.js       # Rutas de clientes
│   └── usuarios.js       # Rutas de usuarios
├── scripts/
│   ├── database.sql      # Schema de base de datos
│   └── initDatabase.js   # Script de inicialización
├── .env                  # Variables de entorno
├── server.js            # Servidor principal
├── package.json         # Dependencias y scripts
└── README.md           # Documentación
```

## 🚨 Troubleshooting

### Error de conexión a MySQL
```bash
# Verificar que MySQL esté ejecutándose
sudo systemctl status mysql  # Linux
brew services list | grep mysql  # macOS

# Verificar credenciales en .env
```

### Puerto en uso
```bash
# Cambiar puerto en .env o matar proceso
lsof -ti:3001 | xargs kill -9
```

### Problemas con JWT
```bash
# Verificar JWT_SECRET en .env
# Generar nueva clave segura si es necesario
```

## 🔄 Conectar con Frontend

En tu frontend React, configura la URL base:

```javascript
const API_BASE_URL = 'http://localhost:3001/api';

// Ejemplo de login
const login = async (usuario, contrasena) => {
  const response = await fetch(`${API_BASE_URL}/auth/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ usuario, contrasena }),
  });
  
  const data = await response.json();
  
  if (data.success) {
    localStorage.setItem('token', data.data.token);
    localStorage.setItem('usuarioActual', JSON.stringify(data.data.usuario));
  }
  
  return data.success;
};
```

## 📞 Soporte

Para reportar problemas o solicitar características, crear un issue en el repositorio del proyecto.

---

¡Backend listo para usar! 🎉