import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const tables = await prisma.table.findMany({
      orderBy: { tableNum: "asc" },
    });
    return NextResponse.json(tables);
  } catch (error) {
    console.warn("Tabel meja belum siap:", error);
    return NextResponse.json([]);
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const digits = String(body.tableNum ?? "").replace(/[^\d]/g, "");
    const capacity = Number(body.capacity) > 0 ? Number(body.capacity) : 4;

    const existing = await prisma.table.findMany({ select: { code: true } });
    const used = new Set(existing.map((t) => t.code));

    let num = digits ? Number(digits) : 1;
    let tableNum = String(num).padStart(2, "0");
    let code = `M${tableNum}`;

    while (used.has(code)) {
      num += 1;
      tableNum = String(num).padStart(2, "0");
      code = `M${tableNum}`;
    }

    const table = await prisma.table.create({
      data: {
        code,
        tableNum,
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
  try {
    const body = await req.json();
    const { code, status, guests, subLabel } = body;

    if (!code) {
      return NextResponse.json({ error: "Kode meja wajib diisi." }, { status: 400 });
    }

    const table = await prisma.table.update({
      where: { code },
      data: {
        ...(status && { status }),
        ...(typeof guests === "number" && { guests }),
        ...(subLabel && { subLabel }),
      },
    });

    return NextResponse.json(table);
  } catch (error) {
    return NextResponse.json(
      { error: "Gagal memperbarui meja", detail: String(error) },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const code = searchParams.get("code");

    if (!code) {
      return NextResponse.json({ error: "Kode meja wajib diisi." }, { status: 400 });
    }

    await prisma.table.delete({ where: { code } });
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      { error: "Gagal menghapus meja", detail: String(error) },
      { status: 500 }
    );
  }
}
