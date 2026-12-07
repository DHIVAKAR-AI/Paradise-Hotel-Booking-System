import { Router } from 'express';
import { getClient, query } from '../db/pool.js';
import { requireAuth } from '../middleware/auth.js';
import { calculateBookingTotal, calculateNights, getRoomTypeInfo } from '../utils/pricing.js';

const router = Router();

/**
 * GET /api/reservations
 * Lists reservations belonging to the logged-in customer.
 */
router.get('/', requireAuth('customer'), async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { rows } = await query(
      `SELECT
         res.id,
         res.user_id,
         res.room_id,
         TO_CHAR(res.check_in, 'YYYY-MM-DD') AS check_in,
         TO_CHAR(res.check_out, 'YYYY-MM-DD') AS check_out,
         res.total,
         r.room_number,
         r.price AS room_price,
         b.id AS billing_id,
         p.payment_mode,
         rev.id AS review_id
       FROM reservations res
       JOIN rooms r ON res.room_id = r.id
       LEFT JOIN billing b ON b.reservation_id = res.id
       LEFT JOIN payment p ON p.billing_id = b.id
       LEFT JOIN reviews rev ON rev.reservation_id = res.id
       WHERE res.user_id = $1
       ORDER BY res.id DESC`,
      [userId]
    );

    const reservations = rows.map((row) => ({
      id: row.id,
      user_id: row.user_id,
      room_id: row.room_id,
      room_number: row.room_number,
      room_price: Number(row.room_price),
      check_in: row.check_in,
      check_out: row.check_out,
      nights: calculateNights(row.check_in, row.check_out),
      total: Number(row.total),
      paid: Boolean(row.billing_id),
      payment_mode: row.payment_mode || null,
      reviewed: Boolean(row.review_id),
      ...getRoomTypeInfo(row.room_price)
    }));

    return res.json({ reservations });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/reservations
 * Books an available room for the logged-in customer using dynamic night calculation.
 */
router.post('/', requireAuth('customer'), async (req, res, next) => {
  const client = await getClient();
  try {
    const userId = req.user.id;
    const roomId = Number.parseInt(req.body.room_id, 10);
    const checkIn = String(req.body.check_in || '').trim();
    const checkOut = String(req.body.check_out || '').trim();

    if (!roomId || !checkIn || !checkOut) {
      return res.status(400).json({ error: 'Room, check-in date, and check-out date are required.' });
    }

    await client.query('BEGIN');

    const roomRes = await client.query(
      `SELECT id, room_number, price FROM rooms WHERE id = $1 AND status = 'available' FOR UPDATE`,
      [roomId]
    );

    if (roomRes.rowCount === 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({
        error: 'Selected room is no longer available. Please choose another room.'
      });
    }

    const room = roomRes.rows[0];
    const { nights, nightRate, total } = calculateBookingTotal(room.price, checkIn, checkOut);

    const insertRes = await client.query(
      `INSERT INTO reservations (user_id, room_id, check_in, check_out, total)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id`,
      [userId, roomId, checkIn, checkOut, total]
    );

    await client.query(`UPDATE rooms SET status = 'booked' WHERE id = $1`, [roomId]);
    await client.query('COMMIT');

    const nightsLabel = nights === 1 ? '1 night' : `${nights} nights`;
    return res.status(201).json({
      message: `Room ${room.room_number} booked successfully! ${nightsLabel} × ₹${nightRate.toFixed(
        2
      )}/night = Total: ₹${total.toFixed(2)}. Complete payment below to confirm your stay.`,
      reservation: {
        id: insertRes.rows[0].id,
        room_id: roomId,
        room_number: room.room_number,
        check_in: checkIn,
        check_out: checkOut,
        nights,
        total
      }
    });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    return next(err);
  } finally {
    client.release();
  }
});

/**
 * DELETE /api/reservations/:id
 * Cancels a customer's reservation and marks the room available again.
 */
router.delete('/:id', requireAuth('customer'), async (req, res, next) => {
  const client = await getClient();
  try {
    const reservationId = Number.parseInt(req.params.id, 10);
    const userId = req.user.id;

    if (!reservationId) {
      return res.status(400).json({ error: 'Invalid reservation ID.' });
    }

    await client.query('BEGIN');

    const resLookup = await client.query(
      'SELECT id, room_id FROM reservations WHERE id = $1 AND user_id = $2 FOR UPDATE',
      [reservationId, userId]
    );

    if (resLookup.rowCount === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Reservation not found.' });
    }

    const roomId = resLookup.rows[0].room_id;
    await client.query('DELETE FROM reservations WHERE id = $1', [reservationId]);
    await client.query(`UPDATE rooms SET status = 'available' WHERE id = $1`, [roomId]);
    await client.query('COMMIT');

    return res.json({ message: `Reservation #${reservationId} cancelled successfully.` });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    return next(err);
  } finally {
    client.release();
  }
});

export default router;
