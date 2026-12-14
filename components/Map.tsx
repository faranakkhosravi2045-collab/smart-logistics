"use client";

import dynamic from "next/dynamic";
import type { ComponentProps } from "react";

const LeafletMap = dynamic(() => import("./LeafletMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[480px] w-full items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 text-sm text-slate-400">
      در حال بارگذاری نقشه…
    </div>
  ),
});

export default function Map(props: ComponentProps<typeof LeafletMap>) {
  return <LeafletMap {...props} />;
}
