export const ROUTE_COLORS = [
  "#1b5fbf",
  "#0f9d76",
  "#f59e0b",
  "#8b5cf6",
  "#ef4444",
  "#06b6d4",
  "#ec4899",
  "#84cc16",
  "#f97316",
  "#14b8a6",
];

export function routeColor(i: number): string {
  return ROUTE_COLORS[i % ROUTE_COLORS.length];
}
