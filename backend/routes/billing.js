import { Router } from 'express';
import { getClient } from '../db/pool.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

/**
 * POST /api/billing/pay
 * Completes payment for a customer's reservation.
 */
router.post('/pay', requireAuth('customer'), async (req, res, next) => {
  const client = await getClient();
  try {
    const reservationId = Number.parseInt(req.body.reservation_id, 10);
    const paymentMode = String(req.body.payment_mode || '').trim();
    const userId = req.user.id;

    if (!reservationId || !paymentMode) {
      return res.status(400).json({ error: 'Reservation ID and payment method are required.' });
    }

    await client.query('BEGIN');

    const resLookup = await client.query(
      'SELECT id, total FROM reservations WHERE id = $1 AND user_id = $2 FOR UPDATE',
      [reservationId, userId]
    );

    if (resLookup.rowCount === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Reservation not found. Payment failed.' });
    }

    const billingCheck = await client.query(
      'SELECT id FROM billing WHERE reservation_id = $1',
      [reservationId]
    );
    if (billingCheck.rowCount > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'Payment has already been completed for this reservation.' });
    }

    const total = Number(resLookup.rows[0].total);
    const billingRes = await client.query(
      `INSERT INTO billing (reservation_id, total_amount, billing_date)
       VALUES ($1, $2, CURRENT_DATE)
       RETURNING id`,
      [reservationId, total]
    );

    const billingId = billingRes.rows[0].id;
    await client.query(
      `INSERT INTO payment (billing_id, payment_mode, payment_date)
       VALUES ($1, $2, CURRENT_DATE)`,
      [billingId, paymentMode]
    );

    await client.query('COMMIT');

    return res.status(201).json({
      message: `Payment of ₹${total.toFixed(2)} completed successfully via ${paymentMode}.`,
      billing_id: billingId,
      total
    });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    return next(err);
  } finally {
    client.release();
  }
});

export default router;
