import { Router } from 'express';
import { query } from '../db/pool.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

/**
 * GET /api/reviews/:reservationId
 * Checks whether a review has already been submitted for a reservation.
 */
router.get('/:reservationId', requireAuth('customer'), async (req, res, next) => {
  try {
    const reservationId = Number.parseInt(req.params.reservationId, 10);
    if (!reservationId) {
      return res.status(400).json({ error: 'Invalid reservation ID.' });
    }

    const resLookup = await query(
      'SELECT id FROM reservations WHERE id = $1 AND user_id = $2',
      [reservationId, req.user.id]
    );
    if (resLookup.rowCount === 0) {
      return res.status(404).json({ error: 'Reservation not found.' });
    }

    const reviewRes = await query(
      'SELECT id, submitted_at FROM reviews WHERE reservation_id = $1',
      [reservationId]
    );

    return res.json({
      already_submitted: reviewRes.rowCount > 0,
      review: reviewRes.rows[0] || null
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/reviews
 * Submits the 10-question customer feedback survey.
 */
router.post('/', requireAuth('customer'), async (req, res, next) => {
  try {
    const reservationId = Number.parseInt(req.body.reservation_id, 10);
    if (!reservationId) {
      return res.status(400).json({ error: 'Reservation ID is required.' });
    }

    const resLookup = await query(
      'SELECT id FROM reservations WHERE id = $1 AND user_id = $2',
      [reservationId, req.user.id]
    );
    if (resLookup.rowCount === 0) {
      return res.status(404).json({ error: 'Reservation not found.' });
    }

    const existing = await query('SELECT id FROM reviews WHERE reservation_id = $1', [
      reservationId
    ]);
    if (existing.rowCount > 0) {
      return res.status(409).json({
        error: 'Review has already been submitted for this reservation.'
      });
    }

    const answers = [];
    for (let i = 1; i <= 10; i += 1) {
      const val = String(req.body[`q${i}`] || '').trim();
      if (!val) {
        return res.status(400).json({ error: `Please answer question Q${i}.` });
      }
      answers.push(val);
    }

    await query(
      `INSERT INTO reviews (reservation_id, q1, q2, q3, q4, q5, q6, q7, q8, q9, q10)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [reservationId, ...answers]
    );

    return res.status(201).json({
      message: 'Thank you for your valuable feedback! We hope to welcome you again soon.'
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
