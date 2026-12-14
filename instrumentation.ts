export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const dns = await import("node:dns");
    dns.setDefaultResultOrder("ipv4first");
    if (process.env.NODE_ENV === "production" && !process.env.SESSION_SECRET) {
      console.warn(
        "[security] SESSION_SECRET تنظیم نشده است! از کلید پیش‌فرض ناامن استفاده می‌شود. حتماً یک مقدار تصادفی طولانی تنظیم کنید."
      );
    }
  }
}
