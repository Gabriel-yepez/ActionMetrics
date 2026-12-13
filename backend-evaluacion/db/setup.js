/**
 * Script de configuración inicial de base de datos.
 * Crea todas las tablas y ejecuta migraciones.
 *
 * Ejecutar una sola vez para bases de datos nuevas (ej: Neon):
 *   node db/setup.js
 */

require('dotenv').config();
const { sequelize, Rol, TipoObjetivo } = require('./sequelize');
const { aplicarMigraciones } = require('./migraciones');

async function setup() {
  try {
    await sequelize.authenticate();
    const dbType = process.env.DATABASE_URL ? 'remota (Neon)' : 'local';
    console.log(`Conexión a la base de datos ${dbType} establecida.\n`);

    // Crear todas las tablas según los modelos definidos
    await sequelize.sync({ alter: true });
    console.log('Todas las tablas sincronizadas correctamente.\n');

    // Índices y datos (ej. cifrar los datos sensibles guardados antes de activar el cifrado)
    await aplicarMigraciones(sequelize);
    console.log();

    // Insertar roles iniciales si no existen
    const rolesIniciales = [
      { id: 1, nombre: 'admin' },
      { id: 2, nombre: 'empleado' },
      { id: 3, nombre: 'super_admin' },
    ];

    for (const rol of rolesIniciales) {
      const [, created] = await Rol.findOrCreate({
        where: { id: rol.id },
        defaults: rol,
      });
      if (created) {
        console.log(`Rol "${rol.nombre}" (id=${rol.id}) creado.`);
      } else {
        console.log(`Rol "${rol.nombre}" (id=${rol.id}) ya existe, omitiendo.`);
      }
    }

    // Tipos de objetivo usados por la app (1 = general/grupal, 2 = individual)
    const tiposObjetivo = [
      { id: 1, nombre: 'general' },
      { id: 2, nombre: 'individual' },
    ];
    for (const tipo of tiposObjetivo) {
      const [, created] = await TipoObjetivo.findOrCreate({ where: { id: tipo.id }, defaults: tipo });
      console.log(created ? `Tipo de objetivo "${tipo.nombre}" creado.` : `Tipo de objetivo "${tipo.nombre}" ya existe, omitiendo.`);
    }

    console.log('\nConfiguración inicial completada exitosamente.');
  } catch (error) {
    console.error('Error durante la configuración:', error);
    process.exit(1);
  } finally {
    await sequelize.close();
  }
}

setup();
