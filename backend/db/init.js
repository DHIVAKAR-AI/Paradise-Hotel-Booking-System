import 'dotenv/config';
import { ensureSchemaInitialized, getPool } from './pool.js';

async function run() {
  try {
    console.log('Initializing PostgreSQL schema and seed data...');
    await ensureSchemaInitialized();
    const { rows } = await getPool().query('SELECT COUNT(*)::int AS room_count FROM rooms');
    console.log(`Database ready. Seeded rooms: ${rows[0].room_count}`);
    await getPool().end();
  } catch (err) {
    console.error('Database initialization failed:', err.message);
    process.exit(1);
  }
}

run();
