import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "./prisma";
import { getTableSession, type TableSession } from "./session";

export interface VerifiedTable {
  id: string;
  code: string;
  tableNum: string;
  qrToken: string;
}

export function normalizeTableNum(input: unknown): string {
  const digits = String(input ?? "").replace(/[^\d]/g, "");
  if (!digits) return "";
  return digits.padStart(2, "0");
}

export function tokensMatch(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a || !b) return false;
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

/**
 * Memastikan permintaan pelanggan berasal dari sesi meja yang valid:
 * cookie sesi meja ditandatangani server dan token di dalamnya masih cocok
 * dengan token QR rahasia meja di database.
 */
export async function authorizeTable(
  requestedTableNum?: unknown
): Promise<
  | { session: TableSession; table: VerifiedTable }
  | { error: NextResponse }
> {
  const session = await getTableSession();
  if (!session) {
    return {
      error: NextResponse.json(
        {
          error:
            "Sesi meja belum aktif. Silakan scan QR yang tertempel di meja Anda terlebih dahulu.",
        },
        { status: 401 }
      ),
    };
  }

  const sessionTableNum = normalizeTableNum(session.tableNum);
  if (!sessionTableNum) {
    return {
      error: NextResponse.json(
        { error: "Sesi meja tidak valid. Silakan scan ulang QR meja." },
        { status: 401 }
      ),
    };
  }

  if (
    requestedTableNum !== undefined &&
    requestedTableNum !== null &&
    String(requestedTableNum).trim() !== ""
  ) {
    const requested = normalizeTableNum(requestedTableNum);
    if (!requested || requested !== sessionTableNum) {
      return {
        error: NextResponse.json(
          { error: "Nomor meja tidak sesuai dengan sesi QR Anda." },
          { status: 403 }
        ),
      };
    }
  }

  const table = await prisma.table.findFirst({
    where: { tableNum: sessionTableNum },
    select: { id: true, code: true, tableNum: true, qrToken: true },
  });

  if (!table || !tokensMatch(table.qrToken, session.token)) {
    return {
      error: NextResponse.json(
        {
          error:
            "QR meja sudah tidak berlaku atau telah direset. Silakan scan ulang QR terbaru di meja Anda.",
        },
        { status: 401 }
      ),
    };
  }

  return { session, table };
}
