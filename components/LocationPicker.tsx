"use client";

import { useState } from "react";
import Map from "@/components/Map";

export default function LocationPicker({
  lat,
  lng,
  onChange,
  height = 260,
}: {
  lat: number;
  lng: number;
  onChange: (lat: number, lng: number) => void;
  height?: number;
}) {
  const has = lat !== 0 && lng !== 0;
  const [localLat, setLocalLat] = useState(String(lat || ""));
  const [localLng, setLocalLng] = useState(String(lng || ""));

  const apply = () => {
    const la = Number(localLat);
    const lo = Number(localLng);
    if (Number.isFinite(la) && Number.isFinite(lo)) onChange(la, lo);
  };

  return (
    <div className="space-y-2">
      <Map
        center={[has ? lat : 35.7219, has ? lng : 51.3347]}
        height={height}
        pickMode
        pickPoint={has ? [lat, lng] : null}
        onMapClick={(la, lo) => {
          onChange(la, lo);
          setLocalLat(la.toFixed(6));
          setLocalLng(lo.toFixed(6));
        }}
      />
      <div className="grid grid-cols-[1fr_1fr_auto] gap-2">
        <div>
          <label className="label">عرض جغرافیایی</label>
          <input
            className="input num"
            dir="ltr"
            value={localLat}
            onChange={(e) => setLocalLat(e.target.value)}
            placeholder="35.7219"
          />
        </div>
        <div>
          <label className="label">طول جغرافیایی</label>
          <input
            className="input num"
            dir="ltr"
            value={localLng}
            onChange={(e) => setLocalLng(e.target.value)}
            placeholder="51.3347"
          />
        </div>
        <div className="flex items-end">
          <button className="btn-ghost" onClick={apply} type="button">
            اعمال
          </button>
        </div>
      </div>
      <p className="text-[11px] text-slate-400">
        روی نقشه کلیک کنید یا مختصات را دستی وارد کنید. مختصات باید در محدوده جغرافیایی معتبر باشد.
      </p>
    </div>
  );
}
