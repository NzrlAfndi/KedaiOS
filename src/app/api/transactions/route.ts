import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";


export async function GET() {
  try {
    const transactions = await prisma.transaction.findMany({
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(transactions);
  } catch (error) {
    console.warn("Database not ready or empty, returning empty transactions:", error);
    return NextResponse.json([]);
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const tx = await prisma.transaction.create({
      data: {
        id: body.id,
        orderId: body.orderId || null,
        time:
          body.time ||
          new Date().toLocaleTimeString("id-ID", {
            hour: "2-digit",
            minute: "2-digit",
          }),
        tableLabel: body.tableLabel,
        orderType: body.orderType || "dine-in",
        itemsSummary: body.itemsSummary,
        subtotal: Number(body.subtotal),
        pb1: Number(body.pb1 || body.tax || 0),
        total: Number(body.total),
        paymentLabel: body.paymentLabel,
        paymentCategory: body.paymentCategory || "Tunai",
        paymentIcon: body.paymentIcon || "payments",
        cashier: body.cashier || "Kasir",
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
