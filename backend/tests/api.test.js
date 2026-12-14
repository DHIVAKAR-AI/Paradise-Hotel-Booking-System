import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import bcrypt from 'bcryptjs';
import { calculateNights, calculateBookingTotal, getRoomTypeInfo } from '../utils/pricing.js';
import { getConnectionString, resetPoolForTests } from '../db/pool.js';
import app from '../app.js';
import vercelHandler from '../../api/index.js';

function createMockDbPool() {
  const state = {
    users: [
      {
        id: 1,
        name: 'Admin',
        email: 'admin@hotel.com',
        password: bcrypt.hashSync('admin123', 6),
        role: 'admin'
      }
    ],
    rooms: [
      { id: 1, room_number: '101', price: '1000.00', status: 'available' },
      { id: 2, room_number: '103', price: '1500.00', status: 'available' }
    ],
    reservations: [],
    billing: [],
    payment: [],
    reviews: [],
    nextId: { users: 2, reservations: 1, billing: 1, payment: 1, reviews: 1 }
  };

  async function executeQuery(sql, params = []) {
    const normalized = sql.replace(/\s+/g, ' ').trim();

    if (normalized === 'SELECT 1' || normalized === 'BEGIN' || normalized === 'COMMIT' || normalized === 'ROLLBACK') {
      return { rows: [], rowCount: 0 };
    }

    if (normalized.startsWith('SELECT id FROM users WHERE LOWER(email)')) {
      const email = params[0].toLowerCase();
      const rows = state.users.filter((u) => u.email.toLowerCase() === email).map((u) => ({ id: u.id }));
      return { rows, rowCount: rows.length };
    }

    if (normalized.startsWith('SELECT id FROM users WHERE email = $1')) {
      const email = params[0].toLowerCase();
      const rows = state.users.filter((u) => u.email.toLowerCase() === email).map((u) => ({ id: u.id }));
      return { rows, rowCount: rows.length };
    }

    if (normalized.startsWith('INSERT INTO users')) {
      const id = state.nextId.users++;
      const role = normalized.includes("'customer'") ? 'customer' : 'admin';
      const user = { id, name: params[0], email: params[1], password: params[2], role };
      state.users.push(user);
      return { rows: [{ id: user.id, name: user.name, email: user.email, role: user.role }], rowCount: 1 };
    }

    if (normalized.startsWith('SELECT id, name, email, password, role FROM users')) {
      const email = params[0].toLowerCase();
      const role = params[1];
      const rows = state.users.filter(
        (u) => u.email.toLowerCase() === email && (!role || u.role === role)
      );
      return { rows, rowCount: rows.length };
    }

    if (normalized.startsWith('SELECT id, room_number, price, status FROM rooms')) {
      let rows = [...state.rooms];
      if (normalized.includes('WHERE status = $1')) {
        rows = rows.filter((r) => r.status === params[0]);
      } else if (normalized.includes("WHERE status = 'available'")) {
        rows = rows.filter((r) => r.status === 'available');
      }
      return { rows, rowCount: rows.length };
    }

    if (normalized.startsWith('SELECT id, room_number, price FROM rooms WHERE id = $1')) {
      const room = state.rooms.find((r) => r.id === params[0] && r.status === 'available');
      return { rows: room ? [room] : [], rowCount: room ? 1 : 0 };
    }

    if (normalized.startsWith('INSERT INTO reservations')) {
      const id = state.nextId.reservations++;
      const row = {
        id,
        user_id: params[0],
        room_id: params[1],
        check_in: params[2],
        check_out: params[3],
        total: params[4]
      };
      state.reservations.push(row);
      return { rows: [{ id }], rowCount: 1 };
    }

    if (normalized.startsWith("UPDATE rooms SET status = 'booked'")) {
      const room = state.rooms.find((r) => r.id === params[0]);
      if (room) room.status = 'booked';
      return { rows: [], rowCount: room ? 1 : 0 };
    }

    if (normalized.startsWith("UPDATE rooms SET status = 'available'")) {
      const room = state.rooms.find((r) => r.id === params[0]);
      if (room) room.status = 'available';
      return { rows: [], rowCount: room ? 1 : 0 };
    }

    if (normalized.includes('FROM reservations res JOIN rooms r ON res.room_id = r.id')) {
      const userId = params[0];
      const rows = state.reservations
        .filter((res) => res.user_id === userId)
        .sort((a, b) => b.id - a.id)
        .map((res) => {
          const room = state.rooms.find((r) => r.id === res.room_id);
          const bill = state.billing.find((b) => b.reservation_id === res.id);
          const pay = bill ? state.payment.find((p) => p.billing_id === bill.id) : null;
          const rev = state.reviews.find((rv) => rv.reservation_id === res.id);
          return {
            ...res,
            room_number: room.room_number,
            room_price: room.price,
            billing_id: bill?.id || null,
            payment_mode: pay?.payment_mode || null,
            review_id: rev?.id || null
          };
        });
      return { rows, rowCount: rows.length };
    }

    if (normalized.startsWith('SELECT id, total FROM reservations WHERE id = $1 AND user_id = $2')) {
      const rows = state.reservations.filter(
        (r) => r.id === params[0] && r.user_id === params[1]
      );
      return { rows, rowCount: rows.length };
    }

    if (normalized.startsWith('SELECT id FROM reservations WHERE id = $1 AND user_id = $2')) {
      const rows = state.reservations
        .filter((r) => r.id === params[0] && r.user_id === params[1])
        .map((r) => ({ id: r.id }));
      return { rows, rowCount: rows.length };
    }

    if (normalized.startsWith('SELECT id, room_id FROM reservations WHERE id = $1')) {
      const rows = state.reservations.filter(
        (r) => r.id === params[0] && (params[1] === undefined || r.user_id === params[1])
      );
      return { rows, rowCount: rows.length };
    }

    if (normalized.startsWith('SELECT id FROM billing WHERE reservation_id = $1')) {
      const rows = state.billing.filter((b) => b.reservation_id === params[0]);
      return { rows, rowCount: rows.length };
    }

    if (normalized.startsWith('INSERT INTO billing')) {
      const id = state.nextId.billing++;
      const row = {
        id,
        reservation_id: params[0],
        total_amount: params[1],
        billing_date: '2026-12-07'
      };
      state.billing.push(row);
      return { rows: [{ id }], rowCount: 1 };
    }

    if (normalized.startsWith('INSERT INTO payment')) {
      const id = state.nextId.payment++;
      state.payment.push({
        id,
        billing_id: params[0],
        payment_mode: params[1],
        payment_date: '2026-12-07'
      });
      return { rows: [{ id }], rowCount: 1 };
    }

    if (normalized.startsWith('SELECT id, submitted_at FROM reviews')) {
      const rows = state.reviews.filter((r) => r.reservation_id === params[0]);
      return { rows, rowCount: rows.length };
    }

    if (normalized.startsWith('SELECT id FROM reviews WHERE reservation_id = $1')) {
      const rows = state.reviews.filter((r) => r.reservation_id === params[0]);
      return { rows, rowCount: rows.length };
    }

    if (normalized.startsWith('INSERT INTO reviews')) {
      const id = state.nextId.reviews++;
      state.reviews.push({ id, reservation_id: params[0], submitted_at: new Date().toISOString() });
      return { rows: [{ id }], rowCount: 1 };
    }

    if (normalized.startsWith('DELETE FROM reservations WHERE id = $1')) {
      const idx = state.reservations.findIndex((r) => r.id === params[0]);
      if (idx !== -1) state.reservations.splice(idx, 1);
      state.billing = state.billing.filter((b) => b.reservation_id !== params[0]);
      state.reviews = state.reviews.filter((r) => r.reservation_id !== params[0]);
      return { rows: [], rowCount: idx !== -1 ? 1 : 0 };
    }

    if (normalized === 'SELECT COUNT(*)::int AS count FROM reservations') {
      return { rows: [{ count: state.reservations.length }], rowCount: 1 };
    }

    if (normalized.includes("SELECT COUNT(*)::int AS count FROM rooms WHERE status = 'available'")) {
      const count = state.rooms.filter((r) => r.status === 'available').length;
      return { rows: [{ count }], rowCount: 1 };
    }

    if (normalized.includes('AS total FROM billing')) {
      const total = state.billing.reduce((sum, b) => sum + Number(b.total_amount), 0);
      return { rows: [{ total }], rowCount: 1 };
    }

    if (normalized.includes('AS today_total FROM billing')) {
      const today_total = state.billing.reduce((sum, b) => sum + Number(b.total_amount), 0);
      return { rows: [{ today_total }], rowCount: 1 };
    }

    if (normalized.includes('FROM reservations r JOIN users u ON u.id = r.user_id')) {
      const rows = [...state.reservations]
        .sort((a, b) => b.id - a.id)
        .map((r) => {
          const user = state.users.find((u) => u.id === r.user_id);
          const room = state.rooms.find((rm) => rm.id === r.room_id);
          const bill = state.billing.find((b) => b.reservation_id === r.id);
          return {
            id: r.id,
            check_in: r.check_in,
            check_out: r.check_out,
            total: r.total,
            customer_name: user.name,
            room_number: room.room_number,
            room_price: room.price,
            billing_id: bill?.id || null
          };
        });
      return { rows, rowCount: rows.length };
    }

    if (normalized.includes('FROM billing b LEFT JOIN payment p')) {
      const rows = [...state.billing]
        .sort((a, b) => b.id - a.id)
        .map((b) => {
          const pay = state.payment.find((p) => p.billing_id === b.id);
          return { ...b, payment_mode: pay?.payment_mode || null };
        });
      return { rows, rowCount: rows.length };
    }

    throw new Error(`Unhandled mock SQL: ${normalized}`);
  }

  return {
    query: executeQuery,
    connect: async () => ({
      query: executeQuery,
      release: () => {}
    })
  };
}

async function request(baseUrl, path, { method = 'GET', body = null, token = null } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json();
  return { status: res.status, data };
}

test('pricing helpers calculate nights, totals, and AC/Non-AC types', () => {
  assert.equal(calculateNights('2026-11-13', '2026-11-17'), 4);
  assert.equal(calculateNights('2026-11-13', '2026-11-13'), 1);
  assert.deepEqual(calculateBookingTotal(1000, '2026-11-13', '2026-11-17'), {
    nights: 4,
    nightRate: 1000,
    total: 4000
  });
  assert.equal(getRoomTypeInfo(1200).room_type, 'Non-AC');
  assert.equal(getRoomTypeInfo(1500).room_type, 'AC');
});

test('Vercel api/index.js exports Express app function', () => {
  assert.equal(typeof vercelHandler, 'function');
});

test('getConnectionString resolves standard, prefixed, and component PG env vars', () => {
  assert.equal(
    getConnectionString({ DATABASE_URL: 'postgres://u:p@host/db' }),
    'postgres://u:p@host/db'
  );
  assert.equal(
    getConnectionString({ STORAGE_DATABASE_URL: 'postgres://u:p@neon.tech/db' }),
    'postgres://u:p@neon.tech/db'
  );
  assert.equal(
    getConnectionString({
      POSTGRES_HOST: 'db.example.com',
      POSTGRES_USER: 'admin',
      POSTGRES_PASSWORD: 'pw',
      POSTGRES_DATABASE: 'hotel'
    }),
    'postgres://admin:pw@db.example.com:5432/hotel'
  );
  assert.equal(getConnectionString({}), '');
});

test('End-to-end API flow with PostgreSQL pool', async () => {
  resetPoolForTests(createMockDbPool());
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Health check
    const health = await request(baseUrl, '/api/health');
    assert.equal(health.status, 200);
    assert.equal(health.data.database, 'PostgreSQL Connected');

    // 2. Register & login customer
    const reg = await request(baseUrl, '/api/auth/register', {
      method: 'POST',
      body: {
        name: 'Test Guest',
        email: 'guest@example.com',
        password: 'secret',
        confirm_password: 'secret'
      }
    });
    assert.equal(reg.status, 201);

    const custLogin = await request(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'guest@example.com', password: 'secret', role: 'customer' }
    });
    assert.equal(custLogin.status, 200);
    const customerToken = custLogin.data.token;

    // 3. Book Room 103 (1500/night) for 4 nights -> 6000
    const bookRes = await request(baseUrl, '/api/reservations', {
      method: 'POST',
      token: customerToken,
      body: { room_id: 2, check_in: '2026-11-13', check_out: '2026-11-17' }
    });
    assert.equal(bookRes.status, 201);
    assert.equal(bookRes.data.reservation.nights, 4);
    assert.equal(bookRes.data.reservation.total, 6000);
    const resId = bookRes.data.reservation.id;

    // 4. Pay for reservation
    const payRes = await request(baseUrl, '/api/billing/pay', {
      method: 'POST',
      token: customerToken,
      body: { reservation_id: resId, payment_mode: 'UPI' }
    });
    assert.equal(payRes.status, 201);
    assert.equal(payRes.data.total, 6000);

    // 5. Submit review
    const reviewPayload = { reservation_id: resId };
    for (let i = 1; i <= 10; i += 1) reviewPayload[`q${i}`] = 'Strongly Agree';
    const revRes = await request(baseUrl, '/api/reviews', {
      method: 'POST',
      token: customerToken,
      body: reviewPayload
    });
    assert.equal(revRes.status, 201);

    // 6. Admin login, dashboard check, and checkout
    const adminLogin = await request(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'admin@hotel.com', password: 'admin123', role: 'admin' }
    });
    assert.equal(adminLogin.status, 200);
    const adminToken = adminLogin.data.token;

    const dash = await request(baseUrl, '/api/admin/dashboard', { token: adminToken });
    assert.equal(dash.status, 200);
    assert.equal(dash.data.kpis.roomsBooked, 1);
    assert.equal(dash.data.kpis.totalRevenue, 6000);
    assert.equal(dash.data.activeBookings[0].room_type, 'AC');
    assert.equal(dash.data.activeBookings[0].nights, 4);

    const checkout = await request(baseUrl, `/api/admin/checkout/${resId}`, {
      method: 'POST',
      token: adminToken
    });
    assert.equal(checkout.status, 200);

    const roomsAfter = await request(baseUrl, '/api/rooms?status=available');
    assert.equal(roomsAfter.data.rooms.length, 2);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
