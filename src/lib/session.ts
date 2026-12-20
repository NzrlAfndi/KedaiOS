import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export type StaffRole = "kasir" | "dapur" | "admin";

export interface SessionUser {
  username: string;
  name: string;
  role: StaffRole;
}

export const SESSION_COOKIE = "kedaios_session";
export const TABLE_SESSION_COOKIE = "kedaios_table_session";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 8; // 8 jam per shift
const TABLE_SESSION_MAX_AGE_SECONDS = 60 * 60 * 4; // 4 jam sesi meja

export interface TableSession {
  tableNum: string;
  token: string;
}

function getAuthSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (secret && secret.length >= 16) return secret;
  if (process.env.NODE_ENV !== "production") {
    return "kedaios-dev-only-insecure-secret-change-me";
  }
  throw new Error("AUTH_SECRET belum dikonfigurasi di environment.");
}

function signPayload(payload: string): string {
  return createHmac("sha256", getAuthSecret()).update(payload).digest("base64url");
}

export function createSessionToken(user: SessionUser): string {
  const payload = Buffer.from(
    JSON.stringify({
      ...user,
      exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SECONDS,
    })
  ).toString("base64url");
  return `${payload}.${signPayload(payload)}`;
}

export function verifySessionToken(token: string | undefined | null): SessionUser | null {
  if (!token) return null;
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;

  const expected = Buffer.from(signPayload(payload));
  const candidate = Buffer.from(signature);
  if (expected.length !== candidate.length) return null;
  if (!timingSafeEqual(expected, candidate)) return null;

  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      username?: unknown;
      name?: unknown;
      role?: unknown;
      exp?: unknown;
    };
    if (typeof data.exp !== "number" || data.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    if (
      typeof data.username !== "string" ||
      typeof data.name !== "string" ||
      (data.role !== "kasir" && data.role !== "dapur" && data.role !== "admin")
    ) {
      return null;
    }
    return { username: data.username, name: data.name, role: data.role };
  } catch {
    return null;
  }
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  };
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  return verifySessionToken(cookieStore.get(SESSION_COOKIE)?.value);
}

export function createTableSessionToken(tableNum: string, token: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      kind: "table",
      tableNum,
      token,
      exp: Math.floor(Date.now() / 1000) + TABLE_SESSION_MAX_AGE_SECONDS,
    })
  ).toString("base64url");
  return `${payload}.${signPayload(payload)}`;
}

export function verifyTableSessionToken(token: string | undefined | null): TableSession | null {
  if (!token) return null;
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;

  const expected = Buffer.from(signPayload(payload));
  const candidate = Buffer.from(signature);
  if (expected.length !== candidate.length) return null;
  if (!timingSafeEqual(expected, candidate)) return null;

  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      kind?: unknown;
      tableNum?: unknown;
      token?: unknown;
      exp?: unknown;
    };
    if (
      data.kind !== "table" ||
      typeof data.tableNum !== "string" ||
      typeof data.token !== "string" ||
      typeof data.exp !== "number" ||
      data.exp < Math.floor(Date.now() / 1000)
    ) {
      return null;
    }
    return { tableNum: data.tableNum, token: data.token };
  } catch {
    return null;
  }
}

export function tableSessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: TABLE_SESSION_MAX_AGE_SECONDS,
  };
}

export async function getTableSession(): Promise<TableSession | null> {
  const cookieStore = await cookies();
  return verifyTableSessionToken(cookieStore.get(TABLE_SESSION_COOKIE)?.value);
}
