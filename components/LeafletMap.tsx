"use client";

import { useEffect, useMemo } from "react";
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { SimulationStop, Store, Warehouse } from "@/lib/types";

export interface MapRoute {
  id: number;
  name: string;
  color: string;
  geometry?: [number, number][];
  stops?: SimulationStop[];
  distance?: number;
  duration?: number;
}

export interface MapVehicle {
  id: number;
  name: string;
  color: string;
  location: [number, number];
  routeName?: string;
}

const WAREHOUSE_SVG = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21V8l9-5 9 5v13"/><path d="M7 21v-8h10v8"/><path d="M7 17h10"/></svg>`;
const TRUCK_SVG = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 17h4V5H2v12h3"/><path d="M20 17h2v-3.34a4 4 0 0 0-1.17-2.83L19 9h-5"/><circle cx="7.5" cy="17.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/></svg>`;

function MapEvents({ onClick }: { onClick?: (lat: number, lng: number) => void }) {
  const map = useMap();
  useEffect(() => {
    if (!onClick) return;
    const handler = (e: L.LeafletMouseEvent) => onClick(e.latlng.lat, e.latlng.lng);
    map.on("click", handler);
    return () => {
      map.off("click", handler);
    };
  }, [map, onClick]);
  return null;
}

function FitBounds({ points }: { points: [number, number][] }) {
  const map = useMap();
  const key = points.map((p) => `${p[0].toFixed(4)},${p[1].toFixed(4)}`).join("|");
  useEffect(() => {
    if (points.length === 0) return;
    const bounds = L.latLngBounds(points);
    map.fitBounds(bounds, { padding: [46, 46], maxZoom: 14 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return null;
}

export default function LeafletMap({
  center = [35.7219, 51.3347],
  warehouse,
  stores = [],
  routes = [],
  selectedRouteId = null,
  vehicles = [],
  onStoreClick,
  onMapClick,
  height = "480px",
  pickMode = false,
  pickPoint = null,
}: {
  center?: [number, number];
  warehouse?: Warehouse | null;
  stores?: Store[];
  routes?: MapRoute[];
  selectedRouteId?: number | null;
  vehicles?: MapVehicle[];
  onStoreClick?: (s: Store) => void;
  onMapClick?: (lat: number, lng: number) => void;
  height?: string | number;
  pickMode?: boolean;
  pickPoint?: [number, number] | null;
}) {
  const allPoints: [number, number][] = useMemo(() => {
    const pts: [number, number][] = [];
    if (warehouse) pts.push([warehouse.lat, warehouse.lng]);
    for (const s of stores) pts.push([s.lat, s.lng]);
    for (const r of routes) if (r.geometry?.length) pts.push(...r.geometry);
    return pts;
  }, [warehouse, stores, routes]);

  const fitPoints = selectedRouteId
    ? routes.find((r) => r.id === selectedRouteId)?.geometry || allPoints
    : allPoints;

  const warehouseIcon = L.divIcon({
    className: "",
    html: `<div style="width:40px;height:40px;border-radius:13px;background:#0f2c4c;border:3px solid #fff;display:flex;align-items:center;justify-content:center;box-shadow:0 6px 16px rgba(2,6,23,.35)">${WAREHOUSE_SVG}</div>`,
    iconSize: [40, 40],
    iconAnchor: [20, 20],
  });

  const storeIcon = L.divIcon({
    className: "",
    html: `<div style="width:22px;height:22px;border-radius:50%;background:#1b5fbf;border:3px solid #fff;box-shadow:0 2px 8px rgba(2,6,23,.3)"></div>`,
    iconSize: [22, 22],
    iconAnchor: [11, 11],
  });

  return (
    <div className="relative z-0 w-full overflow-hidden rounded-2xl border border-slate-200 shadow-sm" style={{ height }}>
      <MapContainer
        center={center}
        zoom={12}
        style={{ height: "100%", width: "100%" }}
        scrollWheelZoom
        attributionControl
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <MapEvents onClick={onMapClick} />
        <FitBounds points={fitPoints} />

        {warehouse && (
          <Marker position={[warehouse.lat, warehouse.lng]} icon={warehouseIcon} zIndexOffset={500}>
            <Popup>
              <div className="text-sm">
                <p className="font-bold text-navy-900">{warehouse.name}</p>
                <p className="text-xs text-slate-500">{warehouse.address}</p>
                <p className="num mt-1 text-[11px] text-slate-400">
                  {warehouse.lat.toFixed(5)}، {warehouse.lng.toFixed(5)}
                </p>
              </div>
            </Popup>
          </Marker>
        )}

        {stores.map((s) => (
          <Marker
            key={s.id}
            position={[s.lat, s.lng]}
            icon={storeIcon}
            zIndexOffset={200}
            eventHandlers={{
              click: () => onStoreClick?.(s),
            }}
          >
            <Popup>
              <div className="min-w-[180px] text-sm">
                <p className="font-bold text-navy-900">{s.name}</p>
                <p className="text-xs text-slate-500">{s.code} — {s.address}</p>
                <p className="mt-1 text-xs text-slate-500">
                  پنجره تحویل: {s.window_start} تا {s.window_end}
                </p>
                <p className="num mt-1 text-[11px] text-slate-400">
                  {s.lat.toFixed(5)}، {s.lng.toFixed(5)}
                </p>
              </div>
            </Popup>
          </Marker>
        ))}

        {routes.map((r) => {
          const selected = selectedRouteId === null || selectedRouteId === r.id;
          return (
            <div key={r.id}>
              {r.geometry && r.geometry.length > 1 && (
                <Polyline
                  positions={r.geometry}
                  pathOptions={{
                    color: r.color,
                    weight: selected ? 6 : 3,
                    opacity: selected ? 0.92 : 0.35,
                    lineCap: "round",
                    lineJoin: "round",
                  }}
                />
              )}
              {(r.stops || []).map((s, i) => (
                <Marker
                  key={`${r.id}-${s.stop_order}-${i}`}
                  position={[s.lat ?? 0, s.lng ?? 0]}
                  icon={L.divIcon({
                    className: "",
                    html: `<div style="width:24px;height:24px;border-radius:50%;background:${r.color};border:2.5px solid #fff;display:flex;align-items:center;justify-content:center;font-family:Vazirmatn;font-size:12px;font-weight:800;color:#fff;box-shadow:0 3px 10px rgba(2,6,23,.3)">${s.stop_order}</div>`,
                    iconSize: [24, 24],
                    iconAnchor: [12, 12],
                  })}
                  zIndexOffset={300}
                >
                  <Popup>
                    <div className="min-w-[170px] text-sm">
                      <p className="font-bold text-navy-900">
                        <span className="num ml-1 text-slate-400">{s.stop_order}.</span>
                        {s.store_name}
                      </p>
                      <p className="text-xs text-slate-500">
                        ورود: <span className="num">{s.arrival_time}</span>
                      </p>
                      <p className="text-xs text-slate-500">
                        پنجره: <span className="num">{s.window_start}</span> تا <span className="num">{s.window_end}</span>
                      </p>
                      {s.delay_minutes > 0 && (
                        <p className="num mt-1 text-xs font-semibold text-rose-600">
                          تأخیر: {Math.round(s.delay_minutes)} دقیقه
                        </p>
                      )}
                    </div>
                  </Popup>
                </Marker>
              ))}
            </div>
          );
        })}

        {pickPoint && (
          <Marker
            position={pickPoint}
            icon={L.divIcon({
              className: "",
              html: `<div style="width:28px;height:28px;border-radius:50% 50% 50% 0;background:#0f9d76;border:3px solid #fff;transform:rotate(-45deg);box-shadow:0 4px 12px rgba(2,6,23,.35)"></div>`,
              iconSize: [28, 28],
              iconAnchor: [14, 28],
            })}
            zIndexOffset={450}
          />
        )}

        {vehicles.map((v) => (
          <Marker
            key={v.id}
            position={v.location}
            icon={L.divIcon({
              className: "",
              html: `<div style="width:30px;height:30px;border-radius:50%;background:${v.color};border:3px solid #fff;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 12px rgba(2,6,23,.3)">${TRUCK_SVG}</div>`,
              iconSize: [30, 30],
              iconAnchor: [15, 15],
            })}
            zIndexOffset={400}
          >
            <Popup>
              <div className="text-sm">
                <p className="font-bold text-navy-900">{v.name}</p>
                {v.routeName && <p className="text-xs text-slate-500">{v.routeName}</p>}
              </div>
            </Popup>
          </Marker>
        ))}

      </MapContainer>
    </div>
  );
}
