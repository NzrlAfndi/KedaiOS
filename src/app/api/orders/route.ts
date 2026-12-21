import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { authorize } from "@/lib/api-auth";
import { authorizeTable, normalizeTableNum } from "@/lib/table-auth";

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

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const tableParam = searchParams.get("table");

    if (tableParam !== null) {
      // Endpoint pelanggan: wajib sesi meja dari QR fisik (cookie httpOnly).
      const tableAuth = await authorizeTable(tableParam);
      if ("error" in tableAuth) return tableAuth.error;

      const orders = await prisma.order.findMany({
        where: { tableNum: tableAuth.table.tableNum, paymentStatus: "unpaid" },
        include: { items: true },
        orderBy: { createdAt: "asc" },
      });
      return NextResponse.json(orders, {
        headers: { "Cache-Control": "no-store" },
      });
    }

    const auth = await authorize();
    if ("error" in auth) return auth.error;

    const orders = await prisma.order.findMany({
      include: { items: true },
      orderBy: { createdAt: "asc" },
    });
    return NextResponse.json(orders, {
      headers: { "Cache-Control": "no-store" },
    });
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
  const padded = normalizeTableNum(tableNum);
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
  qty: number;
  note?: string;
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { items } = body;

    // Nomor meja TIDAK dipercaya dari body: diambil dari sesi cookie meja
    // yang hanya bisa dibuat dengan memindai token QR fisik meja.
    const tableAuth = await authorizeTable();
    if ("error" in tableAuth) return tableAuth.error;

    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { error: "Meja dan item pesanan wajib diisi." },
        { status: 400 }
      );
    }

    const normalizedTable = tableAuth.table.tableNum;

    // Harga, nama, dan total TIDAK dipercaya dari klien — dihitung ulang dari database.
    const parsedItems = (items as IncomingOrderItem[]).map((item) => {
      const qty = Math.floor(Number(item.qty));
      if (!Number.isFinite(qty) || qty <= 0 || qty > 99) {
        throw new OrderValidationError(
          `Jumlah pesanan untuk "${item.id || "item"}" tidak valid.`,
          400
        );
      }
      const candidateMenuId =
        typeof item.menuItemId === "string" && item.menuItemId.trim()
          ? item.menuItemId.trim()
          : typeof item.id === "string" && item.id.trim()
          ? item.id.trim()
          : "";
      if (!candidateMenuId) {
        throw new OrderValidationError("ID menu pada item pesanan tidak valid.", 400);
      }
      const noteRaw = item.note ? String(item.note).trim() : "";
      if (noteRaw.length > 200) {
        throw new OrderValidationError(
          "Catatan pesanan maksimal 200 karakter.",
          400
        );
      }
      return { menuItemId: candidateMenuId, qty, note: noteRaw || null };
    });

    const newOrder = await prisma.$transaction(
      async (tx) => {
        const table = tableAuth.table;

        const uniqueCandidateIds = Array.from(
          new Set(parsedItems.map((i) => i.menuItemId))
        );

        const foundMenus = await tx.menuItem.findMany({
          where: { id: { in: uniqueCandidateIds } },
        });
        const menuMap = new Map(foundMenus.map((m) => [m.id, m]));

        if (menuMap.size !== uniqueCandidateIds.length) {
          throw new OrderValidationError(
            "Ada menu yang tidak ditemukan atau sudah dihapus. Muat ulang katalog.",
            400
          );
        }

        // Agregasi qty per menu untuk validasi & potong stok atomik
        const requestedQtyByMenuId = new Map<string, number>();
        for (const item of parsedItems) {
          requestedQtyByMenuId.set(
            item.menuItemId,
            (requestedQtyByMenuId.get(item.menuItemId) || 0) + item.qty
          );
        }

        for (const [menuId, requiredQty] of requestedQtyByMenuId.entries()) {
          const menu = menuMap.get(menuId)!;
          if (!menu.isAvailable || menu.stock <= 0) {
            throw new OrderValidationError(`Menu "${menu.name}" sedang habis.`, 409);
          }
          if (menu.stock < requiredQty) {
            throw new OrderValidationError(
              `Stok "${menu.name}" tidak mencukupi (tersisa ${menu.stock}).`,
              409
            );
          }

          let updatedMenu: { stock: number };
          try {
            updatedMenu = await tx.menuItem.update({
              where: {
                id: menuId,
                isAvailable: true,
                stock: { gte: requiredQty },
              },
              data: {
                stock: { decrement: requiredQty },
              },
              select: { stock: true },
            });
          } catch (error) {
            if (
              error instanceof Prisma.PrismaClientKnownRequestError &&
              error.code === "P2025"
            ) {
              throw new OrderValidationError(
                `Stok "${menu.name}" tidak mencukupi atau baru saja habis.`,
                409
              );
            }
            throw error;
          }

          if (updatedMenu.stock <= 0) {
            await tx.menuItem.update({
              where: { id: menuId },
              data: { stock: 0, isAvailable: false },
            });
          }
        }

        const orderItemsData = parsedItems.map((i) => {
          const menu = menuMap.get(i.menuItemId)!;
          return {
            menuItemId: menu.id,
            name: menu.name,
            price: menu.price,
            qty: i.qty,
            note: i.note,
          };
        });

        const newSubtotal = orderItemsData.reduce(
          (sum, i) => sum + i.price * i.qty,
          0
        );
        const station = menuMap.get(parsedItems[0].menuItemId)?.station || "wok";

        // Jika meja masih punya tagihan aktif, gabungkan item baru ke pesanan yang sama
        const existing = await tx.order.findFirst({
          where: { tableNum: normalizedTable, paymentStatus: "unpaid" },
          orderBy: { createdAt: "asc" },
        });

        if (existing) {
          const mergedSubtotal = existing.subtotal + newSubtotal;
          const mergedTax = Math.round(mergedSubtotal * 0.1);
          const mergedTotal = mergedSubtotal + mergedTax;
          const updated = await tx.order.update({
            where: { id: existing.id },
            data: {
              subtotal: mergedSubtotal,
              tax: mergedTax,
              total: mergedTotal,
              status: "pending",
              items: { create: orderItemsData },
            },
            include: { items: true },
          });

          await tx.table.update({
            where: { code: table.code },
            data: {
              status: "occupied",
              subLabel: `Rp ${Math.round(mergedTotal / 1000)}rb`,
            },
          });
          return updated;
        }

        const tax = Math.round(newSubtotal * 0.1);
        const total = newSubtotal + tax;
        const count = await tx.order.count({
          where: { status: { not: "ready" } },
        });

        const created = await tx.order.create({
          data: {
            id: generateOrderId(),
            tableNum: normalizedTable,
            queueIndex: count + 1,
            station,
            status: "pending",
            paymentStatus: "unpaid",
            subtotal: newSubtotal,
            tax,
            total,
            items: { create: orderItemsData },
          },
          include: { items: true },
        });

        await tx.table.update({
          where: { code: table.code },
          data: {
            status: "occupied",
            subLabel: `Rp ${Math.round(total / 1000)}rb`,
          },
        });

        return created;
      },
      { maxWait: 10_000, timeout: 20_000 }
    );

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
    const auth = await authorize(["kasir", "dapur", "admin"]);
    if ("error" in auth) return auth.error;

    const body = await req.json();
    const { orderId, status, paymentStatus } = body;

    if (!orderId) {
      return NextResponse.json({ error: "ID pesanan wajib diisi." }, { status: 400 });
    }

    const wantsPayment = paymentStatus === "paid";
    const wantsStatus = typeof status === "string" && status.length > 0;

    if (!wantsPayment && !wantsStatus) {
      return NextResponse.json(
        { error: "Tidak ada perubahan status atau pembayaran yang dikirim." },
        { status: 400 }
      );
    }

    if (wantsPayment && auth.user.role !== "kasir" && auth.user.role !== "admin") {
      return NextResponse.json(
        { error: "Hanya kasir atau admin yang dapat memverifikasi pembayaran." },
        { status: 403 }
      );
    }
    if (wantsStatus && auth.user.role !== "dapur" && auth.user.role !== "admin") {
      return NextResponse.json(
        { error: "Hanya tim dapur atau admin yang dapat mengubah status masak." },
        { status: 403 }
      );
    }
    if (wantsStatus && !["pending", "cooking", "ready"].includes(status)) {
      return NextResponse.json(
        { error: "Status pesanan tidak valid." },
        { status: 400 }
      );
    }

    const updated = await prisma.$transaction(
      async (tx) => {
      const existing = await tx.order.findUnique({
        where: { id: String(orderId) },
        include: { items: true },
      });
      if (!existing) {
        throw new OrderValidationError("Pesanan tidak ditemukan.", 404);
      }

      let nextStatus = existing.status;
      if (wantsStatus) {
        const expectedNext =
          existing.status === "pending"
            ? "cooking"
            : existing.status === "cooking"
            ? "ready"
            : null;
        if (!expectedNext || status !== expectedNext) {
          throw new OrderValidationError(
            "Transisi status pesanan tidak valid.",
            409
          );
        }
        nextStatus = status;
      }

      let nextPaymentMethod = existing.paymentMethod;
      let nextSubtotal = existing.subtotal;
      let nextTax = existing.tax;
      let nextTotal = existing.total;

      if (wantsPayment) {
        if (existing.paymentStatus === "paid") {
          throw new OrderValidationError("Pesanan sudah dibayar.", 409);
        }
        const methodRaw = String(body.paymentMethod || "Tunai").trim();
        if (!["Tunai", "QRIS", "Kartu", "Debit / Kartu"].includes(methodRaw)) {
          throw new OrderValidationError("Metode pembayaran tidak valid.", 400);
        }
        const method = methodRaw === "Kartu" ? "Debit / Kartu" : methodRaw;

        const maxSubtotal = existing.items.reduce(
          (sum, i) => sum + i.price * i.qty,
          0
        );
        const submittedSubtotal =
          body.subtotal !== undefined ? Number(body.subtotal) : existing.subtotal;
        if (
          !Number.isFinite(submittedSubtotal) ||
          submittedSubtotal < 0 ||
          submittedSubtotal > maxSubtotal
        ) {
          throw new OrderValidationError("Subtotal pembayaran tidak valid.", 400);
        }

        nextPaymentMethod = method;
        nextSubtotal = Math.round(submittedSubtotal);
        nextTax = Math.round(nextSubtotal * 0.1);
        nextTotal = nextSubtotal + nextTax;
      }

      const result = await tx.order.update({
        where: { id: existing.id },
        data: {
          ...(wantsStatus && { status: nextStatus }),
          ...(wantsPayment && {
            paymentStatus: "paid",
            paymentMethod: nextPaymentMethod,
            subtotal: nextSubtotal,
            tax: nextTax,
            total: nextTotal,
          }),
        },
        include: { items: true },
      });

      if (wantsStatus && nextStatus === "ready") {
        await updateTableByNum(tx, result.tableNum, {
          status: "ready",
          subLabel: "Siap Saji",
        });
      }

      if (wantsPayment) {
        await updateTableByNum(tx, result.tableNum, {
          status: "available",
          guests: 0,
          subLabel: "Tersedia",
        });

        const method = nextPaymentMethod || "Tunai";
        const category =
          method === "Kartu" || method === "Debit / Kartu"
            ? "Debit / Kartu"
            : method;

        const cashierName =
          typeof body.cashier === "string" && body.cashier.trim()
            ? body.cashier.trim()
            : typeof body.cashierName === "string" && body.cashierName.trim()
            ? body.cashierName.trim()
            : auth.user.name || "Kasir";
        const cashierGroup =
          typeof body.cashierGroup === "string" && body.cashierGroup.trim()
            ? body.cashierGroup.trim()
            : cashierName !== "Kasir"
            ? cashierName
            : "Shift Aktif";

        await tx.transaction.upsert({
          where: { id: `#${result.id}` },
          update: {},
          create: {
            id: `#${result.id}`,
            orderId: result.id,
            time: new Date().toLocaleTimeString("id-ID", {
              hour: "2-digit",
              minute: "2-digit",
            }),
            tableLabel: `Meja ${result.tableNum} (Dine-in)`,
            orderType: "dine-in",
            itemsSummary: result.items
              .map((i) => `${i.qty}x ${i.name}`)
              .join(", "),
            subtotal: nextSubtotal,
            pb1: nextTax,
            total: nextTotal,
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

      return result;
      },
      { maxWait: 10_000, timeout: 20_000 }
    );

    return NextResponse.json(updated);
  } catch (error) {
    if (error instanceof OrderValidationError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json(
      { error: "Gagal update status pesanan", detail: String(error) },
      { status: 500 }
    );
  }
}
