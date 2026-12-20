"use client";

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
  clearTableSession,
  fetchTableSession,
  getActiveCustomerTable,
  setActiveCustomerTable,
  verifyTableQr,
} from "@/data/table-store";
import {
  createCustomerOrder,
  type OrderItem,
} from "@/data/order-store";
import { CustomerQrScanView } from "./customer-qr-scan-view";
import { getRoleDefaultPath, getStoredAuthUser } from "@/data/auth-store";

const CATEGORY_ICON_MAP: Record<CustomerMenuCategory, string> = {
  Semua: "restaurant_menu",
  Nasi: "rice_bowl",
  "Lauk Utama": "skillet",
  "Sayur & Pelengkap": "eco",
  Minuman: "local_cafe",
};

const CATEGORY_PLACEHOLDER_STYLES: Record<
  CustomerMenuItem["category"],
  { gradient: string; iconBg: string; iconColor: string; icon: string }
> = {
  Nasi: {
    gradient:
      "bg-gradient-to-br from-secondary-fixed/65 via-cream-sand to-parchment-white",
    iconBg: "bg-surface-container-lowest/90 border-secondary/20",
    iconColor: "text-secondary",
    icon: "rice_bowl",
  },
  "Lauk Utama": {
    gradient:
      "bg-gradient-to-br from-primary/15 via-secondary-container/15 to-cream-sand",
    iconBg: "bg-surface-container-lowest/85 border-primary/20",
    iconColor: "text-primary",
    icon: "skillet",
  },
  "Sayur & Pelengkap": {
    gradient:
      "bg-gradient-to-br from-tertiary/15 via-tertiary-fixed/35 to-cream-sand",
    iconBg: "bg-surface-container-lowest/85 border-tertiary/20",
    iconColor: "text-tertiary",
    icon: "eco",
  },
  Minuman: {
    gradient:
      "bg-gradient-to-br from-secondary-container/20 via-tertiary-fixed/35 to-cream-sand",
    iconBg: "bg-surface-container-lowest/85 border-tertiary/20",
    iconColor: "text-tertiary",
    icon: "local_cafe",
  },
};

function mapCustomerCategory(
  categoryId?: string
): CustomerMenuItem["category"] {
  if (categoryId === "nasi") return "Nasi";
  if (categoryId === "sayur" || categoryId === "dimsum")
    return "Sayur & Pelengkap";
  if (categoryId === "minuman") return "Minuman";
  return "Lauk Utama";
}

function normalizeTableParam(value: string): string {
  const digits = value.replace(/[^\d]/g, "");
  if (!digits) return value;
  return digits.padStart(2, "0");
}

function CustomerMenuContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const paramTable = searchParams?.get("meja") || searchParams?.get("table");
  const paramQr = searchParams?.get("qr");
  const [hydrated, setHydrated] = useState(false);
  const [activeTable, setActiveTableState] = useState<string | null>(null);
  const [sessionError, setSessionError] = useState<string | null>(null);

  // Staff yang sudah login tidak boleh mengakses halaman pelanggan
  useEffect(() => {
    const staff = getStoredAuthUser();
    if (!staff) return;
    router.replace(getRoleDefaultPath(staff.role));
  }, [router]);

  // Category, search, and loading states
  const [menuItems, setMenuItems] = useState<CustomerMenuItem[]>(CUSTOMER_MENU_ITEMS);
  const [loadingMenu, setLoadingMenu] = useState(true);
  const [activeCategory, setActiveCategory] =
    useState<CustomerMenuCategory>("Semua");
  const [searchQuery, setSearchQuery] = useState("");
  const [cart, setCart] = useState<CartItem[]>(INITIAL_CUSTOMER_CART);
  const [orderSubmitted, setOrderSubmitted] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadMenu = useCallback(async (showSkeleton = false) => {
    if (showSkeleton) setLoadingMenu(true);
    try {
      const url = showSkeleton ? `/api/menu?t=${Date.now()}` : "/api/menu";
      const res = await fetch(url, {
        cache: "no-store",
        headers: { "Cache-Control": "no-cache" },
      });
      if (!res.ok) return;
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
    } finally {
      setLoadingMenu(false);
    }
  }, []);

  // Sync menu from database
  useEffect(() => {
    const frameId = requestAnimationFrame(() => {
      void loadMenu(false);
    });
    return () => cancelAnimationFrame(frameId);
  }, [loadMenu]);

  // Verifikasi sesi meja lewat token QR (cookie httpOnly) sebelum menampilkan menu
  useEffect(() => {
    let cancelled = false;

    async function resolveTableSession() {
      const normalizedParam = paramTable ? normalizeTableParam(paramTable) : null;

      if (normalizedParam && paramQr) {
        const result = await verifyTableQr(normalizedParam, paramQr);
        if (cancelled) return;
        if (result.ok) {
          setActiveCustomerTable(result.tableNum);
          setActiveTableState(result.tableNum);
          setSessionError(null);
          // Sembunyikan token QR dari address bar agar tidak ikut tersalin/terbaca
          router.replace(
            `/pelanggan/menu?meja=${encodeURIComponent(result.tableNum)}`
          );
        } else {
          setActiveCustomerTable(null);
          setActiveTableState(null);
          setSessionError(result.error);
        }
        setHydrated(true);
        return;
      }

      const sessionTable = await fetchTableSession();
      if (cancelled) return;

      if (sessionTable) {
        if (!normalizedParam || normalizedParam === sessionTable) {
          setActiveCustomerTable(sessionTable);
          setActiveTableState(sessionTable);
          setSessionError(null);
        } else {
          setActiveTableState(null);
          setSessionError(
            "Nomor meja di link tidak sesuai dengan sesi QR Anda. Silakan scan QR yang tertempel di meja yang dituju."
          );
        }
      } else if (normalizedParam) {
        setActiveCustomerTable(null);
        setActiveTableState(null);
        setSessionError(
          "Link meja tidak valid. Silakan scan QR yang tertempel di meja Anda untuk mulai memesan."
        );
      } else {
        // localStorage tanpa cookie sesi valid = kedaluwarsa/dipalsukan
        if (getActiveCustomerTable()) setActiveCustomerTable(null);
        setActiveTableState(null);
      }
      setHydrated(true);
    }

    void resolveTableSession();

    const onTableChange = (e: Event) => {
      const customEvent = e as CustomEvent<string | null>;
      setActiveTableState(customEvent.detail);
    };

    window.addEventListener("kedaios_active_table_changed", onTableChange);
    return () => {
      cancelled = true;
      window.removeEventListener("kedaios_active_table_changed", onTableChange);
    };
  }, [paramTable, paramQr, router]);

  const categoryCounts = useMemo(() => {
    const counts: Record<CustomerMenuCategory, number> = {
      Semua: menuItems.length,
      Nasi: 0,
      "Lauk Utama": 0,
      "Sayur & Pelengkap": 0,
      Minuman: 0,
    };
    for (const item of menuItems) {
      counts[item.category] += 1;
    }
    return counts;
  }, [menuItems]);

  const filteredItems = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();
    return menuItems.filter((item) => {
      const matchesCat =
        activeCategory === "Semua" || item.category === activeCategory;
      const matchesQuery =
        query === "" ||
        item.name.toLowerCase().includes(query) ||
        item.description.toLowerCase().includes(query);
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

  function handleClearCart() {
    setCart([]);
    setOrderError(null);
    setOrderSubmitted(false);
  }

  function handleResetFilters() {
    setSearchQuery("");
    setActiveCategory("Semua");
  }

  function scrollToCartPanel() {
    document
      .getElementById("cart-panel")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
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
      await loadMenu(false);
      return;
    }

    setCart([]);
    setOrderSubmitted(true);
    await loadMenu(false);
  }

  async function handleRescanTable() {
    await clearTableSession();
    setActiveCustomerTable(null);
    setActiveTableState(null);
    setSessionError(null);
    router.replace("/pelanggan/menu");
  }

  // Tunggu hidrasi & verifikasi sesi meja sebelum menampilkan menu atau layar scan
  if (!hydrated) {
    return (
      <div className="bg-culinary-backdrop flex min-h-[calc(100vh-8.5rem)] w-full flex-col items-center justify-center gap-3 px-4 py-12 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-warm-border bg-surface-container-lowest shadow-warm-sm">
          <MaterialIcon
            name="sync"
            className="animate-spin text-2xl text-primary"
          />
        </div>
        <p className="text-xs font-semibold text-on-surface-variant">
          Memuat sesi meja Anda...
        </p>
      </div>
    );
  }

  // If no verified table session yet, display the QR scan instruction screen
  if (!activeTable) {
    return <CustomerQrScanView errorMessage={sessionError} />;
  }

  return (
    <div className="bg-culinary-backdrop min-h-[calc(100vh-8.5rem)] w-full">
      <div
        className={cn(
          "mx-auto w-full max-w-7xl px-4 py-5 sm:px-6",
          cart.length > 0 && "pb-24 lg:pb-6"
        )}
      >
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* Kolom Kiri (8 Kolom): Banner Meja, Pencarian, Kategori & Katalog */}
          <section className="animate-fade-up flex min-w-0 flex-col gap-5 lg:col-span-8">
            {/* Banner Meja & Pencarian Modern */}
            <div className="relative overflow-hidden rounded-2xl border border-warm-border bg-surface-container-lowest/95 p-4 shadow-warm-sm">
              <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-primary via-secondary-container to-tertiary/70" />
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div className="flex min-w-0 items-start gap-3 sm:items-center">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-primary/15 bg-primary/10 text-primary shadow-2xs">
                    <MaterialIcon name="table_restaurant" className="text-xl" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h1 className="text-base font-extrabold tracking-tight text-on-surface sm:text-lg">
                        Meja {activeTable}
                      </h1>
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-tertiary/20 bg-tertiary/10 px-2.5 py-0.5 text-[11px] font-bold text-tertiary">
                        <span className="relative flex h-2 w-2">
                          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-tertiary opacity-65" />
                          <span className="relative inline-flex h-2 w-2 rounded-full bg-tertiary" />
                        </span>
                        <span>Dine-In • Terhubung KDS Dapur</span>
                      </span>
                    </div>

                    <p className="text-[11px] leading-snug text-on-surface-variant">
                      <span className="font-bold text-primary">Prasmanan</span> —
                      bebas pilih nasi, lauk, sayur, &amp; minuman sesuai selera.
                    </p>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-on-surface-variant">
                      <span className="inline-flex items-center gap-1 font-medium">
                        <MaterialIcon
                          name="schedule"
                          className="text-sm text-secondary"
                        />
                        <span>Est. 10–15 mnt</span>
                      </span>
                      <span className="text-warm-border">•</span>
                      <button
                        type="button"
                        onClick={() => void handleRescanTable()}
                        title="Ganti atau scan ulang meja"
                        className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-full border border-warm-border bg-cream-sand px-3 text-[11px] font-bold text-on-surface-variant transition-colors hover:border-primary/40 hover:bg-parchment-white hover:text-primary"
                      >
                        <MaterialIcon
                          name="qr_code_scanner"
                          className="text-xs text-primary"
                        />
                        <span>Ganti Meja</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Kolom Pencarian Rounded-Full */}
                <search className="relative w-full shrink-0 sm:w-72">
                  <label htmlFor="menu-search" className="sr-only">
                    Cari menu
                  </label>
                  <MaterialIcon
                    name="search"
                    className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-base text-on-surface-variant/80"
                  />
                  <Input
                    id="menu-search"
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari rendang, ayam bakar, sambal ijo..."
                    className="h-10 rounded-full border border-warm-border bg-cream-sand/60 pr-9 pl-10 text-xs text-on-surface placeholder:text-on-surface-variant/65 focus-visible:bg-surface-container-lowest focus-visible:ring-1 focus-visible:ring-primary"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      aria-label="Hapus pencarian"
                      className="absolute top-1/2 right-2.5 flex h-6 w-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-on-surface-variant transition-colors hover:bg-warm-border/50 hover:text-on-surface"
                    >
                      <MaterialIcon name="close" className="text-sm" />
                    </button>
                  )}
                </search>
              </div>
            </div>

            {/* Tab Kategori Pill Interaktif */}
            <div className="no-scrollbar flex w-full items-center gap-2 overflow-x-auto pb-1">
              {CUSTOMER_MENU_CATEGORIES.map((category) => {
                const active = activeCategory === category;
                const count = categoryCounts[category];
                return (
                  <button
                    key={category}
                    type="button"
                    onClick={() => setActiveCategory(category)}
                    className={cn(
                      "inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-xs font-bold whitespace-nowrap transition-all",
                      active
                        ? "bg-primary text-on-primary shadow-warm-sm"
                        : "border border-warm-border bg-surface-container-lowest text-on-surface-variant hover:border-primary/40 hover:text-on-surface"
                    )}
                  >
                    <MaterialIcon
                      name={CATEGORY_ICON_MAP[category]}
                      className="text-sm"
                    />
                    <span>{category}</span>
                    <span
                      className={cn(
                        "ml-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10px] font-extrabold tabular-nums",
                        active
                          ? "bg-white/20 text-on-primary"
                          : "bg-cream-sand text-on-surface-variant"
                      )}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Loading Skeleton / Empty State / Grid Kartu Menu */}
            {loadingMenu ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <Card
                    key={idx}
                    className="overflow-hidden rounded-2xl border border-warm-border bg-surface-container-lowest p-0 shadow-warm-sm"
                  >
                    <div className="h-40 w-full animate-pulse bg-cream-sand" />
                    <div className="space-y-2.5 p-4">
                      <div className="h-4 w-3/4 animate-pulse rounded-md bg-cream-sand" />
                      <div className="space-y-1.5">
                        <div className="h-3 w-full animate-pulse rounded-md bg-cream-sand/80" />
                        <div className="h-3 w-2/3 animate-pulse rounded-md bg-cream-sand/80" />
                      </div>
                      <div className="flex items-center justify-between border-t border-warm-border/50 pt-3">
                        <div className="h-5 w-20 animate-pulse rounded-md bg-cream-sand" />
                        <div className="h-8 w-24 animate-pulse rounded-full bg-cream-sand" />
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            ) : filteredItems.length === 0 ? (
              <Card className="flex flex-col items-center justify-center gap-3 rounded-3xl border border-warm-border bg-surface-container-lowest/95 px-6 py-12 text-center shadow-warm-sm">
                <div className="flex h-16 w-16 items-center justify-center rounded-full border border-primary/20 bg-primary/10 text-primary">
                  <MaterialIcon
                    name={
                      searchQuery || activeCategory !== "Semua"
                        ? "search_off"
                        : "restaurant_menu"
                    }
                    className="text-3xl"
                  />
                </div>

                {searchQuery || activeCategory !== "Semua" ? (
                  <>
                    <div className="max-w-sm space-y-1">
                      <h2 className="text-sm font-extrabold text-on-surface">
                        Menu tidak ditemukan
                      </h2>
                      <p className="text-xs leading-relaxed text-on-surface-variant">
                        {searchQuery
                          ? `Tidak ada hidangan yang cocok dengan "${searchQuery}" pada kategori ${activeCategory}.`
                          : `Belum ada menu tersedia pada kategori ${activeCategory}.`}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleResetFilters}
                      className="mt-1 h-9 cursor-pointer gap-1.5 rounded-full border-warm-border bg-cream-sand px-4 text-xs font-bold text-on-surface hover:border-primary/40 hover:text-primary"
                    >
                      <MaterialIcon name="restart_alt" className="text-sm" />
                      <span>Reset Pencarian</span>
                    </Button>
                  </>
                ) : (
                  <>
                    <div className="max-w-sm space-y-1">
                      <h2 className="text-sm font-extrabold text-on-surface">
                        Katalog menu sedang disiapkan
                      </h2>
                      <p className="text-xs leading-relaxed text-on-surface-variant">
                        Belum ada daftar hidangan yang aktif di database. Muat
                        ulang katalog atau tambahkan menu melalui Panel Admin.
                      </p>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
                      <Button
                        type="button"
                        onClick={() => void loadMenu(true)}
                        className="h-9 cursor-pointer gap-1.5 rounded-full bg-primary px-4 text-xs font-bold text-on-primary shadow-warm-sm hover:bg-primary-container"
                      >
                        <MaterialIcon name="refresh" className="text-sm" />
                        <span>Muat Ulang Menu</span>
                      </Button>
                      <Link
                        href="/admin/menu"
                        className="inline-flex h-9 items-center gap-1.5 rounded-full border border-warm-border bg-cream-sand px-4 text-xs font-bold text-on-surface-variant transition-colors hover:border-primary/40 hover:text-primary"
                      >
                        <MaterialIcon
                          name="admin_panel_settings"
                          className="text-sm"
                        />
                        <span>Panel Admin Menu</span>
                      </Link>
                    </div>
                  </>
                )}
              </Card>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {filteredItems.map((item, idx) => {
                  const isOutOfStock = !item.isAvailable || item.stock <= 0;
                  const isLowStock =
                    !isOutOfStock && item.stock > 0 && item.stock <= 5;
                  const cartIndex = cart.findIndex((c) => c.id === item.id);
                  const cartQty = cartIndex !== -1 ? cart[cartIndex].qty : 0;
                  const reachedStockLimit =
                    !isOutOfStock && cartQty >= item.stock;
                  const placeholder = CATEGORY_PLACEHOLDER_STYLES[item.category];

                  return (
                    <Card
                      key={item.id}
                      className={cn(
                        "group flex flex-col justify-between overflow-hidden rounded-2xl border border-warm-border bg-surface-container-lowest p-0 shadow-warm-sm transition-all",
                        isOutOfStock
                          ? "opacity-80"
                          : "hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-warm-md"
                      )}
                    >
                      {/* Area Gambar / Culinary Placeholder */}
                      <div className="relative h-40 w-full overflow-hidden">
                        {item.image ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={item.image}
                            alt={item.imageAlt || item.name}
                            loading={idx < 3 ? "eager" : "lazy"}
                            className={cn(
                              "h-full w-full object-cover transition-transform duration-300",
                              isOutOfStock
                                ? "grayscale"
                                : "group-hover:scale-105"
                            )}
                          />
                        ) : (
                          <div
                            className={cn(
                              "relative flex h-full w-full flex-col items-center justify-center overflow-hidden",
                              placeholder.gradient,
                              isOutOfStock && "grayscale"
                            )}
                          >
                            <div
                              className="pointer-events-none absolute inset-0 opacity-35"
                              style={{
                                backgroundImage:
                                  "radial-gradient(rgba(91, 64, 60, 0.16) 1px, transparent 1px)",
                                backgroundSize: "16px 16px",
                              }}
                            />
                            <div
                              className={cn(
                                "relative z-10 flex h-16 w-16 items-center justify-center rounded-2xl border shadow-warm-sm transition-transform duration-300",
                                placeholder.iconBg,
                                !isOutOfStock && "group-hover:scale-105"
                              )}
                            >
                              <MaterialIcon
                                name={placeholder.icon}
                                className={cn("text-3xl", placeholder.iconColor)}
                              />
                            </div>
                            <span className="relative z-10 mt-2 text-[10px] font-bold tracking-widest text-on-surface-variant/75 uppercase">
                              {item.category}
                            </span>
                          </div>
                        )}

                        {/* Overlay Badge Pojok Kiri Atas */}
                        {item.tags.length > 0 && (
                          <div className="absolute top-2.5 left-2.5 z-10 flex flex-wrap items-center gap-1">
                            {item.tags.map((tag) => (
                              <Badge
                                key={tag.label}
                                className={cn(
                                  "rounded-full px-2.5 py-0.5 text-[10px] font-bold shadow-xs",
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
                        )}

                        {/* Label Stok Menipis */}
                        {isLowStock && (
                          <span className="absolute top-2.5 right-2.5 z-10 rounded-full border border-secondary/25 bg-secondary-fixed/95 px-2.5 py-0.5 text-[10px] font-bold text-on-secondary-fixed shadow-xs">
                            Tersisa {item.stock} porsi
                          </span>
                        )}

                        {/* Overlay Stok Habis */}
                        {isOutOfStock && (
                          <div className="absolute inset-0 z-20 flex items-center justify-center bg-on-surface/55 backdrop-blur-[1px]">
                            <span className="rounded-full bg-error px-3.5 py-1 text-[11px] font-extrabold tracking-wider text-on-primary uppercase shadow-warm-sm">
                              Stok Habis
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Konten Kartu Menu */}
                      <div className="flex flex-1 flex-col justify-between p-3.5 sm:p-4">
                        <div className="space-y-1">
                          <h2 className="line-clamp-1 text-sm font-extrabold text-on-surface">
                            {item.name}
                          </h2>
                          <p className="line-clamp-2 text-xs leading-relaxed text-on-surface-variant">
                            {item.description ||
                              "Hidangan segar dimasak langsung oleh dapur Kedai Makan Qiu-Qiu."}
                          </p>
                        </div>

                        <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-warm-border/60 pt-3">
                          <span className="text-base font-extrabold text-primary tabular-nums">
                            {formatRupiah(item.price)}
                          </span>

                          {isOutOfStock ? (
                            <Button
                              type="button"
                              size="sm"
                              disabled
                              className="h-8 cursor-not-allowed gap-1 rounded-full border border-warm-border bg-cream-sand px-3 text-[11px] font-bold text-on-surface-variant"
                            >
                              <MaterialIcon name="block" className="text-xs" />
                              <span>Habis</span>
                            </Button>
                          ) : cartIndex !== -1 ? (
                            /* Stepper Inline - [qty] + */
                            <div className="inline-flex h-8 items-center gap-1 rounded-full border border-primary/30 bg-primary/5 p-0.5">
                              <button
                                type="button"
                                onClick={() => decrementItem(cartIndex)}
                                aria-label={`Kurangi ${item.name}`}
                                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-surface-container-lowest text-on-surface shadow-2xs transition-colors hover:bg-cream-sand"
                              >
                                <MaterialIcon
                                  name="remove"
                                  className="text-xs"
                                />
                              </button>
                              <span className="min-w-6 text-center text-xs font-extrabold text-primary tabular-nums">
                                {cartQty}
                              </span>
                              <button
                                type="button"
                                disabled={reachedStockLimit}
                                onClick={() => incrementItem(cartIndex)}
                                aria-label={`Tambah ${item.name}`}
                                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-primary text-on-primary shadow-2xs transition-colors hover:bg-primary-container disabled:cursor-not-allowed disabled:opacity-45"
                              >
                                <MaterialIcon name="add" className="text-xs" />
                              </button>
                            </div>
                          ) : (
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => addToCart(item)}
                              className="h-8 cursor-pointer gap-1 rounded-full bg-primary px-3.5 text-xs font-bold text-on-primary shadow-xs transition-all hover:bg-primary-container"
                            >
                              <MaterialIcon name="add" className="text-sm" />
                              <span>Tambah</span>
                            </Button>
                          )}
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </section>

          {/* Kolom Kanan (4 Kolom): Panel Keranjang Pesanan Sticky */}
          <aside
            id="cart-panel"
            className="animate-fade-up scroll-mt-20 lg:sticky lg:top-20 lg:col-span-4"
          >
            <Card className="flex flex-col gap-4 rounded-3xl border border-warm-border bg-surface-container-lowest p-5 shadow-warm-md">
              {/* Header Keranjang */}
              <div className="flex items-start justify-between gap-2 border-b border-warm-border/80 pb-3">
                <div>
                  <h2 className="text-base font-extrabold text-on-surface">
                    Keranjang Pesanan
                  </h2>
                  <p className="mt-0.5 text-xs text-on-surface-variant">
                    Meja {activeTable} • Dine-In
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <Badge
                    variant="terracottaFixed"
                    className="rounded-full px-2.5 py-0.5 text-[11px] font-bold tabular-nums"
                  >
                    {totals.totalQty} Item
                  </Badge>
                  {cart.length > 0 && (
                    <button
                      type="button"
                      onClick={handleClearCart}
                      className="cursor-pointer text-[11px] font-semibold text-on-surface-variant transition-colors hover:text-error hover:underline"
                    >
                      Kosongkan
                    </button>
                  )}
                </div>
              </div>

              {/* Daftar Item Keranjang */}
              <div className="flex max-h-[320px] flex-col gap-2.5 overflow-y-auto pr-0.5">
                {cart.length === 0 ? (
                  <div className="flex flex-col items-center justify-center gap-2.5 py-7 text-center">
                    <div className="flex h-14 w-14 items-center justify-center rounded-full border border-warm-border bg-cream-sand text-on-surface-variant/65">
                      <MaterialIcon name="shopping_bag" className="text-2xl" />
                    </div>
                    <p className="max-w-[220px] text-xs leading-relaxed text-on-surface-variant">
                      Keranjang masih kosong. Pilih hidangan favorit Anda dari
                      katalog di samping.
                    </p>
                  </div>
                ) : (
                  cart.map((item, index) => {
                    const menu = menuItems.find((m) => m.id === item.id);
                    const atLimit = Boolean(menu && item.qty >= menu.stock);
                    return (
                      <div
                        key={item.id}
                        className="flex flex-col gap-2 rounded-2xl border border-warm-border/80 bg-cream-sand/55 p-3 text-xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <h3 className="truncate font-bold text-on-surface">
                              {item.name}
                            </h3>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] tabular-nums">
                              <span className="text-on-surface-variant">
                                {formatRupiah(item.price)} × {item.qty}
                              </span>
                              <span className="text-warm-border">•</span>
                              <span className="font-extrabold text-primary">
                                {formatRupiah(item.price * item.qty)}
                              </span>
                            </div>
                          </div>

                          {/* Pill Stepper */}
                          <div className="inline-flex shrink-0 items-center gap-0.5 rounded-full border border-warm-border bg-surface-container-lowest p-0.5 shadow-2xs">
                            <button
                              type="button"
                              onClick={() => decrementItem(index)}
                              aria-label={`Kurangi ${item.name}`}
                              className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-on-surface transition-colors hover:bg-cream-sand"
                            >
                              <MaterialIcon name="remove" className="text-xs" />
                            </button>
                            <span className="min-w-5 text-center text-xs font-extrabold text-on-surface tabular-nums">
                              {item.qty}
                            </span>
                            <button
                              type="button"
                              disabled={atLimit}
                              onClick={() => incrementItem(index)}
                              aria-label={`Tambah ${item.name}`}
                              className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-primary transition-colors hover:bg-primary/10 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <MaterialIcon name="add" className="text-xs" />
                            </button>
                          </div>
                        </div>

                        <Input
                          type="text"
                          aria-label={`Catatan untuk ${item.name}`}
                          value={item.note}
                          onChange={(e) => updateItemNote(index, e.target.value)}
                          placeholder="Catatan rasa/request (mis. tidak pedas)..."
                          className="h-8 w-full rounded-lg border-warm-border/70 bg-surface-container-lowest px-2.5 text-[11px] text-on-surface placeholder:text-on-surface-variant/60"
                        />
                      </div>
                    );
                  })
                )}
              </div>

              {/* Ringkasan Biaya Bergaya Struk Modern */}
              <div className="flex flex-col gap-1.5 rounded-2xl border border-warm-border/80 bg-cream-sand/70 p-3.5 text-xs">
                <div className="flex items-center justify-between text-on-surface-variant">
                  <span>Subtotal</span>
                  <span className="font-semibold text-on-surface tabular-nums">
                    {formatRupiah(totals.subtotal)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-on-surface-variant">
                  <span>Pajak PB1 (10%)</span>
                  <span className="font-semibold text-on-surface tabular-nums">
                    {formatRupiah(totals.tax)}
                  </span>
                </div>
                <div className="mt-1.5 flex items-center justify-between border-t border-dashed border-warm-border pt-2.5 font-bold">
                  <span className="text-sm font-extrabold text-on-surface">
                    Total Akhir
                  </span>
                  <span className="text-base font-extrabold text-primary tabular-nums">
                    {formatRupiah(totals.total)}
                  </span>
                </div>
              </div>

              {/* Tombol CTA Utama */}
              <Button
                type="button"
                onClick={handleSubmitOrder}
                disabled={cart.length === 0 || submitting}
                className={cn(
                  "h-11 w-full gap-2 rounded-xl text-xs font-bold transition-all",
                  cart.length === 0 && !submitting
                    ? "cursor-not-allowed border border-warm-border bg-cream-sand text-on-surface-variant opacity-80"
                    : "cursor-pointer bg-primary text-on-primary shadow-warm-sm hover:bg-primary-container disabled:cursor-not-allowed disabled:opacity-65"
                )}
              >
                <MaterialIcon
                  name={submitting ? "sync" : "skillet"}
                  className={cn("text-base", submitting && "animate-spin")}
                />
                <span>
                  {submitting
                    ? "Mengirim Pesanan ke Dapur..."
                    : `Kirim Pesanan ke Dapur (Meja ${activeTable})`}
                </span>
              </Button>

              {/* Pesan Error Validasi Stok / Server */}
              {orderError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-2xl border border-error/20 bg-error-container/25 p-3 text-xs font-semibold text-error"
                >
                  <MaterialIcon
                    name="error"
                    className="mt-0.5 shrink-0 text-sm"
                  />
                  <span>{orderError}</span>
                </div>
              )}

              {/* Banner Sukses Setelah Submit */}
              {orderSubmitted && (
                <div
                  role="status"
                  aria-live="polite"
                  className="flex flex-col gap-2.5 rounded-2xl border border-tertiary/25 bg-tertiary-fixed/75 p-3.5 text-xs font-semibold text-on-tertiary-fixed shadow-xs"
                >
                  <div className="flex items-start gap-2">
                    <MaterialIcon
                      name="check_circle"
                      filled
                      className="mt-0.5 shrink-0 text-base text-tertiary"
                    />
                    <span>
                      Pesanan Meja {activeTable} berhasil dikirim ke dapur!
                    </span>
                  </div>
                  <Link
                    href="/pelanggan/antrean"
                    className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-tertiary px-3 text-xs font-bold text-on-tertiary shadow-xs transition-colors hover:bg-tertiary-container"
                  >
                    <MaterialIcon name="schedule" className="text-sm" />
                    <span>Pantau Status Pesanan</span>
                    <MaterialIcon name="arrow_forward" className="text-sm" />
                  </Link>
                </div>
              )}
            </Card>
          </aside>
        </div>
      </div>

      {/* Floating Cart Bar Khusus Mobile */}
      {cart.length > 0 && (
        <button
          type="button"
          onClick={scrollToCartPanel}
          className="fixed right-4 bottom-4 left-4 z-40 flex cursor-pointer items-center justify-between gap-3 rounded-2xl bg-on-surface px-4 py-3 text-white shadow-warm-lg transition-transform active:scale-[0.99] lg:hidden"
        >
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary text-xs font-extrabold text-on-primary tabular-nums">
              {totals.totalQty}
            </span>
            <div className="text-left">
              <p className="text-xs font-extrabold leading-tight">
                Lihat Keranjang
              </p>
              <p className="text-[10px] text-white/75">
                Meja {activeTable} • Termasuk PB1 10%
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-sm font-extrabold tabular-nums">
              {formatRupiah(totals.total)}
            </span>
            <MaterialIcon name="arrow_downward" className="text-base" />
          </div>
        </button>
      )}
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
