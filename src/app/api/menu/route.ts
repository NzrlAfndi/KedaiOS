import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { DEFAULT_PADANG_MENU_ITEMS } from "@/data/kedaios-data";

export const dynamic = "force-dynamic";

const CATEGORY_NAMES: Record<string, string> = {
  nasi: "Nasi",
  lauk: "Lauk Utama",
  sayur: "Sayur & Pelengkap",
  minuman: "Minuman",
};

export async function GET() {
  try {
    const items = await prisma.menuItem.findMany({
      include: { category: true },
      orderBy: { createdAt: "asc" },
    });

    if (items.length === 0) {
      console.warn(
        "[/api/menu] Database terhubung tetapi tabel MenuItem masih kosong (0 item). Jalankan `npm run db:seed` atau tambahkan menu di /admin/menu."
      );
      return NextResponse.json(items, {
        headers: {
          "Cache-Control": "no-store",
          "X-Menu-Source": "database-empty",
        },
      });
    }

    return NextResponse.json(items, {
      headers: {
        "Cache-Control": "no-store",
        "X-Menu-Source": "database",
      },
    });
  } catch (error) {
    console.warn(
      "[/api/menu] Database belum terhubung, menggunakan katalog fallback Masakan Padang:",
      error
    );
    return NextResponse.json(DEFAULT_PADANG_MENU_ITEMS, {
      headers: {
        "Cache-Control": "no-store",
        "X-Menu-Source": "fallback",
      },
    });
  }
}

async function ensureCategory(categoryId: string) {
  const id = categoryId || "lauk";
  return prisma.category.upsert({
    where: { id },
    update: {},
    create: {
      id,
      name: CATEGORY_NAMES[id] || id,
      icon: "restaurant_menu",
    },
  });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const categoryId = String(body.categoryId || "lauk");

    await ensureCategory(categoryId);

    const item = await prisma.menuItem.create({
      data: {
        name: String(body.name || "").trim(),
        price: Number(body.price),
        categoryId,
        description: body.description ? String(body.description) : null,
        image: body.image ? String(body.image) : null,
        badge: body.badge ? String(body.badge) : null,
        badgeTone: body.badgeTone ? String(body.badgeTone) : null,
        station: body.station || "wok",
        isAvailable: body.isAvailable ?? true,
        stock: Number(body.stock || 0),
      },
      include: { category: true },
    });

    return NextResponse.json(item, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: "Gagal menyimpan menu ke database", detail: String(error) },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const { id } = body;

    if (!id) {
      return NextResponse.json({ error: "ID menu wajib diisi." }, { status: 400 });
    }

    if (body.categoryId) {
      await ensureCategory(String(body.categoryId));
    }

    const item = await prisma.menuItem.update({
      where: { id: String(id) },
      data: {
        ...(body.name !== undefined && { name: String(body.name).trim() }),
        ...(body.price !== undefined && { price: Number(body.price) }),
        ...(body.categoryId !== undefined && { categoryId: String(body.categoryId) }),
        ...(body.description !== undefined && {
          description: body.description ? String(body.description) : null,
        }),
        ...(body.image !== undefined && {
          image: body.image ? String(body.image) : null,
        }),
        ...(body.station !== undefined && { station: String(body.station) }),
        ...(body.stock !== undefined && { stock: Number(body.stock) }),
        ...(body.isAvailable !== undefined && {
          isAvailable: Boolean(body.isAvailable),
        }),
      },
      include: { category: true },
    });

    return NextResponse.json(item);
  } catch (error) {
    return NextResponse.json(
      { error: "Gagal memperbarui menu", detail: String(error) },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "ID menu wajib diisi." }, { status: 400 });
    }
    await prisma.menuItem.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      { error: "Gagal menghapus menu", detail: String(error) },
      { status: 500 }
    );
  }
}
