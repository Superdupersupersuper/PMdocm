import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  SESSION_COOKIE,
  checkAdminPassword,
  sessionCookieOptions,
  signSession,
} from "@/lib/auth";

const loginSchema = z.object({
  password: z.string().min(1),
  next: z.string().optional(),
});

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid body" }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid body" }, { status: 400 });
  }

  if (!checkAdminPassword(parsed.data.password)) {
    // Same error whether the password is wrong or anything else, to avoid
    // leaking timing hints beyond the constant-time check itself.
    return NextResponse.json({ error: "invalid password" }, { status: 401 });
  }

  const token = await signSession();
  const next = safeNextPath(parsed.data.next);
  const res = NextResponse.json({ ok: true, next });
  res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions(isProd()));
  return res;
}

function isProd() {
  return process.env.NODE_ENV === "production";
}

function safeNextPath(candidate: string | undefined): string {
  if (!candidate || !candidate.startsWith("/") || candidate.startsWith("//")) {
    return "/";
  }
  return candidate;
}
