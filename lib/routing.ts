import https from "node:https";
import type { PGlite } from "@electric-sql/pglite";

export interface Point {
  lat: number;
  lng: number;
}

export interface RoadMatrix {
  distances: number[][];
  durations: number[][];
  engine: "osrm" | "estimated";
  note?: string;
}

const OSRM_BASE = process.env.OSRM_BASE || "https://router.project-osrm.org";
const cache = new Map<string, RoadMatrix>();

function getJson(url: string, timeoutMs = 15000): Promise<any> {
  return new Promise((resolve, reject) => {
    const req = https.get(
      url,
      {
        family: 4,
        headers: { "User-Agent": "SmartLogistics/1.0", Accept: "application/json" },
      } as any,
      (res) => {
        if (res.statusCode && (res.statusCode < 200 || res.statusCode >= 300)) {
          res.resume();
          reject(new Error(`HTTP ${res.statusCode}`));
          return;
        }
        let data = "";
        res.setEncoding("utf8");
        res.on("data", (c) => (data += c));
        res.on("end", () => {
          try {
            resolve(JSON.parse(data));
          } catch (e) {
            reject(e);
          }
        });
      }
    );
    req.on("error", reject);
    req.setTimeout(timeoutMs, () => req.destroy(new Error("timeout")));
  });
}

export function haversineMeters(a: Point, b: Point): number {
  const R = 6371000;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const la1 = (a.lat * Math.PI) / 180;
  const la2 = (b.lat * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function estimatedMatrix(points: Point[]): RoadMatrix {
  const n = points.length;
  const distances: number[][] = [];
  const durations: number[][] = [];
  for (let i = 0; i < n; i++) {
    distances.push([]);
    durations.push([]);
    for (let j = 0; j < n; j++) {
      const d = i === j ? 0 : haversineMeters(points[i], points[j]) * 1.35;
      distances[i].push(Math.round(d));
      durations[i].push(Math.round((d / 1000 / 40) * 3600));
    }
  }
  return {
    distances,
    durations,
    engine: "estimated",
    note: "سرویس مسیریابی در دسترس نبود؛ فاصله‌ها بر اساس فاصله هوایی و ضریب جاده‌ای ۱٫۳۵ تخمین زده شده‌اند.",
  };
}

export async function roadMatrix(points: Point[]): Promise<RoadMatrix> {
  const key = points.map((p) => `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`).join("|");
  const hit = cache.get(key);
  if (hit) return hit;

  const coords = points.map((p) => `${p.lng},${p.lat}`).join(";");
  const url = `${OSRM_BASE}/table/v1/driving/${coords}?annotations=distance,duration`;
  try {
    const json = await getJson(url);
    if (json.code !== "Ok" || !json.distances || !json.durations) throw new Error(`OSRM ${json.code}`);
    const matrix: RoadMatrix = {
      distances: json.distances,
      durations: json.durations,
      engine: "osrm",
    };
    cache.set(key, matrix);
    return matrix;
  } catch (e) {
    console.warn("[routing] OSRM unavailable, using estimates:", (e as Error).message);
    return estimatedMatrix(points);
  }
}

export interface RoadLeg {
  distance: number;
  duration: number;
  coordinates: [number, number][];
}

export async function roadGeometry(points: Point[]): Promise<RoadLeg | null> {
  if (points.length < 2) return null;
  const coords = points.map((p) => `${p.lng},${p.lat}`).join(";");
  const url = `${OSRM_BASE}/route/v1/driving/${coords}?overview=full&geometries=geojson&steps=false`;
  try {
    const json = await getJson(url, 20000);
    if (json.code !== "Ok" || !json.routes?.length) return null;
    const route = json.routes[0];
    const raw: number[][] = route.geometry?.coordinates || [];
    return {
      distance: route.distance || 0,
      duration: route.duration || 0,
      coordinates: raw.map(([lng, lat]) => [lat, lng] as [number, number]),
    };
  } catch {
    return null;
  }
}

export async function storeGeometry(
  db: PGlite,
  simulationId: number,
  routeId: number,
  geometry: [number, number][],
  distance: number,
  duration: number
): Promise<void> {
  await db.query(
    "INSERT INTO route_geometries (simulation_id, route_id, geometry, distance, duration) VALUES ($1,$2,$3::jsonb,$4,$5)",
    [simulationId, routeId, JSON.stringify(geometry), distance, duration]
  );
}

export async function getRouteGeometries(db: PGlite, simulationId: number): Promise<Record<number, [number, number][]>> {
  const res = await db.query("SELECT route_id, geometry FROM route_geometries WHERE simulation_id = $1", [simulationId]);
  const out: Record<number, [number, number][]> = {};
  for (const r of res.rows as any[]) out[r.route_id] = r.geometry || [];
  return out;
}
