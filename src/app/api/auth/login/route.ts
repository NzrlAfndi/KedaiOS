import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/password";
import {
  SESSION_COOKIE,
  createSessionToken,
  sessionCookieOptions,
  type StaffRole,
} from "@/lib/session";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const username = String(body.username || "").trim().toLowerCase();
    const password = String(body.password || "");

    if (!username || !password) {
      return NextResponse.json(
        { error: "Username dan password wajib diisi." },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({ where: { username } });

    if (!user || !verifyPassword(password, user.password)) {
      return NextResponse.json(
        { error: "Username atau password tidak sesuai." },
        { status: 401 }
      );
    }

    const role: StaffRole =
      user.role === "kasir" || user.role === "dapur" || user.role === "admin"
        ? user.role
        : "kasir";

    const response = NextResponse.json({
      username: user.username,
      name: user.name,
      role,
    });
    response.cookies.set(
      SESSION_COOKIE,
      createSessionToken({ username: user.username, name: user.name, role }),
      sessionCookieOptions()
    );
    return response;
  } catch (error) {
    console.error("Login gagal:", error);
    return NextResponse.json(
      {
        error:
          "Database belum siap. Jalankan migrasi & seed Prisma terlebih dahulu.",
      },
      { status: 503 }
    );
  }
}
