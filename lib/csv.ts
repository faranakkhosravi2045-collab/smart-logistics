export function csvCell(value: any): string {
  if (value === null || value === undefined) return "";
  let s = typeof value === "object" ? JSON.stringify(value) : String(value);
  if (s.length > 32000) s = s.slice(0, 32000);
  if (/[",\n\r]/.test(s)) s = `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function toCsv(headers: string[], rows: any[][]): string {
  const head = headers.map(csvCell).join(",");
  const body = rows.map((r) => r.map(csvCell).join(",")).join("\r\n");
  return "\uFEFF" + head + "\r\n" + body;
}

export function csvResponse(filename: string, headers: string[], rows: any[][]): Response {
  const csv = toCsv(headers, rows);
  return new Response(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}.csv"; filename*=UTF-8''${encodeURIComponent(filename + ".csv")}`,
      "Cache-Control": "no-store",
    },
  });
}
