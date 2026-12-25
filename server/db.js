/* MySQL access + schema migrations (run automatically on start). */
const mysql = require('mysql2/promise');
const config = require('./config');

let pool = null;

function getPool() {
  if (!config.dbConfigured) return null;
  if (!pool) {
    const base = config.db.url
      ? { uri: config.db.url }
      : { host: config.db.host, port: config.db.port, user: config.db.user, password: config.db.password, database: config.db.database };
    pool = mysql.createPool({ ...base, waitForConnections: true, connectionLimit: 8, timezone: 'Z', dateStrings: false, charset: 'utf8mb4' });
  }
  return pool;
}

async function query(sql, params) {
  const p = getPool();
  if (!p) throw Object.assign(new Error('Database not configured'), { status: 503, code: 'db_unavailable' });
  const [rows] = await p.query(sql, params);
  return rows;
}

const MIGRATIONS = [
  `CREATE TABLE IF NOT EXISTS app_users (
     id INT AUTO_INCREMENT PRIMARY KEY,
     email VARCHAR(255) NOT NULL UNIQUE,
     name VARCHAR(120) NOT NULL DEFAULT '',
     password_hash VARCHAR(255) NOT NULL,
     plan ENUM('free','pro') NOT NULL DEFAULT 'free',
     plan_interval VARCHAR(10) NULL,
     plan_until DATETIME NULL,
     stripe_customer_id VARCHAR(255) NULL,
     stripe_subscription_id VARCHAR(255) NULL,
     email_verified TINYINT(1) NOT NULL DEFAULT 0,
     marketing_opt_in TINYINT(1) NOT NULL DEFAULT 0,
     marketing_opt_in_at DATETIME NULL,
     lang VARCHAR(5) NOT NULL DEFAULT 'de',
     terms_accepted_at DATETIME NULL,
     created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
     last_login_at DATETIME NULL,
     INDEX (stripe_customer_id)
   ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS app_usage (
     id BIGINT AUTO_INCREMENT PRIMARY KEY,
     user_id INT NULL,
     visitor_id CHAR(32) NULL,
     ip_hash CHAR(64) NULL,
     tool VARCHAR(60) NOT NULL,
     created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
     INDEX (user_id, created_at),
     INDEX (visitor_id, created_at),
     INDEX (ip_hash, created_at),
     INDEX (created_at)
   ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS app_tokens (
     token_hash CHAR(64) PRIMARY KEY,
     user_id INT NOT NULL,
     type ENUM('reset','verify') NOT NULL,
     expires_at DATETIME NOT NULL,
     INDEX (user_id)
   ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS app_cancellations (
     id INT AUTO_INCREMENT PRIMARY KEY,
     reference CHAR(12) NOT NULL UNIQUE,
     user_id INT NULL,
     name VARCHAR(160) NOT NULL,
     email VARCHAR(255) NOT NULL,
     kind ENUM('ordinary','extraordinary') NOT NULL,
     reason VARCHAR(1000) NOT NULL DEFAULT '',
     effective VARCHAR(40) NOT NULL,
     status VARCHAR(40) NOT NULL,
     created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
     INDEX (email)
   ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS app_form_free (
     user_id INT NOT NULL,
     form_key CHAR(16) NOT NULL,
     created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
     PRIMARY KEY (user_id, form_key)
   ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS app_form_credits (
     id INT AUTO_INCREMENT PRIMARY KEY,
     user_id INT NOT NULL,
     stripe_session_id VARCHAR(255) NOT NULL UNIQUE,
     amount INT NOT NULL,
     currency VARCHAR(5) NOT NULL,
     form_key CHAR(16) NULL,
     waiver_at DATETIME NULL,
     used_at DATETIME NULL,
     used_form CHAR(16) NULL,
     created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
     INDEX (user_id, used_at)
   ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS app_meta (k VARCHAR(60) PRIMARY KEY, v VARCHAR(255)) ENGINE=InnoDB`,
];

/** Copies accounts from the previous app's `users` table once (bcrypt hashes stay valid). */
async function importLegacyUsers() {
  const done = await query("SELECT v FROM app_meta WHERE k='legacy_import'");
  if (done.length) return 0;
  let imported = 0;
  const legacy = await query("SELECT COUNT(*) AS n FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'users'");
  if (legacy[0].n) {
    const cols = (await query("SELECT column_name AS c FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'users'")).map((r) => r.c || r.C || r.COLUMN_NAME);
    if (cols.includes('email') && cols.includes('password')) {
      const r = await query(
        `INSERT IGNORE INTO app_users (email, name, password_hash, created_at)
         SELECT LOWER(email), ${cols.includes('name') ? 'COALESCE(name, \'\')' : "''"}, password, ${cols.includes('created_at') ? 'created_at' : 'NOW()'} FROM users WHERE password LIKE '$2%'`,
      );
      imported = r.affectedRows || 0;
    }
  }
  await query("INSERT INTO app_meta (k, v) VALUES ('legacy_import', ?)", [String(imported)]);
  return imported;
}

async function migrate() {
  if (!getPool()) return false;
  for (const sql of MIGRATIONS) await query(sql);
  const n = await importLegacyUsers();
  if (n) console.log(`Imported ${n} accounts from the previous version.`);
  return true;
}

async function close() { if (pool) { await pool.end(); pool = null; } }

module.exports = { query, migrate, getPool, close };
