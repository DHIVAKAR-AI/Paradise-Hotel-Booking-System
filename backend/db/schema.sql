-- Hotel Paradise PostgreSQL Schema & Initial Seed

CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL DEFAULT 'customer' CHECK (role IN ('admin', 'customer')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS rooms (
    id SERIAL PRIMARY KEY,
    room_number VARCHAR(10) NOT NULL UNIQUE,
    price DECIMAL(10, 2) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'booked'))
);

CREATE TABLE IF NOT EXISTS reservations (
    id SERIAL PRIMARY KEY,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    room_id INT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
    check_in DATE NOT NULL,
    check_out DATE NOT NULL,
    total DECIMAL(10, 2) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS billing (
    id SERIAL PRIMARY KEY,
    reservation_id INT NOT NULL UNIQUE REFERENCES reservations(id) ON DELETE CASCADE,
    total_amount DECIMAL(10, 2) NOT NULL,
    billing_date DATE NOT NULL DEFAULT CURRENT_DATE
);

CREATE TABLE IF NOT EXISTS payment (
    id SERIAL PRIMARY KEY,
    billing_id INT NOT NULL REFERENCES billing(id) ON DELETE CASCADE,
    payment_mode VARCHAR(50) NOT NULL,
    payment_date DATE NOT NULL DEFAULT CURRENT_DATE
);

CREATE TABLE IF NOT EXISTS reviews (
    id SERIAL PRIMARY KEY,
    reservation_id INT NOT NULL UNIQUE REFERENCES reservations(id) ON DELETE CASCADE,
    q1 VARCHAR(100),
    q2 VARCHAR(100),
    q3 VARCHAR(100),
    q4 VARCHAR(100),
    q5 VARCHAR(100),
    q6 VARCHAR(100),
    q7 VARCHAR(100),
    q8 VARCHAR(100),
    q9 VARCHAR(100),
    q10 VARCHAR(100),
    submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Seed default rooms (101-140)
INSERT INTO rooms (room_number, price, status) VALUES
('101', 1000.00, 'available'),
('102', 1200.00, 'available'),
('103', 1500.00, 'available'),
('104', 1000.00, 'available'),
('105', 1800.00, 'available'),
('106', 1100.00, 'available'),
('107', 1400.00, 'available'),
('108', 2000.00, 'available'),
('109', 1600.00, 'available'),
('110', 1700.00, 'available'),
('111', 1500.00, 'available'),
('112', 1600.00, 'available'),
('113', 1700.00, 'available'),
('114', 1800.00, 'available'),
('115', 1900.00, 'available'),
('116', 2000.00, 'available'),
('117', 2100.00, 'available'),
('118', 2200.00, 'available'),
('119', 2300.00, 'available'),
('120', 2400.00, 'available'),
('121', 2500.00, 'available'),
('122', 2600.00, 'available'),
('123', 2700.00, 'available'),
('124', 2800.00, 'available'),
('125', 2900.00, 'available'),
('126', 3000.00, 'available'),
('127', 3100.00, 'available'),
('128', 3200.00, 'available'),
('129', 3300.00, 'available'),
('130', 3400.00, 'available'),
('131', 3500.00, 'available'),
('132', 3600.00, 'available'),
('133', 3700.00, 'available'),
('134', 3800.00, 'available'),
('135', 3900.00, 'available'),
('136', 4000.00, 'available'),
('137', 4100.00, 'available'),
('138', 4200.00, 'available'),
('139', 4300.00, 'available'),
('140', 4400.00, 'available')
ON CONFLICT (room_number) DO NOTHING;
