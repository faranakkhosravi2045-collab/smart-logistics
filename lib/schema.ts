export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS schema_migrations (
  version INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO schema_migrations (version, name) VALUES (1, 'initial-schema') ON CONFLICT (version) DO NOTHING;

CREATE TABLE IF NOT EXISTS users (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'operator',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value JSONB,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS warehouses (
  id BIGSERIAL PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  address TEXT,
  manager TEXT,
  phone TEXT,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  is_sample BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS products (
  id BIGSERIAL PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  category TEXT,
  unit TEXT NOT NULL DEFAULT 'عدد',
  weight_per_unit DOUBLE PRECISION NOT NULL DEFAULT 0,
  volume_per_unit DOUBLE PRECISION NOT NULL DEFAULT 0,
  purchase_price DOUBLE PRECISION NOT NULL DEFAULT 0,
  min_stock DOUBLE PRECISION NOT NULL DEFAULT 0,
  is_sample BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS inventory (
  id BIGSERIAL PRIMARY KEY,
  warehouse_id BIGINT NOT NULL REFERENCES warehouses(id) ON DELETE CASCADE,
  product_id BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  qty DOUBLE PRECISION NOT NULL DEFAULT 0,
  reserved_qty DOUBLE PRECISION NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (warehouse_id, product_id)
);

CREATE TABLE IF NOT EXISTS inventory_transactions (
  id BIGSERIAL PRIMARY KEY,
  warehouse_id BIGINT NOT NULL REFERENCES warehouses(id) ON DELETE CASCADE,
  product_id BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  tx_type TEXT NOT NULL CHECK (tx_type IN ('in','out','adjust','reserve','release')),
  qty DOUBLE PRECISION NOT NULL,
  ref_type TEXT,
  ref_id BIGINT,
  note TEXT,
  user_id BIGINT REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS stores (
  id BIGSERIAL PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  manager TEXT,
  phone TEXT,
  address TEXT,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  window_start TEXT NOT NULL DEFAULT '08:00',
  window_end TEXT NOT NULL DEFAULT '17:00',
  notes TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  is_sample BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS orders (
  id BIGSERIAL PRIMARY KEY,
  number TEXT NOT NULL UNIQUE,
  store_id BIGINT NOT NULL REFERENCES stores(id),
  status TEXT NOT NULL DEFAULT 'registered'
    CHECK (status IN ('registered','pending','approved','ready','shipping','delivered','cancelled')),
  priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('high','normal','low')),
  requested_date DATE,
  requested_time TEXT,
  reserved_at TIMESTAMPTZ,
  note TEXT,
  is_sample BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS order_items (
  id BIGSERIAL PRIMARY KEY,
  order_id BIGINT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id BIGINT NOT NULL REFERENCES products(id),
  qty DOUBLE PRECISION NOT NULL,
  unit TEXT,
  unit_weight DOUBLE PRECISION NOT NULL DEFAULT 0,
  unit_volume DOUBLE PRECISION NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS vehicles (
  id BIGSERIAL PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'وانت',
  capacity_weight DOUBLE PRECISION NOT NULL DEFAULT 1000,
  capacity_volume DOUBLE PRECISION NOT NULL DEFAULT 10,
  fixed_cost DOUBLE PRECISION NOT NULL DEFAULT 0,
  cost_per_km DOUBLE PRECISION NOT NULL DEFAULT 0,
  avg_speed DOUBLE PRECISION NOT NULL DEFAULT 45,
  traffic_speed DOUBLE PRECISION NOT NULL DEFAULT 30,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive')),
  driver_name TEXT,
  driver_phone TEXT,
  is_sample BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS simulations (
  id BIGSERIAL PRIMARY KEY,
  title TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  priority_mode TEXT NOT NULL DEFAULT 'cost'
    CHECK (priority_mode IN ('cost','time','balanced')),
  cost_weight NUMERIC(5,2) NOT NULL DEFAULT 0.6,
  time_weight NUMERIC(5,2) NOT NULL DEFAULT 0.4,
  routing_engine TEXT NOT NULL DEFAULT 'osrm',
  distance_mode TEXT NOT NULL DEFAULT 'road',
  departure_time TEXT NOT NULL DEFAULT '08:00',
  service_time INTEGER NOT NULL DEFAULT 10,
  traffic_mode TEXT NOT NULL DEFAULT 'normal',
  total_distance DOUBLE PRECISION NOT NULL DEFAULT 0,
  total_duration DOUBLE PRECISION NOT NULL DEFAULT 0,
  baseline_cost DOUBLE PRECISION NOT NULL DEFAULT 0,
  optimized_cost DOUBLE PRECISION NOT NULL DEFAULT 0,
  saving_pct DOUBLE PRECISION NOT NULL DEFAULT 0,
  vehicles_used INTEGER NOT NULL DEFAULT 0,
  stores_covered INTEGER NOT NULL DEFAULT 0,
  orders_count INTEGER NOT NULL DEFAULT 0,
  delays_count INTEGER NOT NULL DEFAULT 0,
  params JSONB,
  snapshot JSONB,
  is_sample BOOLEAN NOT NULL DEFAULT FALSE,
  user_id BIGINT REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS simulation_orders (
  simulation_id BIGINT NOT NULL REFERENCES simulations(id) ON DELETE CASCADE,
  order_id BIGINT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  PRIMARY KEY (simulation_id, order_id)
);

CREATE TABLE IF NOT EXISTS simulation_routes (
  id BIGSERIAL PRIMARY KEY,
  simulation_id BIGINT NOT NULL REFERENCES simulations(id) ON DELETE CASCADE,
  route_index INTEGER NOT NULL,
  vehicle_id BIGINT REFERENCES vehicles(id),
  vehicle_snapshot JSONB,
  distance DOUBLE PRECISION NOT NULL DEFAULT 0,
  return_distance DOUBLE PRECISION NOT NULL DEFAULT 0,
  duration DOUBLE PRECISION NOT NULL DEFAULT 0,
  return_duration DOUBLE PRECISION NOT NULL DEFAULT 0,
  cost DOUBLE PRECISION NOT NULL DEFAULT 0,
  load_weight DOUBLE PRECISION NOT NULL DEFAULT 0,
  load_volume DOUBLE PRECISION NOT NULL DEFAULT 0,
  stops_count INTEGER NOT NULL DEFAULT 0,
  delivered_count INTEGER NOT NULL DEFAULT 0,
  UNIQUE (simulation_id, route_index)
);

CREATE TABLE IF NOT EXISTS simulation_stops (
  id BIGSERIAL PRIMARY KEY,
  simulation_id BIGINT NOT NULL REFERENCES simulations(id) ON DELETE CASCADE,
  route_id BIGINT NOT NULL REFERENCES simulation_routes(id) ON DELETE CASCADE,
  stop_order INTEGER NOT NULL,
  store_id BIGINT NOT NULL REFERENCES stores(id),
  order_ids BIGINT[],
  distance_from_prev DOUBLE PRECISION NOT NULL DEFAULT 0,
  duration_from_prev DOUBLE PRECISION NOT NULL DEFAULT 0,
  arrival_time TEXT,
  window_start TEXT,
  window_end TEXT,
  delay_minutes DOUBLE PRECISION NOT NULL DEFAULT 0,
  is_served BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS route_geometries (
  id BIGSERIAL PRIMARY KEY,
  simulation_id BIGINT NOT NULL REFERENCES simulations(id) ON DELETE CASCADE,
  route_id BIGINT NOT NULL REFERENCES simulation_routes(id) ON DELETE CASCADE,
  geometry JSONB,
  distance DOUBLE PRECISION NOT NULL DEFAULT 0,
  duration DOUBLE PRECISION NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS trips (
  id BIGSERIAL PRIMARY KEY,
  vehicle_id BIGINT NOT NULL REFERENCES vehicles(id),
  simulation_id BIGINT REFERENCES simulations(id) ON DELETE SET NULL,
  route_index INTEGER,
  started_at TIMESTAMPTZ,
  finished_at TIMESTAMPTZ,
  distance DOUBLE PRECISION NOT NULL DEFAULT 0,
  duration DOUBLE PRECISION NOT NULL DEFAULT 0,
  cost DOUBLE PRECISION NOT NULL DEFAULT 0,
  stores_count INTEGER NOT NULL DEFAULT 0,
  is_sample BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS deliveries (
  id BIGSERIAL PRIMARY KEY,
  order_id BIGINT NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
  trip_id BIGINT REFERENCES trips(id),
  qty DOUBLE PRECISION NOT NULL DEFAULT 0,
  delivered_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  note TEXT,
  user_id BIGINT REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS cost_records (
  id BIGSERIAL PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('manual','auto','baseline','optimized')),
  vehicle_fixed DOUBLE PRECISION NOT NULL DEFAULT 0,
  distance DOUBLE PRECISION NOT NULL DEFAULT 0,
  cost_per_km DOUBLE PRECISION NOT NULL DEFAULT 0,
  tolls DOUBLE PRECISION NOT NULL DEFAULT 0,
  stops DOUBLE PRECISION NOT NULL DEFAULT 0,
  extras DOUBLE PRECISION NOT NULL DEFAULT 0,
  vehicles_count INTEGER NOT NULL DEFAULT 1,
  total DOUBLE PRECISION NOT NULL DEFAULT 0,
  simulation_id BIGINT REFERENCES simulations(id) ON DELETE SET NULL,
  note TEXT,
  user_id BIGINT REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id BIGSERIAL PRIMARY KEY,
  entity TEXT NOT NULL,
  entity_id TEXT,
  action TEXT NOT NULL,
  old_data JSONB,
  new_data JSONB,
  user_id BIGINT REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_orders_store ON orders(store_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at);
CREATE INDEX IF NOT EXISTS idx_inv_tx_product ON inventory_transactions(product_id);
CREATE INDEX IF NOT EXISTS idx_inv_tx_created ON inventory_transactions(created_at);
CREATE INDEX IF NOT EXISTS idx_stops_sim ON simulation_stops(simulation_id);
CREATE INDEX IF NOT EXISTS idx_geom_sim ON route_geometries(simulation_id);
CREATE INDEX IF NOT EXISTS idx_trips_created ON trips(created_at);
CREATE INDEX IF NOT EXISTS idx_cost_created ON cost_records(created_at);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at);
`;
