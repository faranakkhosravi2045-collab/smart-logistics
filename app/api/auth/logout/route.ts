import { SESSION_COOKIE } from "@/lib/auth";
import { cookies } from "next/headers";
import { guard } from "@/lib/http";

export async function POST() {
  return guard(async () => {
    (await cookies()).delete(SESSION_COOKIE);
    return Response.json({ ok: true });
  });
}
