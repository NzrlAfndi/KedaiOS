import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { normalizeTableNum, tokensMatch } from "@/lib/table-auth";
import {
  TABLE_SESSION_COOKIE,
  createTableSessionToken,
  getTableSession,
  tableSessionCookieOptions,
} from "@/lib/session";

const NO_STORE = { "Cache-Control": "no-store" };

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => null)) as
      | { tableNum?: unknown; token?: unknown }
      | null;
    const tableNum = normalizeTableNum(body?.tableNum);
    const token = typeof body?.token === "string" ? body.token.trim() : "";

    if (!tableNum || !token) {
      return NextResponse.json(
        { error: "QR meja tidak valid. Scan ulang QR yang tertempel di meja Anda." },
        { status: 400, headers: NO_STORE }
      );
    }

    const table = await prisma.table.findFirst({
      where: { tableNum },
      select: { tableNum: true, qrToken: true },
    });

    if (!table || !tokensMatch(table.qrToken, token)) {
      return NextResponse.json(
        {
          error:
            "QR meja tidak valid atau sudah direset. Minta kasir untuk mencetak ulang QR meja.",
        },
        { status: 401, headers: NO_STORE }
      );
    }

    const response = NextResponse.json(
      { success: true, tableNum: table.tableNum },
      { headers: NO_STORE }
    );
    response.cookies.set(
      TABLE_SESSION_COOKIE,
      createTableSessionToken(table.tableNum, table.qrToken),
      tableSessionCookieOptions()
    );
    return response;
  } catch (error) {
    console.error("Verifikasi QR meja gagal:", error);
    return NextResponse.json(
      {
        error:
          "Database belum siap. Jalankan migrasi & seed Prisma terlebih dahulu.",
      },
      { status: 503, headers: NO_STORE }
    );
  }
}

export async function GET() {
  try {
    const session = await getTableSession();
    if (!session) {
      return NextResponse.json(
        { error: "Belum ada sesi meja aktif." },
        { status: 401, headers: NO_STORE }
      );
    }

    const tableNum = normalizeTableNum(session.tableNum);
    const table = tableNum
      ? await prisma.table.findFirst({
          where: { tableNum },
          select: { tableNum: true, qrToken: true },
        })
      : null;

    if (!table || !tokensMatch(table.qrToken, session.token)) {
      return NextResponse.json(
        { error: "Sesi QR meja sudah tidak berlaku." },
        { status: 401, headers: NO_STORE }
      );
    }

    return NextResponse.json(
      { tableNum: table.tableNum },
      { headers: NO_STORE }
    );
  } catch (error) {
    console.error("Cek sesi meja gagal:", error);
    return NextResponse.json(
      { error: "Database belum siap." },
      { status: 503, headers: NO_STORE }
    );
  }
}

export async function DELETE() {
  const response = NextResponse.json(
    { success: true },
    { headers: NO_STORE }
  );
  response.cookies.set(TABLE_SESSION_COOKIE, "", {
    ...tableSessionCookieOptions(),
    maxAge: 0,
  });
  return response;
}
