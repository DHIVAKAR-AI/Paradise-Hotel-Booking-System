import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { getClient, query } from '../db/pool.js';
import { requireAuth } from '../middleware/auth.js';
import { calculateBookingTotal, calculateNights, getRoomTypeInfo } from '../utils/pricing.js';

const router = Router();

router.use(requireAuth('admin'));

/**
 * GET /api/admin/dashboard
 * Returns KPI counts, active bookings with AC/Non-AC & nights, available rooms, and billing reports.
 */
router.get('/dashboard', async (req, res, next) => {
  try {
    const [bookedCountRes, availCountRes, totalRevRes, todayRevRes, bookingsRes, roomsRes, billingRes] =
      await Promise.all([
        query('SELECT COUNT(*)::int AS count FROM reservations'),
        query(`SELECT COUNT(*)::int AS count FROM rooms WHERE status = 'available'`),
        query('SELECT COALESCE(SUM(total_amount), 0) AS total FROM billing'),
        query(
          'SELECT COALESCE(SUM(total_amount), 0) AS today_total FROM billing WHERE billing_date = CURRENT_DATE'
        ),
        query(`
          SELECT
            r.id,
            TO_CHAR(r.check_in, 'YYYY-MM-DD') AS check_in,
            TO_CHAR(r.check_out, 'YYYY-MM-DD') AS check_out,
            r.total,
            u.name AS customer_name,
            ro.room_number,
            ro.price AS room_price,
            b.id AS billing_id
          FROM reservations r
          JOIN users u ON u.id = r.user_id
          JOIN rooms ro ON ro.id = r.room_id
          LEFT JOIN billing b ON b.reservation_id = r.id
          ORDER BY r.id DESC
        `),
        query(`
          SELECT id, room_number, price, status
          FROM rooms
          WHERE status = 'available'
          ORDER BY CAST(room_number AS INTEGER) ASC
        `),
        query(`
          SELECT
            b.id,
            b.reservation_id,
            b.total_amount,
            TO_CHAR(b.billing_date, 'YYYY-MM-DD') AS billing_date,
            p.payment_mode
          FROM billing b
          LEFT JOIN payment p ON p.billing_id = b.id
          ORDER BY b.id DESC
          LIMIT 8
        `)
      ]);

    const activeBookings = bookingsRes.rows.map((row) => ({
      id: row.id,
      customer_name: row.customer_name,
      room_number: row.room_number,
      room_price: Number(row.room_price),
      check_in: row.check_in,
      check_out: row.check_out,
      nights: calculateNights(row.check_in, row.check_out),
      total: Number(row.total),
      paid: Boolean(row.billing_id),
      ...getRoomTypeInfo(row.room_price)
    }));

    const availableRooms = roomsRes.rows.map((room) => ({
      ...room,
      price: Number(room.price),
      ...getRoomTypeInfo(room.price)
    }));

    const billingReports = billingRes.rows.map((b) => ({
      id: b.id,
      reservation_id: b.reservation_id,
      total_amount: Number(b.total_amount),
      billing_date: b.billing_date,
      payment_mode: b.payment_mode || 'Paid'
    }));

    return res.json({
      kpis: {
        roomsBooked: bookedCountRes.rows[0].count,
        availableRooms: availCountRes.rows[0].count,
        totalRevenue: Number(totalRevRes.rows[0].total || 0),
        todayRevenue: Number(todayRevRes.rows[0].today_total || 0)
      },
      activeBookings,
      availableRooms,
      billingReports
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/admin/bookings
 * Walk-in or phone booking created by admin.
 */
router.post('/bookings', async (req, res, next) => {
  const client = await getClient();
  try {
    const customerName = String(req.body.customer_name || '').trim();
    const phone = String(req.body.customer_phone || '').trim();
    const checkIn = String(req.body.check_in || '').trim();
    const checkOut = String(req.body.check_out || '').trim();
    const roomId = Number.parseInt(req.body.room_id, 10);
    const paymentStatus = req.body.payment_status === 'paid' ? 'paid' : 'pending';

    if (!customerName || !phone || !checkIn || !checkOut || !roomId) {
      return res.status(400).json({ error: 'All booking fields are required.' });
    }

    await client.query('BEGIN');

    const roomRes = await client.query(
      `SELECT id, room_number, price FROM rooms WHERE id = $1 AND status = 'available' FOR UPDATE`,
      [roomId]
    );

    if (roomRes.rowCount === 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'Selected room is no longer available.' });
    }

    const room = roomRes.rows[0];
    const { nights, nightRate, total } = calculateBookingTotal(room.price, checkIn, checkOut);

    const cleanPhone = phone.replace(/[^0-9]/g, '');
    const guestEmail = `walkin_${cleanPhone || Date.now()}@hotelparadise.com`;

    const existingUser = await client.query('SELECT id FROM users WHERE email = $1', [guestEmail]);
    let userId;
    if (existingUser.rowCount > 0) {
      userId = existingUser.rows[0].id;
    } else {
      const guestPass = await bcrypt.hash(`walkin_${Date.now()}`, 8);
      const newUser = await client.query(
        `INSERT INTO users (name, email, password, role)
         VALUES ($1, $2, $3, 'customer')
         RETURNING id`,
        [customerName, guestEmail, guestPass]
      );
      userId = newUser.rows[0].id;
    }

    const resInsert = await client.query(
      `INSERT INTO reservations (user_id, room_id, check_in, check_out, total)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id`,
      [userId, roomId, checkIn, checkOut, total]
    );
    const reservationId = resInsert.rows[0].id;

    await client.query(`UPDATE rooms SET status = 'booked' WHERE id = $1`, [roomId]);

    if (paymentStatus === 'paid') {
      const billingRes = await client.query(
        `INSERT INTO billing (reservation_id, total_amount, billing_date)
         VALUES ($1, $2, CURRENT_DATE)
         RETURNING id`,
        [reservationId, total]
      );
      await client.query(
        `INSERT INTO payment (billing_id, payment_mode, payment_date)
         VALUES ($1, 'Paid at Desk (Cash/Card)', CURRENT_DATE)`,
        [billingRes.rows[0].id]
      );
    }

    await client.query('COMMIT');

    const nightsLabel = nights === 1 ? '1 night' : `${nights} nights`;
    return res.status(201).json({
      message: `Success! Room ${room.room_number} booked for ${customerName} (${nightsLabel} × ₹${nightRate.toFixed(
        2
      )}/night = Total: ₹${total.toFixed(2)}) (Res #${reservationId}).`,
      reservation_id: reservationId
    });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    return next(err);
  } finally {
    client.release();
  }
});

/**
 * POST /api/admin/checkout/:id
 * Checks out a guest, clears active reservation, and marks room available.
 */
router.post('/checkout/:id', async (req, res, next) => {
  const client = await getClient();
  try {
    const reservationId = Number.parseInt(req.params.id, 10);
    if (!reservationId) {
      return res.status(400).json({ error: 'Invalid reservation ID.' });
    }

    await client.query('BEGIN');

    const lookup = await client.query(
      'SELECT id, room_id FROM reservations WHERE id = $1 FOR UPDATE',
      [reservationId]
    );
    if (lookup.rowCount === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Reservation not found.' });
    }

    const roomId = lookup.rows[0].room_id;
    await client.query('DELETE FROM reservations WHERE id = $1', [reservationId]);
    await client.query(`UPDATE rooms SET status = 'available' WHERE id = $1`, [roomId]);
    await client.query('COMMIT');

    return res.json({
      message: 'Guest checked out successfully. Room status reverted to Available.'
    });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    return next(err);
  } finally {
    client.release();
  }
});

export default router;
