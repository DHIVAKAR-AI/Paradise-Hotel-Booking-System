import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { query } from './db/pool.js';
import authRoutes from './routes/auth.js';
import roomsRoutes from './routes/rooms.js';
import reservationsRoutes from './routes/reservations.js';
import billingRoutes from './routes/billing.js';
import reviewsRoutes from './routes/reviews.js';
import adminRoutes from './routes/admin.js';

const app = express();

app.use(cors());
app.use(express.json());

// Health check & PostgreSQL verification endpoint
app.get('/api/health', async (req, res) => {
  try {
    await query('SELECT 1');
    return res.json({
      status: 'ok',
      database: 'PostgreSQL Connected',
      runtime: 'Node.js'
    });
  } catch (err) {
    return res.status(500).json({
      status: 'error',
      database: 'PostgreSQL Disconnected',
      message: err.message
    });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/rooms', roomsRoutes);
app.use('/api/reservations', reservationsRoutes);
app.use('/api/billing', billingRoutes);
app.use('/api/reviews', reviewsRoutes);
app.use('/api/admin', adminRoutes);

// API 404 handler
app.use('/api', (req, res) => {
  res.status(404).json({ error: `API route not found: ${req.method} ${req.originalUrl}` });
});

// Global error handler
app.use((err, req, res, _next) => {
  console.error('API Error:', err);
  res.status(err.status || 500).json({
    error: err.message || 'Internal server error'
  });
});

export default app;
