export interface VrpStop {
  storeId: number;
  name: string;
  lat: number;
  lng: number;
  weight: number;
  volume: number;
  windowStart: number;
  windowEnd: number;
  priority: number;
  serviceTime: number;
  orderIds: number[];
}

export interface VrpVehicle {
  id: number;
  name: string;
  code: string;
  capacityWeight: number;
  capacityVolume: number;
  fixedCost: number;
  costPerKm: number;
  speed: number;
}

export interface VrpOptions {
  startTime: number;
  serviceTime: number;
  maxStops: number;
  maxDelay: number;
  mode: "cost" | "time" | "balanced";
  costWeight: number;
  timeWeight: number;
  timeValuePerMin: number;
  stopCost: number;
}

export interface VrpRoute {
  vehicleId: number;
  vehicleName: string;
  stops: number[];
  distance: number;
  returnDistance: number;
  duration: number;
  returnDuration: number;
  cost: number;
  loadWeight: number;
  loadVolume: number;
  arrivals: number[];
  delays: number[];
  feasible: boolean;
}

export interface VrpResult {
  routes: VrpRoute[];
  baselineCost: number;
  optimizedCost: number;
  savingPct: number;
  totalDistance: number;
  totalDuration: number;
  unassigned: { storeId: number; name: string; reason: string }[];
  delays: { storeId: number; name: string; delay: number }[];
}

interface Eval {
  distance: number;
  returnDistance: number;
  duration: number;
  returnDuration: number;
  arrivals: number[];
  delays: number[];
  maxDelay: number;
  totalDelay: number;
}

function routeDistance(order: number[], d: number[][]): { total: number; returnLeg: number } {
  if (!order.length) return { total: 0, returnLeg: 0 };
  let dist = 0;
  let prev = 0;
  for (const s of order) {
    dist += d[prev][s + 1];
    prev = s + 1;
  }
  const returnLeg = d[prev][0];
  return { total: dist + returnLeg, returnLeg };
}

function evaluate(order: number[], vehicle: VrpVehicle, stops: VrpStop[], d: number[][], opts: VrpOptions): Eval {
  const arrivals: number[] = [];
  const delays: number[] = [];
  let time = opts.startTime;
  let prev = 0;
  let total = 0;
  for (const s of order) {
    const legDist = d[prev][s + 1];
    total += legDist;
    const travel = (legDist / 1000 / vehicle.speed) * 60;
    time += travel;
    const st = stops[s];
    const arrival = time;
    const serviceStart = Math.max(arrival, st.windowStart);
    const delay = Math.max(0, arrival - st.windowEnd);
    arrivals.push(arrival);
    delays.push(delay);
    time = serviceStart + st.serviceTime;
    prev = s + 1;
  }
  const returnLeg = d[prev][0];
  total += returnLeg;
  const retTravel = (returnLeg / 1000 / vehicle.speed) * 60;
  time += retTravel;
  return {
    distance: total,
    returnDistance: returnLeg,
    duration: time - opts.startTime,
    returnDuration: retTravel,
    arrivals,
    delays,
    maxDelay: delays.length ? Math.max(...delays) : 0,
    totalDelay: delays.reduce((a, b) => a + b, 0),
  };
}

function routeCost(evalRes: Eval, vehicle: VrpVehicle, order: number[], opts: VrpOptions): number {
  return vehicle.fixedCost + (evalRes.distance / 1000) * vehicle.costPerKm + order.length * opts.stopCost;
}

function scoreOf(evalRes: Eval, vehicle: VrpVehicle, order: number[], opts: VrpOptions): number {
  const cost = routeCost(evalRes, vehicle, order, opts);
  const timeValue = evalRes.duration * opts.timeValuePerMin;
  return opts.costWeight * cost + opts.timeWeight * timeValue;
}

function loadOf(order: number[], stops: VrpStop[]): { w: number; v: number } {
  let w = 0;
  let v = 0;
  for (const s of order) {
    w += stops[s].weight;
    v += stops[s].volume;
  }
  return { w, v };
}

function twoOpt(order: number[], vehicle: VrpVehicle, stops: VrpStop[], d: number[][], opts: VrpOptions): number[] {
  if (order.length < 3) return order;
  let best = [...order];
  let bestEval = evaluate(best, vehicle, stops, d, opts);
  let bestScore = scoreOf(bestEval, vehicle, best, opts);
  let improved = true;
  let guardIterations = 0;
  while (improved && guardIterations < 25) {
    improved = false;
    guardIterations++;
    for (let i = 0; i < best.length - 1; i++) {
      for (let j = i + 1; j < best.length; j++) {
        const candidate = [...best];
        const seg = candidate.slice(i, j + 1).reverse();
        candidate.splice(i, seg.length, ...seg);
        const ev = evaluate(candidate, vehicle, stops, d, opts);
        if (ev.maxDelay > opts.maxDelay) continue;
        const sc = scoreOf(ev, vehicle, candidate, opts);
        if (sc + 1 < bestScore) {
          best = candidate;
          bestScore = sc;
          bestEval = ev;
          improved = true;
        }
      }
    }
    // or-opt: move single stop to another position
    for (let from = 0; from < best.length; from++) {
      for (let to = 0; to < best.length; to++) {
        if (from === to) continue;
        const candidate = best.filter((_, idx) => idx !== from);
        candidate.splice(to, 0, best[from]);
        const ev = evaluate(candidate, vehicle, stops, d, opts);
        if (ev.maxDelay > opts.maxDelay) continue;
        const sc = scoreOf(ev, vehicle, candidate, opts);
        if (sc + 1 < bestScore) {
          best = candidate;
          bestScore = sc;
          bestEval = ev;
          improved = true;
        }
      }
    }
  }
  return best;
}

function savingsRoutes(stops: VrpStop[], d: number[][], maxW: number, maxV: number, opts: VrpOptions): number[][] {
  const routes: number[][] = stops.map((_, i) => [i]);
  if (stops.length > 40) return routes;
  const savings: { i: number; j: number; s: number }[] = [];
  for (let i = 0; i < stops.length; i++) {
    for (let j = i + 1; j < stops.length; j++) {
      const s = d[0][i + 1] + d[0][j + 1] - d[i + 1][j + 1];
      savings.push({ i, j, s });
    }
  }
  savings.sort((a, b) => b.s - a.s);
  for (const { i, j } of savings) {
    const ri = routes.findIndex((r) => r[r.length - 1] === i);
    const rj = routes.findIndex((r) => r[0] === j);
    const riRev = routes.findIndex((r) => r[r.length - 1] === j);
    const rjRev = routes.findIndex((r) => r[0] === i);
    let merged: number[] | null = null;
    let dropIdx = -1;
    if (ri >= 0 && rj >= 0 && ri !== rj) {
      merged = [...routes[ri], ...routes[rj]];
      dropIdx = rj;
    } else if (riRev >= 0 && rjRev >= 0 && riRev !== rjRev) {
      merged = [...routes[riRev], ...routes[rjRev]];
      dropIdx = rjRev;
    }
    if (!merged) continue;
    if (merged.length > opts.maxStops) continue;
    const load = loadOf(merged, stops);
    if (load.w > maxW + 0.001 || load.v > maxV + 0.001) continue;
    // check time windows with a fast vehicle so a slow vehicle is not the blocker
    const probe: VrpVehicle = {
      id: 0,
      name: "probe",
      code: "probe",
      capacityWeight: maxW,
      capacityVolume: maxV,
      fixedCost: 0,
      costPerKm: 0,
      speed: 60,
    };
    const ev = evaluate(merged, probe, stops, d, opts);
    if (ev.maxDelay > opts.maxDelay) continue;
    const keepIdx = ri >= 0 && rj >= 0 && ri !== rj ? ri : riRev;
    routes[keepIdx] = merged;
    routes.splice(dropIdx, 1);
  }
  return routes;
}

function nearestNeighborOrder(route: number[], d: number[][]): number[] {
  if (route.length <= 2) return route;
  const remaining = [...route];
  const out: number[] = [];
  let prev = 0;
  while (remaining.length) {
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let k = 0; k < remaining.length; k++) {
      const dist = d[prev][remaining[k] + 1];
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = k;
      }
    }
    const next = remaining.splice(bestIdx, 1)[0];
    out.push(next);
    prev = next + 1;
  }
  return out;
}

export function solveVrp(
  stops: VrpStop[],
  vehicles: VrpVehicle[],
  matrix: number[][],
  opts: VrpOptions
): VrpResult {
  if (!stops.length) {
    return {
      routes: [],
      baselineCost: 0,
      optimizedCost: 0,
      savingPct: 0,
      totalDistance: 0,
      totalDuration: 0,
      unassigned: [],
      delays: [],
    };
  }
  const d = matrix;
  const maxW = Math.max(...vehicles.map((v) => v.capacityWeight));
  const maxV = Math.max(...vehicles.map((v) => v.capacityVolume));
  const clusters = savingsRoutes(stops, d, maxW, maxV, opts);

  // assign vehicles: biggest clusters first, best weighted score
  const free = [...vehicles];
  const assigned: { order: number[]; vehicle: VrpVehicle }[] = [];
  const unassigned: { storeId: number; name: string; reason: string }[] = [];
  const sorted = [...clusters].sort((a, b) => loadOf(b, stops).w - loadOf(a, stops).w);

  for (const order of sorted) {
    const load = loadOf(order, stops);
    const candidates = free.filter((v) => v.capacityWeight + 0.001 >= load.w && v.capacityVolume + 0.001 >= load.v);
    if (!candidates.length) {
      for (const s of order) unassigned.push({ storeId: stops[s].storeId, name: stops[s].name, reason: "خودروی آزاد با ظرفیت کافی یافت نشد" });
      continue;
    }
    let bestV: VrpVehicle = candidates[0];
    let bestScore = Infinity;
    for (const v of candidates) {
      const ev = evaluate(order, v, stops, d, opts);
      const sc = scoreOf(ev, v, order, opts);
      if (sc < bestScore) {
        bestScore = sc;
        bestV = v;
      }
    }
    free.splice(free.indexOf(bestV), 1);
    assigned.push({ order, vehicle: bestV });
  }

  // baseline: each store served by a separate round trip (no route consolidation).
  // This is the realistic "before optimization" scenario used for the savings KPI.
  let baselineCost = 0;
  stops.forEach((st, idx) => {
    let best = Infinity;
    for (const v of vehicles) {
      if (v.capacityWeight + 0.001 < st.weight || v.capacityVolume + 0.001 < st.volume) continue;
      const roundTrip = (d[0][idx + 1] / 1000) * 2;
      const c = v.fixedCost + roundTrip * v.costPerKm + opts.stopCost;
      if (c < best) best = c;
    }
    if (Number.isFinite(best)) baselineCost += best;
  });

  // optimize each route
  const routes: VrpRoute[] = [];
  let optimizedCost = 0;
  const delays: { storeId: number; name: string; delay: number }[] = [];
  for (const { order, vehicle } of assigned) {
    const optimized = twoOpt(order, vehicle, stops, d, opts);
    const ev = evaluate(optimized, vehicle, stops, d, opts);
    const load = loadOf(optimized, stops);
    const cost = routeCost(ev, vehicle, optimized, opts);
    optimizedCost += cost;
    optimized.forEach((s, idx) => {
      if (ev.delays[idx] > 0) delays.push({ storeId: stops[s].storeId, name: stops[s].name, delay: ev.delays[idx] });
    });
    routes.push({
      vehicleId: vehicle.id,
      vehicleName: vehicle.name,
      stops: optimized,
      distance: ev.distance,
      returnDistance: ev.returnDistance,
      duration: ev.duration,
      returnDuration: ev.returnDuration,
      cost,
      loadWeight: load.w,
      loadVolume: load.v,
      arrivals: ev.arrivals,
      delays: ev.delays,
      feasible: ev.maxDelay <= opts.maxDelay,
    });
  }

  const savingPct = baselineCost > 0 ? ((baselineCost - optimizedCost) / baselineCost) * 100 : 0;

  return {
    routes,
    baselineCost,
    optimizedCost,
    savingPct,
    totalDistance: routes.reduce((a, r) => a + r.distance, 0),
    totalDuration: routes.reduce((a, r) => a + r.duration, 0),
    unassigned,
    delays,
  };
}

export function modeWeights(
  mode: "cost" | "time" | "balanced",
  costWeight: number,
  timeWeight: number
): { costWeight: number; timeWeight: number } {
  if (mode === "cost") return { costWeight: 1, timeWeight: 0 };
  if (mode === "time") return { costWeight: 0, timeWeight: 1 };
  const sum = (costWeight || 0) + (timeWeight || 0) || 1;
  return { costWeight: costWeight / sum, timeWeight: timeWeight / sum };
}

export function minutesToClock(minutes: number): string {
  const m = Math.round(minutes) % 1440;
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return `${String(h).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

export function parseClock(value: string, fallback = 0): number {
  const [h, m] = String(value || "")
    .split(":")
    .map((x) => Number(x));
  if (!Number.isFinite(h) || !Number.isFinite(m)) return fallback;
  return h * 60 + m;
}
