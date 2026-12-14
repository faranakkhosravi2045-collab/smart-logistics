export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const dns = await import("node:dns");
    dns.setDefaultResultOrder("ipv4first");
    if (!process.env.SESSION_SECRET) console.warn("[security] SESSION_SECRET is not set");
    const { getDb } = await import("./lib/db");
    getDb().catch(() => {});
  }
}
