export type Role = "admin" | "operator";

export interface User {
  id: number;
  name: string;
  username: string;
  role: Role;
  is_active: boolean;
  created_at: string;
}

export type Settings = Record<string, any>;

export interface Warehouse {
  id: number;
  code: string;
  name: string;
  address?: string;
  manager?: string;
  phone?: string;
  lat: number;
  lng: number;
  is_default: boolean;
  is_sample: boolean;
}

export interface Product {
  id: number;
  code: string;
  name: string;
  category?: string;
  unit: string;
  weight_per_unit: number;
  volume_per_unit: number;
  purchase_price: number;
  min_stock: number;
  is_sample: boolean;
}

export interface InventoryItem extends Product {
  warehouse_id: number;
  qty: number;
  reserved_qty: number;
  available: number;
}

export interface InventoryTransaction {
  id: number;
  warehouse_id: number;
  product_id: number;
  tx_type: "in" | "out" | "adjust" | "reserve" | "release";
  qty: number;
  ref_type?: string;
  ref_id?: number;
  note?: string;
  user_id?: number;
  created_at: string;
  product_name?: string;
  product_code?: string;
  warehouse_name?: string;
  user_name?: string;
}

export interface Store {
  id: number;
  code: string;
  name: string;
  manager?: string;
  phone?: string;
  address?: string;
  lat: number;
  lng: number;
  window_start: string;
  window_end: string;
  notes?: string;
  is_active: boolean;
  is_sample: boolean;
  created_at: string;
  orders_count?: number;
  orders_qty?: number;
  delivered_count?: number;
}

export type OrderStatus =
  | "registered"
  | "pending"
  | "approved"
  | "ready"
  | "shipping"
  | "delivered"
  | "cancelled";

export interface OrderItem {
  id: number;
  order_id: number;
  product_id: number;
  qty: number;
  unit: string;
  unit_weight: number;
  unit_volume: number;
  product_name?: string;
  product_code?: string;
}

export interface Order {
  id: number;
  number: string;
  store_id: number;
  status: OrderStatus;
  priority: "high" | "normal" | "low";
  requested_date?: string;
  requested_time?: string;
  reserved_at?: string | null;
  note?: string;
  is_sample: boolean;
  created_at: string;
  updated_at: string;
  store_name?: string;
  store_code?: string;
  items_count?: number;
  total_qty?: number;
  total_weight?: number;
  total_volume?: number;
  items?: OrderItem[];
}

export interface Vehicle {
  id: number;
  code: string;
  name: string;
  type: string;
  capacity_weight: number;
  capacity_volume: number;
  fixed_cost: number;
  cost_per_km: number;
  avg_speed: number;
  traffic_speed: number;
  status: "active" | "inactive";
  driver_name?: string;
  driver_phone?: string;
  is_sample: boolean;
  trips_count?: number;
  total_distance?: number;
  total_cost?: number;
}

export interface SimulationStop {
  id?: number;
  stop_order: number;
  store_id: number;
  store_name?: string;
  order_ids: number[];
  distance_from_prev: number;
  duration_from_prev: number;
  arrival_time: string;
  window_start: string;
  window_end: string;
  delay_minutes: number;
  is_served: boolean;
  lat?: number;
  lng?: number;
}

export interface SimulationRoute {
  id?: number;
  route_index: number;
  vehicle_id?: number;
  vehicle_name?: string;
  vehicle_code?: string;
  vehicle_snapshot?: Record<string, any>;
  distance: number;
  return_distance: number;
  duration: number;
  return_duration: number;
  cost: number;
  load_weight: number;
  load_volume: number;
  stops_count: number;
  delivered_count?: number;
  stops: SimulationStop[];
  geometry?: [number, number][];
}

export interface Simulation {
  id: number;
  title?: string;
  created_at: string;
  priority_mode: "cost" | "time" | "balanced";
  cost_weight: number;
  time_weight: number;
  routing_engine: string;
  distance_mode: string;
  departure_time: string;
  service_time: number;
  traffic_mode: string;
  total_distance: number;
  total_duration: number;
  baseline_cost: number;
  optimized_cost: number;
  saving_pct: number;
  vehicles_used: number;
  stores_covered: number;
  orders_count: number;
  delays_count: number;
  params?: Record<string, any>;
  is_sample: boolean;
  routes?: SimulationRoute[];
  orders?: { id: number; number: string; store_name: string; qty: number }[];
  scenarios?: { mode: string; label: string; cost: number; duration: number }[];
  unassigned?: { store_name: string; reason: string }[];
  warning?: string | null;
}

export interface Trip {
  id: number;
  vehicle_id: number;
  vehicle_name?: string;
  simulation_id?: number;
  route_index?: number;
  started_at?: string;
  finished_at?: string;
  distance: number;
  duration: number;
  cost: number;
  stores_count: number;
  is_sample: boolean;
  created_at: string;
}

export interface CostRecord {
  id: number;
  kind: "manual" | "auto" | "baseline" | "optimized";
  vehicle_fixed: number;
  distance: number;
  cost_per_km: number;
  tolls: number;
  stops: number;
  extras: number;
  vehicles_count: number;
  total: number;
  simulation_id?: number;
  note?: string;
  created_at: string;
}

export interface AuditLog {
  id: number;
  entity: string;
  entity_id?: string;
  action: string;
  old_data?: any;
  new_data?: any;
  user_id?: number;
  created_at: string;
  user_name?: string;
}

export interface MapRoute {
  simulation_id: number;
  simulation_created_at: string;
  route_index: number;
  vehicle_id: number;
  vehicle_name: string;
  distance: number;
  return_distance: number;
  duration: number;
  return_duration: number;
  cost: number;
  stops_count: number;
  geometry?: [number, number][];
  stops: SimulationStop[];
}
