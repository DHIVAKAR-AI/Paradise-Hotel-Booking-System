import { Router } from 'express';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { query } from '../db/pool.js';
import { requireAuth, signToken } from '../middleware/auth.js';

const router = Router();

/**
 * POST /api/auth/register
 * Registers a new customer account.
 */
router.post('/register', async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const confirmPassword = req.body.confirm_password;

    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required.' });
    }

    if (confirmPassword !== undefined && password !== String(confirmPassword)) {
      return res.status(400).json({ error: 'Passwords do not match. Please verify your passwords.' });
    }

    const existing = await query('SELECT id FROM users WHERE LOWER(email) = LOWER($1)', [email]);
    if (existing.rowCount > 0) {
      return res.status(409).json({ error: 'Email is already registered. Please login.' });
    }

    const hashed = await bcrypt.hash(password, 10);
    const { rows } = await query(
      `INSERT INTO users (name, email, password, role)
       VALUES ($1, $2, $3, 'customer')
       RETURNING id, name, email, role`,
      [name, email, hashed]
    );

    const user = rows[0];
    return res.status(201).json({
      message: 'Account registered successfully! Please log in below.',
      user
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/auth/login
 * Authenticates either customer or admin and issues a JWT token.
 */
router.post('/login', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const role = req.body.role ? String(req.body.role) : null;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const params = role ? [email, role] : [email];
    const sql = role
      ? 'SELECT id, name, email, password, role FROM users WHERE LOWER(email) = LOWER($1) AND role = $2'
      : 'SELECT id, name, email, password, role FROM users WHERE LOWER(email) = LOWER($1)';

    const { rows } = await query(sql, params);
    const userRow = rows[0];

    if (!userRow) {
      return res.status(401).json({
        error:
          role === 'admin'
            ? 'Invalid admin credentials. Please verify your email and password.'
            : 'Invalid email or password. Please try again.'
      });
    }

    let valid = false;
    if (userRow.password.startsWith('$2')) {
      valid = await bcrypt.compare(password, userRow.password);
    } else {
      // Support legacy MD5 hashes seamlessly and upgrade to bcrypt on login
      const md5Hash = crypto.createHash('md5').update(password).digest('hex');
      if (md5Hash === userRow.password) {
        valid = true;
        const upgraded = await bcrypt.hash(password, 10);
        await query('UPDATE users SET password = $1 WHERE id = $2', [upgraded, userRow.id]);
      }
    }

    if (!valid) {
      return res.status(401).json({
        error:
          role === 'admin'
            ? 'Invalid admin credentials. Please verify your email and password.'
            : 'Invalid email or password. Please try again.'
      });
    }

    const user = {
      id: userRow.id,
      name: userRow.name,
      email: userRow.email,
      role: userRow.role
    };
    const token = signToken(user);

    return res.json({ token, user });
  } catch (err) {
    return next(err);
  }
});

/**
 * GET /api/auth/me
 * Returns current authenticated user profile.
 */
router.get('/me', requireAuth(), (req, res) => {
  res.json({ user: req.user });
});

export default router;
