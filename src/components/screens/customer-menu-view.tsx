"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { cn } from "cn";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { MaterialIcon } from "@/components/material-icon";
import {
  CUSTOMER_MENU_CATEGORIES,
  CUSTOMER_MENU_ITEMS,
  INITIAL_CUSTOMER_CART,
  formatRupiah,
  type CartItem,
  type CustomerMenuCategory,
  type CustomerMenuItem,
} from "@/data/kedaios-data";
import {
  getActiveCustomerTable,
  setActiveCustomerTable,
} from "@/data/table-store";
import {
  createCustomerOrder,
  type OrderItem,
} from "@/data/order-store";
import { CustomerQrScanView } from "./customer-qr-scan-view";
import { getRoleDefaultPath, getStoredAuthUser } from "@/data/auth-store";

function mapCustomerCategory(
  categoryId?: string
): CustomerMenuItem["category"] {
  if (categoryId === "minuman") return "Minuman";
  if (categoryId === "dimsum") return "Dimsum & Camilan";
  return "Mie & Nasi";
}

function CustomerMenuContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const paramTable = searchParams?.get("meja") || searchParams?.get("table");
  const initialTable = useMemo(() => {
    if (paramTable) {
      return paramTable.replace(/[^\d]/g, "") || paramTable;
    }
    return getActiveCustomerTable();
  }, [paramTable]);

  const [activeTable, setActiveTableState] = useState<string | null>(initialTable);

  // Staff yang sudah login tidak boleh mengakses halaman pelanggan
  useEffect(() => {
    const staff = getStoredAuthUser();
    if (!staff) return;
    router.replace(getRoleDefaultPath(staff.role));
  }, [router]);

  // Category and search
  const [menuItems, setMenuItems] = useState<CustomerMenuItem[]>(CUSTOMER_MENU_ITEMS);
  const [activeCategory, setActiveCategory] =
    useState<CustomerMenuCategory>("Semua");
  const [searchQuery, setSearchQuery] = useState("");
  const [cart, setCart] = useState<CartItem[]>(INITIAL_CUSTOMER_CART);
  const [orderSubmitted, setOrderSubmitted] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadMenu = useCallback(async () => {
    try {
      const res = await fetch("/api/menu", { cache: "no-store" });
      const data = await res.json();
      if (Array.isArray(data)) {
        setMenuItems(
          data.map(
            (m: {
              id: string;
              name: string;
              categoryId?: string;
              price: number;
              stock?: number;
              isAvailable?: boolean;
              image?: string;
              description?: string;
              badge?: string;
              badgeTone?: "halal" | "spicy" | "favorite";
            }) => ({
              id: m.id,
              name: m.name,
              category: mapCustomerCategory(m.categoryId),
              price: m.price,
              stock: typeof m.stock === "number" ? m.stock : Number(m.stock ?? 0),
              isAvailable: m.isAvailable !== false,
              image: m.image,
              imageAlt: m.name,
              description: m.description || "",
              tags: m.badge
                ? [{ label: m.badge, tone: m.badgeTone || "favorite" }]
                : [],
            })
          )
        );
      }
    } catch {
      // Abaikan jika gagal memuat ulang
    }
  }, []);

  // Sync menu from database
  useEffect(() => {
    const frameId = requestAnimationFrame(() => {
      void loadMenu();
    });
    return () => cancelAnimationFrame(frameId);
  }, [loadMenu]);

  // Sync stored table when URL changes or table changed externally
  useEffect(() => {
    if (paramTable) {
      const clean = paramTable.replace(/[^\d]/g, "") || paramTable;
      setActiveCustomerTable(clean);
    }

    const onTableChange = (e: Event) => {
      const customEvent = e as CustomEvent<string | null>;
      setActiveTableState(customEvent.detail);
    };

    window.addEventListener("kedaios_active_table_changed", onTableChange);
    return () => {
      window.removeEventListener("kedaios_active_table_changed", onTableChange);
    };
  }, [paramTable]);

  const filteredItems = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();
    return menuItems.filter((item) => {
      const matchesCat =
        activeCategory === "Semua" || item.category === activeCategory;
      const matchesQuery =
        query === "" || item.name.toLowerCase().includes(query);
      return matchesCat && matchesQuery;
    });
  }, [menuItems, activeCategory, searchQuery]);

  const totals = useMemo(() => {
    const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
    const tax = Math.round(subtotal * 0.1);
    const total = subtotal + tax;
    const totalQty = cart.reduce((sum, item) => sum + item.qty, 0);
    return { subtotal, tax, total, totalQty };
  }, [cart]);

  function addToCart(item: CustomerMenuItem) {
    if (!item.isAvailable || item.stock <= 0) return;
    setOrderSubmitted(false);
    setOrderError(null);
    setCart((prev) => {
      const existing = prev.find((c) => c.id === item.id);
      if (existing) {
        if (existing.qty >= item.stock) return prev;
        return prev.map((c) =>
          c.id === item.id ? { ...c, qty: c.qty + 1 } : c
        );
      }
      return [
        ...prev,
        { id: item.id, name: item.name, price: item.price, qty: 1, note: "" },
      ];
    });
  }

  function decrementItem(index: number) {
    setOrderSubmitted(false);
    setOrderError(null);
    setCart((prev) => {
      const target = prev[index];
      if (!target) return prev;
      if (target.qty > 1) {
        return prev.map((c, idx) =>
          idx === index ? { ...c, qty: c.qty - 1 } : c
        );
      }
      return prev.filter((_, idx) => idx !== index);
    });
  }

  function incrementItem(index: number) {
    setOrderSubmitted(false);
    setOrderError(null);
    setCart((prev) => {
      const target = prev[index];
      if (!target) return prev;
      const menu = menuItems.find((m) => m.id === target.id);
      if (menu && (!menu.isAvailable || target.qty >= menu.stock)) {
        return prev;
      }
      return prev.map((c, idx) =>
        idx === index ? { ...c, qty: c.qty + 1 } : c
      );
    });
  }

  function updateItemNote(index: number, note: string) {
    setCart((prev) =>
      prev.map((c, idx) => (idx === index ? { ...c, note } : c))
    );
  }

  async function handleSubmitOrder() {
    if (cart.length === 0 || !activeTable || submitting) return;
    setSubmitting(true);
    setOrderError(null);
    const orderItems: OrderItem[] = cart.map((c) => ({
      id: c.id,
      menuItemId: c.id,
      name: c.name,
      price: c.price,
      qty: c.qty,
      note: c.note,
    }));

    const created = await createCustomerOrder(activeTable, orderItems, {
      onError: (message) => setOrderError(message),
    });
    setSubmitting(false);

    if (!created) {
      await loadMenu();
      return;
    }

    setCart([]);
    setOrderSubmitted(true);
    await loadMenu();
  }

  function handleRescanTable() {
    setActiveCustomerTable(null);
    setActiveTableState(null);
  }

  // If no table scanned yet, display the table QR scan / selection screen
  if (!activeTable) {
    return (
      <CustomerQrScanView
        onTableSelected={(tableNum) => {
          setActiveTableState(tableNum);
        }}
      />
    );
  }

  return (
    <div className="w-full px-3 py-3 sm:px-5 sm:py-4 xl:px-margin-lg">
      <div className="grid grid-cols-1 items-start gap-3.5 lg:grid-cols-12">
        {/* Kiri: 8 Kolom (Header Meja, Pencarian, Kategori, & Grid Menu) */}
        <section className="flex min-w-0 flex-col gap-3 lg:col-span-8">
          {/* Header Meja & Search Bar Ringkas */}
          <div className="flex flex-col justify-between gap-2.5 rounded-xl border border-warm-border/80 bg-cream-sand px-3 py-2.5 shadow-xs sm:flex-row sm:items-center sm:px-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary text-on-primary shadow-xs">
                <MaterialIcon name="table_restaurant" className="text-lg" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h1 className="text-sm sm:text-base font-extrabold text-on-surface">
                    Meja {activeTable}
                  </h1>
                  <Badge variant="herbSolid" className="px-1.5 py-0 text-[10px] uppercase font-bold">
                    Dine-In
                  </Badge>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleRescanTable}
                    className="h-6 px-1.5 text-[10px] font-semibold text-primary hover:bg-primary/10"
                    title="Ganti atau scan ulang meja"
                  >
                    <MaterialIcon name="qr_code_scanner" className="mr-0.5 text-xs" />
                    Ganti Meja
                  </Button>
                </div>
                <p className="truncate text-[11px] text-on-surface-variant">
                  Pesanan langsung terhubung ke KDS Dapur • Est. 10–15 mnt
                </p>
              </div>
            </div>

            <search className="relative w-full shrink-0 sm:w-60">
              <label htmlFor="menu-search" className="sr-only">
                Cari menu
              </label>
              <MaterialIcon
                name="search"
                className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-sm text-on-surface-variant"
              />
              <Input
                id="menu-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari mie, dimsum..."
                className="h-8 rounded-lg border border-warm-border bg-surface-container-lowest pr-3 pl-8 text-xs text-on-surface placeholder:text-on-surface-variant/60 focus-visible:ring-1 focus-visible:ring-primary"
              />
            </search>
          </div>

          {/* Tab Kategori Ringkas */}
          <div className="no-scrollbar flex w-full gap-1.5 overflow-x-auto pb-0.5">
            {CUSTOMER_MENU_CATEGORIES.map((category) => {
              const active = activeCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => setActiveCategory(category)}
                  className={cn(
                    "flex h-7 shrink-0 cursor-pointer items-center rounded-lg px-2.5 text-xs font-semibold whitespace-nowrap transition-all",
                    active
                      ? "bg-primary text-on-primary shadow-xs font-bold"
                      : "border border-warm-border/70 bg-cream-sand text-on-surface-variant hover:text-on-surface hover:bg-cream-sand/90"
                  )}
                >
                  {category}
                </button>
              );
            })}
          </div>

          {/* Grid Kartu Menu Ringkas & User-Friendly */}
          {filteredItems.length === 0 ? (
            <Card className="items-center justify-center rounded-xl border border-warm-border bg-cream-sand p-8 text-center shadow-xs">
              <MaterialIcon
                name="restaurant_menu"
                className="text-3xl text-on-surface-variant/60"
              />
              <p className="mt-2 text-sm font-bold text-on-surface">
                {searchQuery
                  ? `Menu tidak ditemukan untuk pencarian "${searchQuery}".`
                  : "Belum ada menu terdaftar di database."}
              </p>
              <p className="mt-0.5 text-xs text-on-surface-variant">
                {searchQuery
                  ? "Coba gunakan kata kunci lain."
                  : "Silakan tambahkan menu melalui panel Admin Menu."}
              </p>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
              {filteredItems.map((item, idx) => {
                const isOutOfStock = !item.isAvailable || item.stock <= 0;
                const cartQty =
                  cart.find((c) => c.id === item.id)?.qty ?? 0;
                const reachedStockLimit =
                  !isOutOfStock && cartQty >= item.stock;

                return (
                  <Card
                    key={item.id}
                    className={cn(
                      "group flex flex-col justify-between overflow-hidden rounded-xl border border-warm-border bg-surface-container-lowest p-0 shadow-xs transition-all",
                      isOutOfStock
                        ? "opacity-75"
                        : "hover:border-primary/40 hover:shadow-warm-sm"
                    )}
                  >
                    <div className="relative h-32 w-full overflow-hidden bg-surface-container sm:h-36">
                      {item.image ? (
                        <Image
                          src={item.image}
                          alt={item.imageAlt || item.name}
                          fill
                          sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 25vw"
                          className={cn(
                            "object-cover transition-transform duration-300",
                            isOutOfStock ? "grayscale" : "group-hover:scale-105"
                          )}
                          priority={idx < 2}
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-cream-sand/60">
                          <MaterialIcon
                            name="restaurant"
                            className="text-3xl text-on-surface-variant/40"
                          />
                        </div>
                      )}
                      {isOutOfStock && (
                        <div className="absolute inset-0 flex items-center justify-center bg-on-surface/40">
                          <Badge className="rounded-md bg-error px-2.5 py-0.5 text-[11px] font-extrabold tracking-wider text-on-primary uppercase shadow-xs">
                            Habis
                          </Badge>
                        </div>
                      )}
                      <div className="absolute top-2 left-2 flex flex-wrap items-center gap-1">
                        {item.tags.map((tag) => (
                          <Badge
                            key={tag.label}
                            className={cn(
                              "rounded px-1.5 py-0 text-[10px] font-bold shadow-xs",
                              tag.tone === "halal" &&
                                "bg-surface-container-lowest/95 text-tertiary",
                              tag.tone === "spicy" &&
                                "flex items-center gap-0.5 bg-primary text-on-primary",
                              tag.tone === "favorite" &&
                                "bg-secondary-fixed text-on-secondary-fixed"
                            )}
                          >
                            {tag.icon && (
                              <MaterialIcon
                                name={tag.icon}
                                className="text-[10px]"
                              />
                            )}
                            {tag.label}
                          </Badge>
                        ))}
                      </div>
                      {!isOutOfStock && item.stock <= 5 && (
                        <Badge className="absolute top-2 right-2 rounded bg-secondary-fixed/95 px-1.5 py-0 text-[10px] font-bold text-on-secondary-fixed shadow-xs">
                          Sisa {item.stock}
                        </Badge>
                      )}
                    </div>

                    <div className="flex flex-1 flex-col justify-between p-2.5 sm:p-3">
                      <div>
                        <div className="flex items-center justify-between gap-1.5">
                          <h2 className="line-clamp-1 text-xs sm:text-sm font-bold text-on-surface">
                            {item.name}
                          </h2>
                          {isOutOfStock && (
                            <Badge
                              variant="terracotta"
                              className="shrink-0 px-1.5 py-0 text-[10px] font-bold"
                            >
                              Habis
                            </Badge>
                          )}
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-on-surface-variant">
                          {item.description}
                        </p>
                      </div>

                      <div className="mt-2.5 flex items-center justify-between border-t border-warm-border/50 pt-2">
                        <span className="text-xs sm:text-sm font-bold text-primary tabular-nums">
                          {formatRupiah(item.price)}
                        </span>
                        <Button
                          type="button"
                          size="sm"
                          disabled={isOutOfStock || reachedStockLimit}
                          onClick={() => addToCart(item)}
                          className={cn(
                            "h-7 gap-1 rounded-md px-2 text-[11px] font-bold",
                            isOutOfStock
                              ? "cursor-not-allowed bg-surface-container text-on-surface-variant"
                              : "cursor-pointer bg-primary text-on-primary hover:bg-primary-container disabled:cursor-not-allowed disabled:opacity-60"
                          )}
                        >
                          <MaterialIcon
                            name={isOutOfStock ? "block" : "add"}
                            className="text-xs"
                          />
                          <span>
                            {isOutOfStock
                              ? "Habis"
                              : reachedStockLimit
                              ? "Maks. Stok"
                              : "Tambah"}
                          </span>
                        </Button>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </section>

        {/* Kanan: 4 Kolom (Panel Keranjang Pesanan Compact Sticky) */}
        <aside className="lg:sticky lg:top-16 lg:col-span-4">
          <Card className="flex flex-col gap-3 rounded-xl border border-warm-border bg-surface-container-lowest p-3 sm:p-4 shadow-warm-sm">
            <div className="flex items-center justify-between border-b border-warm-border/80 pb-2">
              <div>
                <h2 className="text-sm font-bold text-on-surface">
                  Keranjang Pesanan
                </h2>
                <p className="text-[11px] text-on-surface-variant">
                  Meja {activeTable} • Dine-In
                </p>
              </div>
              <Badge
                variant="terracottaFixed"
                className="px-2 py-0.5 text-[11px] font-bold tabular-nums"
              >
                {totals.totalQty} Item
              </Badge>
            </div>

            {/* Daftar Item Keranjang */}
            <div className="flex max-h-[300px] flex-col gap-2 overflow-y-auto pr-0.5">
              {cart.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-6 text-center text-on-surface-variant">
                  <MaterialIcon
                    name="shopping_bag"
                    className="mb-1 text-2xl opacity-40"
                  />
                  <p className="text-xs">
                    Keranjang kosong. Pilih menu di sebelah kiri.
                  </p>
                </div>
              ) : (
                cart.map((item, index) => (
                  <div
                    key={item.id}
                    className="flex flex-col gap-1.5 rounded-lg border border-warm-border/70 bg-cream-sand/60 p-2 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <h3 className="truncate font-semibold text-on-surface">
                          {item.name}
                        </h3>
                        <span className="font-bold text-primary tabular-nums">
                          {formatRupiah(item.price)}
                        </span>
                      </div>
                      <div className="flex shrink-0 items-center gap-1 rounded bg-surface-container-lowest p-0.5 border border-warm-border/60">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => decrementItem(index)}
                          aria-label={`Kurangi ${item.name}`}
                          className="h-6 w-6 p-0 text-on-surface hover:bg-cream-sand"
                        >
                          <MaterialIcon name="remove" className="text-xs" />
                        </Button>
                        <span className="w-5 text-center text-xs font-bold text-on-surface tabular-nums">
                          {item.qty}
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => incrementItem(index)}
                          aria-label={`Tambah ${item.name}`}
                          className="h-6 w-6 p-0 text-primary hover:bg-cream-sand hover:text-primary"
                        >
                          <MaterialIcon name="add" className="text-xs" />
                        </Button>
                      </div>
                    </div>

                    <Input
                      type="text"
                      aria-label={`Catatan untuk ${item.name}`}
                      value={item.note}
                      onChange={(e) => updateItemNote(index, e.target.value)}
                      placeholder="Catatan (mis. tidak pedas)..."
                      className="h-7 w-full rounded border-warm-border/60 bg-surface-container-lowest px-2 text-[11px] text-on-surface placeholder:text-on-surface-variant/60"
                    />
                  </div>
                ))
              )}
            </div>

            {/* Ringkasan Biaya Ringkas */}
            <div className="flex flex-col gap-1 rounded-lg border border-warm-border/60 bg-cream-sand/50 p-2.5 text-xs">
              <div className="flex items-center justify-between text-on-surface-variant">
                <span>Subtotal</span>
                <span className="font-medium text-on-surface tabular-nums">
                  {formatRupiah(totals.subtotal)}
                </span>
              </div>
              <div className="flex items-center justify-between text-on-surface-variant">
                <span>Pajak PB1 (10%)</span>
                <span className="font-medium text-on-surface tabular-nums">
                  {formatRupiah(totals.tax)}
                </span>
              </div>
              <div className="mt-1 flex items-center justify-between border-t border-warm-border/80 pt-1.5 font-bold">
                <span className="text-on-surface">Total Akhir</span>
                <span className="text-sm font-extrabold text-primary tabular-nums">
                  {formatRupiah(totals.total)}
                </span>
              </div>
            </div>

            {/* Tombol CTA Utama */}
            <Button
              type="button"
              onClick={handleSubmitOrder}
              disabled={cart.length === 0 || submitting}
              className="h-9 w-full cursor-pointer gap-1.5 rounded-lg bg-primary text-xs font-bold text-on-primary shadow-xs hover:bg-primary-container disabled:cursor-not-allowed disabled:opacity-60"
            >
              <MaterialIcon
                name={submitting ? "sync" : "skillet"}
                className={cn("text-sm", submitting && "animate-spin")}
              />
              <span>
                {submitting
                  ? "Mengirim ke dapur..."
                  : `Kirim Pesanan ke Dapur (Meja ${activeTable})`}
              </span>
            </Button>

            {/* Pesan Error Validasi Stok / Server */}
            {orderError && (
              <div
                role="alert"
                className="flex items-center gap-1.5 rounded-lg bg-error-container/20 p-2.5 text-xs font-semibold text-error"
              >
                <MaterialIcon name="error" className="shrink-0 text-sm" />
                <span>{orderError}</span>
              </div>
            )}

            {/* Notifikasi Sukses */}
            {orderSubmitted && (
              <div
                role="status"
                aria-live="polite"
                className="flex flex-col gap-2 rounded-lg bg-tertiary-fixed p-2.5 text-xs font-semibold text-on-tertiary-fixed shadow-xs"
              >
                <div className="flex items-center gap-1.5">
                  <MaterialIcon
                    name="check_circle"
                    className="shrink-0 text-sm"
                  />
                  <span>Pesanan Meja {activeTable} berhasil dikirim ke dapur!</span>
                </div>
                <Link
                  href="/pelanggan/antrean"
                  className="inline-flex h-7 items-center justify-center gap-1 rounded bg-tertiary px-2.5 text-[11px] font-bold text-on-tertiary hover:bg-tertiary/90 transition-colors"
                >
                  <MaterialIcon name="schedule" className="text-xs" />
                  <span>Pantau Status Pesanan &rarr;</span>
                </Link>
              </div>
            )}
          </Card>
        </aside>
      </div>
    </div>
  );
}

export function CustomerMenuView() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[50vh] items-center justify-center">
          <MaterialIcon
            name="sync"
            className="animate-spin text-2xl text-primary"
          />
        </div>
      }
    >
      <CustomerMenuContent />
    </Suspense>
  );
}
