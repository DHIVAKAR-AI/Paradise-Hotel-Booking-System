import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import bcrypt from 'bcryptjs';

const { Pool } = pg;
const __dirname = path.dirname(fileURLToPath(import.meta.url));

let poolInstance = null;
let initPromise = null;

export function getConnectionString(env = process.env) {
  const directKeys = [
    'DATABASE_URL',
    'POSTGRES_URL',
    'POSTGRES_PRISMA_URL',
    'DATABASE_URL_UNPOOLED',
    'POSTGRES_URL_NON_POOLING',
    'POSTGRES_URL_NO_SSL',
    'NEON_DATABASE_URL',
    'SUPABASE_DB_URL'
  ];

  for (const key of directKeys) {
    if (env[key] && String(env[key]).trim()) {
      return String(env[key]).trim();
    }
  }

  // Support Vercel Marketplace integrations with custom prefixes (e.g. STORAGE_DATABASE_URL)
  const prefixedKey = Object.keys(env).find(
    (k) =>
      (k.endsWith('_DATABASE_URL') || k.endsWith('_POSTGRES_URL') || k.endsWith('_POSTGRES_PRISMA_URL')) &&
      env[k] &&
      String(env[k]).trim()
  );
  if (prefixedKey) {
    return String(env[prefixedKey]).trim();
  }

  // Fallback to individual PG* / POSTGRES_* environment variables
  const host = env.PGHOST || env.POSTGRES_HOST;
  const user = env.PGUSER || env.POSTGRES_USER;
  const password = env.PGPASSWORD || env.POSTGRES_PASSWORD || '';
  const database = env.PGDATABASE || env.POSTGRES_DATABASE;
  const port = env.PGPORT || env.POSTGRES_PORT || '5432';

  if (host && user && database) {
    return `postgres://${encodeURIComponent(user)}:${encodeURIComponent(password)}@${host}:${port}/${database}`;
  }

  return '';
}

function shouldUseSsl(connectionString) {
  if (process.env.DB_SSL === 'true') return true;
  if (process.env.DB_SSL === 'false') return false;
  return (
    connectionString.includes('sslmode=require') ||
    connectionString.includes('neon.tech') ||
    connectionString.includes('vercel-storage') ||
    connectionString.includes('supabase.co') ||
    process.env.NODE_ENV === 'production'
  );
}

export function getPool() {
  if (!poolInstance) {
    const connectionString = getConnectionString();
    if (!connectionString) {
      throw new Error(
        'Missing PostgreSQL connection string. Connect a PostgreSQL database (Neon/Supabase) in Vercel Storage or set DATABASE_URL / POSTGRES_URL in Environment Variables (or .env locally), then redeploy.'
      );
    }

    const useSsl = shouldUseSsl(connectionString);
    poolInstance = new Pool({
      connectionString,
      ssl: useSsl ? { rejectUnauthorized: false } : false,
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000
    });
  }
  return poolInstance;
}

/**
 * Ensures PostgreSQL tables, default 40 rooms, and default admin exist.
 * Safe to call repeatedly across serverless cold starts.
 */
export async function ensureSchemaInitialized() {
  if (!initPromise) {
    initPromise = (async () => {
      const pool = getPool();
      const schemaSql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
      await pool.query(schemaSql);

      // Ensure default admin account exists with bcrypt password hash
      const adminEmail = 'admin@hotel.com';
      const existing = await pool.query('SELECT id FROM users WHERE email = $1', [adminEmail]);
      if (existing.rowCount === 0) {
        const hashed = await bcrypt.hash('admin123', 10);
        await pool.query(
          `INSERT INTO users (name, email, password, role)
           VALUES ($1, $2, $3, 'admin')
           ON CONFLICT (email) DO NOTHING`,
          ['Admin', adminEmail, hashed]
        );
      }
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

export async function query(text, params = []) {
  await ensureSchemaInitialized();
  return getPool().query(text, params);
}

export async function getClient() {
  await ensureSchemaInitialized();
  return getPool().connect();
}

export function resetPoolForTests(customPool) {
  poolInstance = customPool;
  initPromise = Promise.resolve();
}
