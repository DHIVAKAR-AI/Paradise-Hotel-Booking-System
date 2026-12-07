# Paradise Hotel Booking System

A full-stack luxury hotel reservation and management platform built with **React**, **Node.js (Express)**, and **PostgreSQL**, structured for one-click deployment on **Vercel**.

## Tech Stack

- **Frontend:** React 18, React Router, Vite, Bootstrap 5, Custom Dark/Light Gold Luxury Theme (`frontend/`)
- **Backend:** Node.js, Express, JWT Authentication, `bcryptjs` (`backend/` + Vercel serverless entry `api/index.js`)
- **Database:** PostgreSQL (`pg` pool with SSL support for Neon, Vercel Postgres, Supabase, or local PostgreSQL; schema in `backend/db/schema.sql`)

## Project Structure

```text
├── api/
│   └── index.js              # Vercel serverless entry exporting the Express app
├── backend/
│   ├── app.js                # Express app & API route mounting
│   ├── server.js             # Local Node.js server entry
│   ├── db/
│   │   ├── pool.js           # PostgreSQL connection pool + auto schema initialization
│   │   ├── schema.sql        # PostgreSQL tables & seed data (40 rooms)
│   │   └── init.js           # Optional manual schema/seed CLI script
│   ├── middleware/
│   │   └── auth.js           # Stateless JWT auth middleware
│   ├── routes/
│   │   ├── auth.js           # Register, login, profile
│   │   ├── rooms.js          # Room catalog & AC/Non-AC classification
│   │   ├── reservations.js   # Customer bookings & cancellations
│   │   ├── billing.js        # Payment processing
│   │   ├── reviews.js        # 10-question guest feedback survey
│   │   └── admin.js          # Admin KPIs, walk-in bookings, checkouts & reports
│   └── utils/
│       └── pricing.js        # Dynamic night-based total & AC/Non-AC helpers
├── frontend/
│   ├── public/images/        # Hotel photography assets
│   └── src/
│       ├── pages/            # Home, Explore, Customer Portal, Admin Panel, Review
│       ├── components/       # Theme toggle, QR code card
│       ├── context/          # ThemeContext & AuthContext
│       ├── services/         # API client
│       └── styles/theme.css  # Dark & Light Gold luxury theme
├── package.json
└── vercel.json               # Vercel build, output, and API/SPA rewrite rules
```

## Deploying to Vercel

1. Push this repository to GitHub.
2. Create a PostgreSQL database (for example, **Neon** via Vercel Marketplace Storage or **Supabase**).
3. Import the GitHub repository into **Vercel**:
   - Keep **Root Directory** as `.` (empty / repository root — do **not** set it to `frontend`).
   - Leave **Install Command** and **Build Command** at their defaults (`vercel.json` handles them).
4. Add the following **Environment Variables** in Vercel Project Settings:
   - `DATABASE_URL` — Your PostgreSQL connection string (e.g. `postgres://user:pass@host/db?sslmode=require`)
   - `JWT_SECRET` — A strong random secret string for signing JWT tokens
5. Deploy! On the first API request, the backend automatically creates all PostgreSQL tables, seeds the 40 hotel rooms (`101`–`140`), and creates the default admin account (`admin@hotel.com` / `admin123`).

## Running Locally

1. Copy `.env.example` to `.env` and set your PostgreSQL `DATABASE_URL`:
   ```bash
   cp .env.example .env
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. (Optional) Initialize & seed the PostgreSQL database manually:
   ```bash
   npm run db:init
   ```
4. Start both the Node.js API (`http://127.0.0.1:5000`) and React Vite dev server (`http://127.0.0.1:5173`):
   ```bash
   npm run dev
   ```

## Default Admin Credentials

- **URL:** `/admin`
- **Email:** `admin@hotel.com`
- **Password:** `admin123`
