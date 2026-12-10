import db from '../config/db.js';

export async function findUserByEmail(email) {
  const result = await db.query(
    `SELECT id, name, email, role, created_at
     FROM users
     WHERE lower(email) = $1`,
    [email.toLowerCase().trim()]
  );
  return result.rows[0] ?? null;
}

export async function findUserByEmailWithPassword(email) {
  const result = await db.query(
    `SELECT id, name, email, password, role
     FROM users
     WHERE lower(email) = $1`,
    [email.toLowerCase().trim()]
  );
  return result.rows[0] ?? null;
}

export async function createUser(name, email, password, role = 'user') {
  const result = await db.query(
    `INSERT INTO users (name, email, password, role)
     VALUES ($1, $2, $3, $4)
     RETURNING id, name, email, role, created_at`,
    [name.trim(), email.toLowerCase().trim(), password, role]
  );
  return result.rows[0] ?? null;
}

export async function getUserPasswordById(id) {
  const result = await db.query('SELECT password FROM users WHERE id = $1', [id]);
  return result.rows[0]?.password ?? null;
}

export async function updateUserPassword(id, password) {
  const result = await db.query(
    'UPDATE users SET password = $1 WHERE id = $2 RETURNING id',
    [password, id]
  );
  return result.rows.length > 0;
}

export async function updateUserProfile(id, name, email) {
  const result = await db.query(
    `UPDATE users SET name = $1, email = $2 WHERE id = $3 RETURNING id, name, email, role`,
    [name.trim(), email.toLowerCase().trim(), id]
  );
  return result.rows[0] ?? null;
}

export async function listUsers() {
  const result = await db.query(
    'SELECT id, name, email, role, created_at FROM users ORDER BY created_at DESC'
  );
  return result.rows;
}

export async function deleteUserById(id) {
  const result = await db.query('DELETE FROM users WHERE id = $1 RETURNING id', [id]);
  return result.rows[0] ?? null;
}
