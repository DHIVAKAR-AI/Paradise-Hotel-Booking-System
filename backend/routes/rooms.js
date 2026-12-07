import { Router } from 'express';
import { query } from '../db/pool.js';
import { getRoomTypeInfo } from '../utils/pricing.js';

const router = Router();

/**
 * GET /api/rooms
 * Lists rooms ordered numerically by room_number. Optional ?status=available|booked.
 */
router.get('/', async (req, res, next) => {
  try {
    const { status } = req.query;
    const hasStatusFilter = status === 'available' || status === 'booked';

    const sql = hasStatusFilter
      ? 'SELECT id, room_number, price, status FROM rooms WHERE status = $1 ORDER BY CAST(room_number AS INTEGER) ASC'
      : 'SELECT id, room_number, price, status FROM rooms ORDER BY CAST(room_number AS INTEGER) ASC';

    const { rows } = await query(sql, hasStatusFilter ? [status] : []);
    const rooms = rows.map((room) => ({
      ...room,
      price: Number(room.price),
      ...getRoomTypeInfo(room.price)
    }));

    return res.json({ rooms });
  } catch (err) {
    return next(err);
  }
});

export default router;
