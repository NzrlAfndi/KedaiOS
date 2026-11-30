import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const orders = await prisma.order.findMany({
      include: { items: true },
      orderBy: { createdAt: "asc" },
    });
    return NextResponse.json(orders);
  } catch (error) {
    console.warn("Tabel pesanan belum siap:", error);
    return NextResponse.json([]);
  }
}

async function updateTableByNum(
  tableNum: string,
  data: { status: string; subLabel?: string; guests?: number }
) {
  const padded = String(tableNum).padStart(2, "0");
  const table = await prisma.table.findFirst({
    where: { OR: [{ tableNum: padded }, { tableNum: String(tableNum) }] },
  });
  if (!table) return;
  await prisma.table.update({
    where: { code: table.code },
    data: {
      status: data.status,
      ...(data.subLabel !== undefined && { subLabel: data.subLabel }),
      ...(data.guests !== undefined && { guests: data.guests }),
    },
  });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { tableNum, items, station, subtotal, tax, total } = body;

    if (!tableNum || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { error: "Meja dan item pesanan wajib diisi." },
        { status: 400 }
      );
    }

    const count = await prisma.order.count({
      where: { status: { not: "ready" } },
    });

    const orderId = `ORD-${Date.now().toString().slice(-4)}`;

    const newOrder = await prisma.order.create({
      data: {
        id: orderId,
        tableNum: String(tableNum).padStart(2, "0"),
        queueIndex: count + 1,
        station: station || "wok",
        status: "pending",
        paymentStatus: "unpaid",
        subtotal: Number(subtotal),
        tax: Number(tax),
        total: Number(total),
        items: {
          create: items.map(
            (i: { name: string; price: number; qty: number; note?: string }) => ({
              name: i.name,
              price: Number(i.price),
              qty: Number(i.qty),
              note: i.note || null,
            })
          ),
        },
      },
      include: { items: true },
    });

    await updateTableByNum(String(tableNum), {
      status: "occupied",
      guests: 2,
      subLabel: `Rp ${Math.round(Number(total) / 1000)}rb`,
    });

    return NextResponse.json(newOrder, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: "Gagal membuat pesanan di database", detail: String(error) },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const { orderId, status, paymentStatus, paymentMethod } = body;

    if (!orderId) {
      return NextResponse.json({ error: "ID pesanan wajib diisi." }, { status: 400 });
    }

    const updated = await prisma.order.update({
      where: { id: orderId },
      data: {
        ...(status && { status }),
        ...(paymentStatus && { paymentStatus }),
        ...(paymentMethod && { paymentMethod }),
        ...(body.subtotal !== undefined && { subtotal: Number(body.subtotal) }),
        ...(body.tax !== undefined && { tax: Number(body.tax) }),
        ...(body.total !== undefined && { total: Number(body.total) }),
      },
      include: { items: true },
    });

    if (status === "ready") {
      await updateTableByNum(updated.tableNum, {
        status: "ready",
        subLabel: "Siap Saji",
      });
    }

    if (paymentStatus === "paid") {
      await updateTableByNum(updated.tableNum, {
        status: "available",
        guests: 0,
        subLabel: "Tersedia",
      });

      const method = paymentMethod || "Tunai";
      const category =
        method === "Kartu" || method === "Debit / Kartu" ? "Debit / Kartu" : method;

      await prisma.transaction.upsert({
        where: { id: `#${updated.id}` },
        update: {},
        create: {
          id: `#${updated.id}`,
          orderId: updated.id,
          time: new Date().toLocaleTimeString("id-ID", {
            hour: "2-digit",
            minute: "2-digit",
          }),
          tableLabel: `Meja ${updated.tableNum} (Dine-in)`,
          orderType: "dine-in",
          itemsSummary: updated.items
            .map((i) => `${i.qty}x ${i.name}`)
            .join(", "),
          subtotal: updated.subtotal,
          pb1: updated.tax,
          total: updated.total,
          paymentLabel: method,
          paymentCategory: category,
          paymentIcon:
            method === "QRIS"
              ? "qr_code"
              : method === "Tunai"
              ? "payments"
              : "credit_card",
          cashier: "Kasir",
          cashierGroup: "Shift Aktif",
          status: "Berhasil",
        },
      });
    }

    return NextResponse.json(updated);
  } catch (error) {
    return NextResponse.json(
      { error: "Gagal update status pesanan", detail: String(error) },
      { status: 500 }
    );
  }
}
