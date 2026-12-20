import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authorize } from "@/lib/api-auth";
import { getSessionUser } from "@/lib/session";

const VALID_TABLE_STATUSES = new Set(["available", "occupied", "active", "ready"]);

function generateQrToken(): string {
  return randomBytes(16).toString("hex");
}

export async function GET() {
  const auth = await getSessionUser();
  if (!auth) {
    return NextResponse.json(
      { error: "Silakan masuk terlebih dahulu." },
      { status: 401 }
    );
  }

  try {
    const tables = await prisma.table.findMany({
      orderBy: { tableNum: "asc" },
    });
    const canSeeQrToken = auth.role === "kasir" || auth.role === "admin";
    const safeTables = tables.map((table) => {
      if (canSeeQrToken) return table;
      const { qrToken, ...rest } = table;
      void qrToken;
      return rest;
    });
    return NextResponse.json(safeTables, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.warn("Tabel meja belum siap:", error);
    return NextResponse.json([]);
  }
}

export async function POST(req: Request) {
  const auth = await authorize(["kasir", "admin"]);
  if ("error" in auth) return auth.error;

  try {
    const body = await req.json();
    const digits = String(body.tableNum ?? "").replace(/[^\d]/g, "");
    const capacityInput = body.capacity ?? 4;
    const capacity = Number(capacityInput);
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 20) {
      return NextResponse.json(
        { error: "Kapasitas meja harus angka bulat 1 sampai 20." },
        { status: 400 }
      );
    }

    const existing = await prisma.table.findMany({
      select: { code: true, tableNum: true },
    });
    const usedCodes = new Set(existing.map((t) => t.code));
    const usedNums = new Set(existing.map((t) => t.tableNum));

    let tableNum: string;
    if (digits) {
      const num = Number(digits);
      if (!Number.isInteger(num) || num < 1) {
        return NextResponse.json(
          { error: "Nomor meja tidak valid." },
          { status: 400 }
        );
      }
      tableNum = String(num).padStart(2, "0");
      if (usedCodes.has(`M${tableNum}`) || usedNums.has(tableNum)) {
        return NextResponse.json(
          { error: `Meja ${tableNum} sudah terdaftar.` },
          { status: 409 }
        );
      }
    } else {
      let num = 1;
      tableNum = String(num).padStart(2, "0");
      while (usedCodes.has(`M${tableNum}`) || usedNums.has(tableNum)) {
        num += 1;
        tableNum = String(num).padStart(2, "0");
      }
    }

    const code = `M${tableNum}`;
    const table = await prisma.table.create({
      data: {
        code,
        tableNum,
        qrToken: generateQrToken(),
        capacity,
        capacityLabel: `${capacity}K`,
        status: "available",
        guests: 0,
        subLabel: "Tersedia",
      },
    });

    return NextResponse.json(table, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: "Gagal menyimpan meja ke database", detail: String(error) },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  const auth = await authorize(["kasir", "admin"]);
  if ("error" in auth) return auth.error;

  try {
    const body = await req.json();
    const { code, status, guests, subLabel, rotateQr } = body;

    if (!code) {
      return NextResponse.json({ error: "Kode meja wajib diisi." }, { status: 400 });
    }
    if (status !== undefined && !VALID_TABLE_STATUSES.has(String(status))) {
      return NextResponse.json({ error: "Status meja tidak valid." }, { status: 400 });
    }
    if (
      guests !== undefined &&
      (!Number.isInteger(Number(guests)) || Number(guests) < 0)
    ) {
      return NextResponse.json({ error: "Jumlah tamu tidak valid." }, { status: 400 });
    }

    const table = await prisma.table.update({
      where: { code: String(code) },
      data: {
        ...(status && { status: String(status) }),
        ...(typeof guests !== "undefined" && { guests: Number(guests) }),
        ...(subLabel && { subLabel: String(subLabel) }),
        ...(rotateQr === true && { qrToken: generateQrToken() }),
      },
    });

    return NextResponse.json(table);
  } catch (error) {
    return NextResponse.json(
      { error: "Gagal memperbarui meja", detail: String(error) },
      { status: 400 }
    );
  }
}

export async function DELETE(req: Request) {
  const auth = await authorize(["kasir", "admin"]);
  if ("error" in auth) return auth.error;

  try {
    const { searchParams } = new URL(req.url);
    const code = searchParams.get("code");

    if (!code) {
      return NextResponse.json({ error: "Kode meja wajib diisi." }, { status: 400 });
    }

    const table = await prisma.table.findUnique({ where: { code } });
    if (!table) {
      return NextResponse.json({ error: "Meja tidak ditemukan." }, { status: 404 });
    }

    const activeOrder = await prisma.order.findFirst({
      where: { tableNum: table.tableNum, paymentStatus: "unpaid" },
    });
    if (activeOrder || table.status !== "available") {
      return NextResponse.json(
        {
          error:
            "Meja tidak dapat dihapus karena masih terisi atau memiliki pesanan aktif.",
        },
        { status: 409 }
      );
    }

    await prisma.table.delete({ where: { code } });
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      { error: "Gagal menghapus meja", detail: String(error) },
      { status: 400 }
    );
  }
}
