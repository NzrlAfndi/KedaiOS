import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

class OrderValidationError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = "OrderValidationError";
    this.status = status;
  }
}

function generateOrderId(): string {
  const timePart = Date.now().toString(36).slice(-5).toUpperCase();
  const randPart = randomBytes(2).toString("hex").toUpperCase();
  return `ORD-${timePart}-${randPart}`;
}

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
  client: Prisma.TransactionClient | typeof prisma,
  tableNum: string,
  data: { status: string; subLabel?: string; guests?: number }
) {
  const padded = String(tableNum).padStart(2, "0");
  const table = await client.table.findFirst({
    where: { OR: [{ tableNum: padded }, { tableNum: String(tableNum) }] },
  });
  if (!table) return;
  await client.table.update({
    where: { code: table.code },
    data: {
      status: data.status,
      ...(data.subLabel !== undefined && { subLabel: data.subLabel }),
      ...(data.guests !== undefined && { guests: data.guests }),
    },
  });
}

interface IncomingOrderItem {
  id?: string;
  menuItemId?: string;
  name: string;
  price: number;
  qty: number;
  note?: string;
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

    const parsedItems = (items as IncomingOrderItem[]).map((item) => {
      const qty = Math.floor(Number(item.qty));
      if (!Number.isFinite(qty) || qty <= 0) {
        throw new OrderValidationError(
          `Jumlah pesanan untuk "${item.name || "item"}" tidak valid.`,
          400
        );
      }
      const candidateMenuId =
        typeof item.menuItemId === "string" && item.menuItemId.trim()
          ? item.menuItemId.trim()
          : typeof item.id === "string" && item.id.trim()
          ? item.id.trim()
          : null;
      return {
        candidateMenuId,
        name: String(item.name || "").trim(),
        price: Number(item.price),
        qty,
        note: item.note ? String(item.note) : null,
      };
    });

    const newOrder = await prisma.$transaction(async (tx) => {
      const uniqueCandidateIds = Array.from(
        new Set(
          parsedItems
            .map((i) => i.candidateMenuId)
            .filter((id): id is string => Boolean(id))
        )
      );

      const foundMenus =
        uniqueCandidateIds.length > 0
          ? await tx.menuItem.findMany({
              where: { id: { in: uniqueCandidateIds } },
            })
          : [];
      const menuMap = new Map(foundMenus.map((m) => [m.id, m]));

      // Aggregate requested quantity per MenuItem to validate and deduct atomically
      const requestedQtyByMenuId = new Map<string, number>();
      for (const item of parsedItems) {
        if (item.candidateMenuId && menuMap.has(item.candidateMenuId)) {
          requestedQtyByMenuId.set(
            item.candidateMenuId,
            (requestedQtyByMenuId.get(item.candidateMenuId) || 0) + item.qty
          );
        }
      }

      for (const [menuId, requiredQty] of requestedQtyByMenuId.entries()) {
        const menu = menuMap.get(menuId)!;
        if (!menu.isAvailable || menu.stock <= 0) {
          throw new OrderValidationError(
            `Menu "${menu.name}" sedang habis.`,
            409
          );
        }
        if (menu.stock < requiredQty) {
          throw new OrderValidationError(
            `Stok "${menu.name}" tidak mencukupi (tersisa ${menu.stock}).`,
            409
          );
        }

        const decremented = await tx.menuItem.updateMany({
          where: {
            id: menuId,
            isAvailable: true,
            stock: { gte: requiredQty },
          },
          data: {
            stock: { decrement: requiredQty },
          },
        });

        if (decremented.count === 0) {
          throw new OrderValidationError(
            `Stok "${menu.name}" tidak mencukupi atau baru saja habis.`,
            409
          );
        }

        const updatedMenu = await tx.menuItem.findUnique({
          where: { id: menuId },
          select: { stock: true },
        });
        if (updatedMenu && updatedMenu.stock <= 0) {
          await tx.menuItem.update({
            where: { id: menuId },
            data: { stock: 0, isAvailable: false },
          });
        }
      }

      const count = await tx.order.count({
        where: { status: { not: "ready" } },
      });

      const orderId = generateOrderId();

      const created = await tx.order.create({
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
            create: parsedItems.map((i) => ({
              menuItemId:
                i.candidateMenuId && menuMap.has(i.candidateMenuId)
                  ? i.candidateMenuId
                  : null,
              name: i.name,
              price: i.price,
              qty: i.qty,
              note: i.note,
            })),
          },
        },
        include: { items: true },
      });

      await updateTableByNum(tx, String(tableNum), {
        status: "occupied",
        guests: 2,
        subLabel: `Rp ${Math.round(Number(total) / 1000)}rb`,
      });

      return created;
    });

    return NextResponse.json(newOrder, { status: 201 });
  } catch (error) {
    if (error instanceof OrderValidationError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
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
      await updateTableByNum(prisma, updated.tableNum, {
        status: "ready",
        subLabel: "Siap Saji",
      });
    }

    if (paymentStatus === "paid") {
      await updateTableByNum(prisma, updated.tableNum, {
        status: "available",
        guests: 0,
        subLabel: "Tersedia",
      });

      const method = paymentMethod || "Tunai";
      const category =
        method === "Kartu" || method === "Debit / Kartu" ? "Debit / Kartu" : method;

      const cashierName =
        typeof body.cashier === "string" && body.cashier.trim()
          ? body.cashier.trim()
          : typeof body.cashierName === "string" && body.cashierName.trim()
          ? body.cashierName.trim()
          : "Kasir";
      const cashierGroup =
        typeof body.cashierGroup === "string" && body.cashierGroup.trim()
          ? body.cashierGroup.trim()
          : cashierName !== "Kasir"
          ? cashierName
          : "Shift Aktif";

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
          cashier: cashierName,
          cashierGroup,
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
