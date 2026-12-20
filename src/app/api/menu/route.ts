import { connection, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authorize } from "@/lib/api-auth";
import { DEFAULT_PADANG_MENU_ITEMS } from "@/data/kedaios-data";

const CATEGORY_NAMES: Record<string, string> = {
  nasi: "Nasi",
  lauk: "Lauk Utama",
  sayur: "Sayur & Pelengkap",
  minuman: "Minuman",
};

const VALID_STATIONS = new Set(["wok", "dimsum", "minuman"]);

class MenuInputError extends Error {
  status = 400;
}

function parsePrice(value: unknown): number {
  const price = Number(value);
  if (!Number.isInteger(price) || price <= 0) {
    throw new MenuInputError("Harga menu harus berupa angka bulat lebih dari 0.");
  }
  return price;
}

function parseStock(value: unknown): number {
  const stock = Number(value);
  if (!Number.isInteger(stock) || stock < 0) {
    throw new MenuInputError("Stok menu harus berupa angka bulat minimal 0.");
  }
  return stock;
}

function parseStation(value: unknown): string {
  const station = String(value || "wok");
  if (!VALID_STATIONS.has(station)) {
    throw new MenuInputError("Stasiun dapur tidak valid (wok | dimsum | minuman).");
  }
  return station;
}

function parseName(value: unknown): string {
  const name = String(value ?? "").trim();
  if (!name) throw new MenuInputError("Nama menu wajib diisi.");
  return name;
}

function isPrismaErrorCode(error: unknown, code: string): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === code
  );
}

export async function GET() {
  await connection();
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
  const auth = await authorize(["admin"]);
  if ("error" in auth) return auth.error;

  try {
    const body = await req.json();
    const categoryId = String(body.categoryId || "lauk").trim() || "lauk";

    const name = parseName(body.name);
    const price = parsePrice(body.price);
    const stock = parseStock(body.stock ?? 0);
    const station = parseStation(body.station);

    await ensureCategory(categoryId);

    const item = await prisma.menuItem.create({
      data: {
        name,
        price,
        categoryId,
        description: body.description ? String(body.description) : null,
        image: body.image ? String(body.image) : null,
        badge: body.badge ? String(body.badge) : null,
        badgeTone: body.badgeTone ? String(body.badgeTone) : null,
        station,
        isAvailable: body.isAvailable ?? true,
        stock,
      },
      include: { category: true },
    });

    return NextResponse.json(item, { status: 201 });
  } catch (error) {
    if (error instanceof MenuInputError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: "Gagal menyimpan menu ke database", detail: String(error) },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  const auth = await authorize(["admin"]);
  if ("error" in auth) return auth.error;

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
        ...(body.name !== undefined && { name: parseName(body.name) }),
        ...(body.price !== undefined && { price: parsePrice(body.price) }),
        ...(body.categoryId !== undefined && { categoryId: String(body.categoryId) }),
        ...(body.description !== undefined && {
          description: body.description ? String(body.description) : null,
        }),
        ...(body.image !== undefined && {
          image: body.image ? String(body.image) : null,
        }),
        ...(body.badge !== undefined && {
          badge: body.badge ? String(body.badge) : null,
        }),
        ...(body.badgeTone !== undefined && {
          badgeTone: body.badgeTone ? String(body.badgeTone) : null,
        }),
        ...(body.station !== undefined && { station: parseStation(body.station) }),
        ...(body.stock !== undefined && { stock: parseStock(body.stock) }),
        ...(body.isAvailable !== undefined && {
          isAvailable: Boolean(body.isAvailable),
        }),
      },
      include: { category: true },
    });

    return NextResponse.json(item);
  } catch (error) {
    if (error instanceof MenuInputError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (isPrismaErrorCode(error, "P2025")) {
      return NextResponse.json({ error: "Menu tidak ditemukan." }, { status: 404 });
    }
    return NextResponse.json(
      { error: "Gagal memperbarui menu", detail: String(error) },
      { status: 400 }
    );
  }
}

export async function DELETE(req: Request) {
  const auth = await authorize(["admin"]);
  if ("error" in auth) return auth.error;

  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "ID menu wajib diisi." }, { status: 400 });
    }
    await prisma.menuItem.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    if (isPrismaErrorCode(error, "P2025")) {
      return NextResponse.json({ error: "Menu tidak ditemukan." }, { status: 404 });
    }
    if (isPrismaErrorCode(error, "P2003")) {
      return NextResponse.json(
        {
          error:
            "Menu tidak dapat dihapus karena sudah pernah dipakai pada riwayat pesanan. Nonaktifkan saja stoknya.",
        },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: "Gagal menghapus menu", detail: String(error) },
      { status: 400 }
    );
  }
}
