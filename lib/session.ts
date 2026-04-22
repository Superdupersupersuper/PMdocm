import { cookies } from "next/headers";
import { SESSION_COOKIE, verifySession } from "./auth";

// Next.js 16 docs note that the `proxy` (née middleware) can be silently bypassed
// by Server Functions on routes a matcher excludes. To be safe, any Server
// Action or server-side read that touches sensitive data MUST call this first.
export async function requireAdmin(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  const payload = await verifySession(token);
  if (!payload) {
    throw new Error("Unauthorized");
  }
}
