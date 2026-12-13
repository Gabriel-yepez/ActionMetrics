/**
 * Cambios de esquema y de datos que se aplican en cada despliegue (deploy/deploy.sh) y en
 * db/setup.js. Todos son idempotentes: ejecutarlos varias veces no cambia nada.
 *
 *   node db/migraciones.js
 *
 * - usuario.aprobado: cuentas del registro público pendientes de aprobación
 *   (las existentes quedan aprobadas)
 * - usuario.sesion_version: permite invalidar los tokens de sesión (logout, cambio de contraseña)
 * - Índice único en usuario.nombre_usuario (si no hay nombres repetidos)
 * - Cifrado de los datos sensibles pendientes (db/cifrar-datos.js)
 */
require('dotenv').config();
const { cifrarDatos } = require('./cifrar-datos');

async function aplicarMigraciones(sequelize, log = console.log) {
  const tables = await sequelize.getQueryInterface().showAllTables();

  if (tables.includes('usuario')) {
    await sequelize.query('ALTER TABLE "usuario" ADD COLUMN IF NOT EXISTS "aprobado" BOOLEAN NOT NULL DEFAULT true');
    await sequelize.query('ALTER TABLE "usuario" ADD COLUMN IF NOT EXISTS "sesion_version" INTEGER NOT NULL DEFAULT 0');

    // Dos cuentas con el mismo nombre de usuario: el login podría entrar en la que no es
    // o impedir el acceso a la otra
    const [duplicados] = await sequelize.query(
      'SELECT nombre_usuario, count(*)::int AS n FROM "usuario" GROUP BY nombre_usuario HAVING count(*) > 1',
    );
    if (duplicados.length) {
      log(`AVISO: nombres de usuario repetidos (${duplicados.map(d => `${d.nombre_usuario} x${d.n}`).join(', ')}); `
        + 'renómbralos para activar el índice único.');
    } else {
      await sequelize.query('CREATE UNIQUE INDEX IF NOT EXISTS "usuario_nombre_usuario_unico" ON "usuario" ("nombre_usuario")');
    }
  }

  await cifrarDatos(sequelize, log);
}

if (require.main === module) {
  const { sequelize } = require('./sequelize');
  (async () => {
    try {
      await sequelize.authenticate();
      await aplicarMigraciones(sequelize);
    } catch (error) {
      console.error('Error al aplicar las migraciones:', error.message);
      process.exitCode = 1;
    } finally {
      await sequelize.close();
    }
  })();
}

module.exports = { aplicarMigraciones };
