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

function getConnectionString() {
  return (
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.POSTGRES_PRISMA_URL ||
    ''
  );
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
        'Missing PostgreSQL connection string. Set DATABASE_URL (or POSTGRES_URL) in environment variables.'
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
