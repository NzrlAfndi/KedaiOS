import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authorize } from "@/lib/api-auth";

export async function GET() {
  const auth = await authorize(["admin"]);
  if ("error" in auth) return auth.error;

  try {
    const transactions = await prisma.transaction.findMany({
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(transactions, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.warn("Database not ready, returning empty transactions:", error);
    return NextResponse.json([]);
  }
}

export async function POST(req: Request) {
  const auth = await authorize(["kasir", "admin"]);
  if ("error" in auth) return auth.error;

  try {
    const body = await req.json();
    if (!body.id || !body.tableLabel || !body.itemsSummary) {
      return NextResponse.json(
        { error: "ID, meja, dan ringkasan item transaksi wajib diisi." },
        { status: 400 }
      );
    }
    const subtotal = Number(body.subtotal);
    const total = Number(body.total);
    if (
      !Number.isFinite(subtotal) ||
      !Number.isFinite(total) ||
      subtotal < 0 ||
      total < 0
    ) {
      return NextResponse.json({ error: "Nominal transaksi tidak valid." }, { status: 400 });
    }

    const tx = await prisma.transaction.create({
      data: {
        id: String(body.id),
        orderId: body.orderId ? String(body.orderId) : null,
        time:
          body.time ||
          new Date().toLocaleTimeString("id-ID", {
            hour: "2-digit",
            minute: "2-digit",
          }),
        tableLabel: String(body.tableLabel),
        orderType: body.orderType || "dine-in",
        itemsSummary: String(body.itemsSummary),
        subtotal: Math.round(subtotal),
        pb1: Math.round(Number(body.pb1 || body.tax || 0)),
        total: Math.round(total),
        paymentLabel: String(body.paymentLabel || "Tunai"),
        paymentCategory: body.paymentCategory || "Tunai",
        paymentIcon: body.paymentIcon || "payments",
        cashier: body.cashier || auth.user.name || "Kasir",
        cashierGroup: body.cashierGroup || "Shift Siang",
        status: "Berhasil",
      },
    });
    return NextResponse.json(tx, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: "Gagal menyimpan transaksi", detail: String(error) },
      { status: 500 }
    );
  }
}
