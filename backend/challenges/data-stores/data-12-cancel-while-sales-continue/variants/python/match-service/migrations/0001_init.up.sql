-- Established ShowSpot schema (Chapters 1–3 / Part B). Amounts in integer cents.
CREATE TABLE IF NOT EXISTS cities (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS venues (
  id TEXT PRIMARY KEY,
  city_id TEXT NOT NULL REFERENCES cities(id),
  name TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS screens (
  id TEXT PRIMARY KEY,
  venue_id TEXT NOT NULL REFERENCES venues(id),
  name TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS seats (
  id TEXT PRIMARY KEY,
  screen_id TEXT NOT NULL REFERENCES screens(id),
  row_label TEXT NOT NULL,
  seat_number INT NOT NULL,
  category TEXT NOT NULL DEFAULT 'standard'
);
CREATE TABLE IF NOT EXISTS movies (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  runtime_min INT NOT NULL DEFAULT 120
);
CREATE TABLE IF NOT EXISTS shows (
  id TEXT PRIMARY KEY,
  screen_id TEXT NOT NULL REFERENCES screens(id),
  movie_id TEXT NOT NULL REFERENCES movies(id),
  starts_at TIMESTAMPTZ NOT NULL,
  base_price_cents INT NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'scheduled',
  seats_sold INT NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS show_seat_prices (
  show_id TEXT NOT NULL REFERENCES shows(id),
  category TEXT NOT NULL,
  price_cents INT NOT NULL,
  PRIMARY KEY (show_id, category)
);
CREATE TABLE IF NOT EXISTS customers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT
);
CREATE TABLE IF NOT EXISTS bookings (
  id TEXT PRIMARY KEY,
  show_id TEXT NOT NULL REFERENCES shows(id),
  customer_id TEXT NOT NULL REFERENCES customers(id),
  status TEXT NOT NULL DEFAULT 'confirmed',
  total_cents INT NOT NULL DEFAULT 0,
  code TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  hold_expires_at TIMESTAMPTZ
);
CREATE TABLE IF NOT EXISTS booking_seats (
  booking_id TEXT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  seat_id TEXT NOT NULL REFERENCES seats(id),
  PRIMARY KEY (booking_id, seat_id)
);
CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY,
  booking_id TEXT REFERENCES bookings(id),
  amount_cents INT NOT NULL,
  status TEXT NOT NULL DEFAULT 'captured',
  idempotency_key TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS refunds (
  id TEXT PRIMARY KEY,
  booking_id TEXT NOT NULL REFERENCES bookings(id),
  payment_id TEXT NOT NULL REFERENCES payments(id),
  amount_cents INT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS app_meta (
  id INT PRIMARY KEY,
  service_name TEXT NOT NULL
);
INSERT INTO app_meta (id, service_name) VALUES (1, 'booking-service')
  ON CONFLICT (id) DO NOTHING;
