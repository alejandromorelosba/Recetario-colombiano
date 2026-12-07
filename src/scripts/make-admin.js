// Uso: npm run make-admin -- correo@ejemplo.com
const db = require('../Services/db');

(async () => {
  const email = process.argv[2];
  if (!email) {
    console.error('Uso: npm run make-admin -- correo@ejemplo.com');
    process.exit(1);
  }
  try {
    const { rows } = await db.query(
      `UPDATE app_user SET role = 'admin' WHERE lower(email) = lower($1)
       RETURNING id_user, username, email, role`,
      [email]
    );
    if (!rows[0]) {
      console.error('No existe un usuario con ese correo. Regístralo primero.');
      process.exitCode = 1;
    } else {
      console.log('Ahora es administrador:', rows[0]);
    }
  } catch (err) {
    console.error('Error:', err.message);
    process.exitCode = 1;
  } finally {
    await db.pool.end();
  }
})();
