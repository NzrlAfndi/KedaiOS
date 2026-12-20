"use client";

import Image from "next/image";
import { useCallback, useEffect, useMemo, useState } from "react";
import { cn } from "cn";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { MaterialIcon } from "@/components/material-icon";
import { TableQrManagerDialog } from "@/components/table-qr-manager-dialog";
import {
  ADMIN_MENU_CATEGORIES,
  formatRupiah,
  type AdjustmentLogItem,
  type AdminKitchenStation,
  type AdminMenuCategory,
  type AdminMenuItem,
  type AdminStockStatus,
} from "@/data/kedaios-data";

const STATION_META: Record<
  AdminKitchenStation,
  { label: string; icon: string }
> = {
  wok: { label: "Lauk & Gulai", icon: "skillet" },
  dimsum: { label: "Nasi & Prasmanan", icon: "rice_bowl" },
  minuman: { label: "Minuman", icon: "local_cafe" },
};

const CATEGORY_META: Record<Exclude<AdminMenuCategory, "all">, string> = {
  nasi: "Nasi",
  lauk: "Lauk Utama",
  sayur: "Sayur & Pelengkap",
  minuman: "Minuman",
};

function normalizeCategory(
  categoryId?: string
): Exclude<AdminMenuCategory, "all"> {
  if (categoryId === "nasi") return "nasi";
  if (categoryId === "sayur" || categoryId === "dimsum") return "sayur";
  if (categoryId === "minuman") return "minuman";
  return "lauk";
}

function normalizeStation(station?: string): AdminKitchenStation {
  if (station === "dimsum") return "dimsum";
  if (station === "minuman" || station === "bar") return "minuman";
  return "wok";
}

function getStockStatus(stock: number): AdminStockStatus {
  if (stock === 0) return "empty";
  if (stock < 5) return "critical";
  return "ready";
}

function mapApiMenu(raw: {
  id: string;
  name: string;
  categoryId?: string;
  price: number;
  stock?: number;
  station?: string;
  image?: string;
}): AdminMenuItem {
  const category = normalizeCategory(raw.categoryId);
  const station = normalizeStation(raw.station);
  return {
    id: raw.id,
    name: raw.name,
    sku: `SKU: QQ-${raw.id.slice(-4).toUpperCase()}`,
    category,
    categoryLabel: CATEGORY_META[category] || "Menu",
    price: raw.price,
    stock: raw.stock || 0,
    station,
    stationLabel: STATION_META[station]?.label || "Lauk & Gulai",
    stationIcon: STATION_META[station]?.icon || "skillet",
    image: raw.image,
    imageAlt: raw.name,
    badges: [],
  };
}

export function AdminMenuStockView() {
  const [items, setItems] = useState<AdminMenuItem[]>([]);
  const [logs, setLogs] = useState<AdjustmentLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const loadMenu = useCallback(async () => {
    try {
      const res = await fetch("/api/menu", { cache: "no-store" });
      const data = await res.json();
      if (Array.isArray(data)) {
        setItems(data.map(mapApiMenu));
      }
    } catch {
      // Keep the last known list; empty state is shown when DB is unreachable.
    }
    setLoading(false);
  }, []);

  // Sync menu from database
  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const res = await fetch("/api/menu", { cache: "no-store" });
        const data = await res.json();
        if (!cancelled && Array.isArray(data)) {
          setItems(data.map(mapApiMenu));
        }
      } catch {
        // Keep the last known list; empty state is shown when DB is unreachable.
      }
      if (!cancelled) setLoading(false);
    }

    load();
    return () => {
      cancelled = true;
    };
  }, []);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] =
    useState<AdminMenuCategory>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | AdminStockStatus>(
    "all"
  );
  const [stationFilter, setStationFilter] = useState<
    "all" | AdminKitchenStation
  >("all");
  const [quickSyncDone, setQuickSyncDone] = useState(false);
  const [recapDownloaded, setRecapDownloaded] = useState(false);
  const [tableQrDialogOpen, setTableQrDialogOpen] = useState(false);

  // Dialog states for Add & Edit menu
  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<AdminMenuItem | null>(null);
  const [formName, setFormName] = useState("");
  const [formSku, setFormSku] = useState("");
  const [formCategory, setFormCategory] =
    useState<Exclude<AdminMenuCategory, "all">>("lauk");
  const [formPrice, setFormPrice] = useState("18000");
  const [formStock, setFormStock] = useState("20");
  const [formStation, setFormStation] = useState<AdminKitchenStation>("wok");

  const stats = useMemo(() => {
    const currentReady = items.filter(
      (i) => getStockStatus(i.stock) === "ready"
    ).length;
    const currentCritical = items.filter(
      (i) => getStockStatus(i.stock) === "critical"
    ).length;
    const currentEmpty = items.filter(
      (i) => getStockStatus(i.stock) === "empty"
    ).length;

    const totalCatalog = items.length;
    const readyCount = currentReady;
    const criticalCount = currentCritical;
    const emptyCount = currentEmpty;
    const readyPercent =
      totalCatalog > 0 ? ((readyCount / totalCatalog) * 100).toFixed(1) : "0.0";

    return {
      totalCatalog,
      readyCount,
      criticalCount,
      emptyCount,
      readyPercent,
    };
  }, [items]);

  const filteredItems = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();
    return items.filter((item) => {
      const status = getStockStatus(item.stock);
      const matchesQuery =
        query === "" ||
        item.name.toLowerCase().includes(query) ||
        item.sku.toLowerCase().includes(query) ||
        item.categoryLabel.toLowerCase().includes(query) ||
        item.stationLabel.toLowerCase().includes(query);
      const matchesCat =
        activeCategory === "all" || item.category === activeCategory;
      const matchesStatus = statusFilter === "all" || status === statusFilter;
      const matchesStation =
        stationFilter === "all" || item.station === stationFilter;
      return matchesQuery && matchesCat && matchesStatus && matchesStation;
    });
  }, [items, searchQuery, activeCategory, statusFilter, stationFilter]);

  function prependLog(
    title: string,
    subtitle: string,
    dotTone: AdjustmentLogItem["dotTone"]
  ) {
    setLogs((prev) => [
      { id: `log-${Date.now()}`, title, subtitle, dotTone },
      ...prev.slice(0, 4),
    ]);
  }

  async function updateStock(id: string, nextStock: number) {
    const safeStock = Math.max(0, nextStock);
    const previous = items.find((item) => item.id === id);

    setItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, stock: safeStock } : item
      )
    );

    try {
      const res = await fetch("/api/menu", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          stock: safeStock,
          isAvailable: safeStock > 0,
        }),
      });
      if (!res.ok) throw new Error("Gagal menyimpan stok");
    } catch {
      // Revert optimistic update if the database write failed.
      if (previous) {
        setItems((prev) =>
          prev.map((item) =>
            item.id === id ? { ...item, stock: previous.stock } : item
          )
        );
      }
    }
  }

  async function toggleSoldOut(item: AdminMenuItem) {
    if (item.stock > 0) {
      await updateStock(item.id, 0);
      prependLog(
        `${item.name} diset HABIS`,
        "Baru saja • Oleh Staf Operasional",
        "primary"
      );
    } else {
      await updateStock(item.id, 20);
      prependLog(
        `Stok ${item.name} +20 porsi`,
        "Baru saja • Restock Cepat",
        "tertiary"
      );
    }
  }

  async function handleQuickSync() {
    const targets = items.filter((item) => item.stock < 10);

    setItems((prev) =>
      prev.map((item) => (item.stock < 10 ? { ...item, stock: 25 } : item))
    );

    await Promise.all(
      targets.map((item) =>
        fetch("/api/menu", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: item.id, stock: 25, isAvailable: true }),
        }).catch(() => {})
      )
    );

    await loadMenu();
    prependLog(
      "Mode Cepat: Semua stok kritis diisi 25 porsi",
      "Baru saja • Sinkronisasi Massal",
      "tertiary"
    );
    setQuickSyncDone(true);
    setTimeout(() => setQuickSyncDone(false), 2000);
  }

  function openAddModal() {
    setEditingItem(null);
    setFormError(null);
    setFormName("");
    setFormSku(`SKU: QQ-NEW-0${items.length + 1}`);
    setFormCategory("lauk");
    setFormPrice("18000");
    setFormStock("20");
    setFormStation("wok");
    setFormOpen(true);
  }

  function openEditModal(item: AdminMenuItem) {
    setEditingItem(item);
    setFormError(null);
    setFormName(item.name);
    setFormSku(item.sku);
    setFormCategory(item.category);
    setFormPrice(String(item.price));
    setFormStock(String(item.stock));
    setFormStation(item.station);
    setFormOpen(true);
  }

  async function handleSaveMenu(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;

    const cleanName = formName.trim();
    if (!cleanName) {
      setFormError("Nama menu wajib diisi.");
      return;
    }
    const numericPrice = Math.round(Number(formPrice));
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      setFormError("Harga jual harus berupa angka lebih dari 0.");
      return;
    }
    const numericStock = Math.max(0, Math.floor(Number(formStock) || 0));
    setSaving(true);
    setFormError(null);

    const payload = {
      name: cleanName,
      price: numericPrice,
      categoryId: formCategory,
      station: formStation,
      stock: numericStock,
      isAvailable: numericStock > 0,
    };

    const res = await fetch("/api/menu", {
      method: editingItem ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        editingItem ? { id: editingItem.id, ...payload } : payload
      ),
    }).catch(() => null);

    if (!res?.ok) {
      const data = res ? await res.json().catch(() => null) : null;
      setFormError(
        (data && typeof data.error === "string" && data.error) ||
          "Gagal menyimpan menu. Pastikan Anda masuk sebagai admin dan database aktif."
      );
      setSaving(false);
      return;
    }

    prependLog(
      editingItem
        ? `${cleanName} diperbarui`
        : `Menu baru: ${cleanName}`,
      editingItem
        ? `Baru saja • Stok ${numericStock} porsi`
        : `Baru saja • Stok awal ${numericStock} porsi`,
      editingItem && numericStock === 0 ? "primary" : "tertiary"
    );
    await loadMenu();
    setSaving(false);
    setFormOpen(false);
  }

  function handleDownloadRecap() {
    setRecapDownloaded(true);
    setTimeout(() => setRecapDownloaded(false), 2500);
  }

  return (
    <div className="flex w-full flex-col gap-3 px-3 py-3 sm:px-5 sm:py-4 xl:px-margin-lg">
      {/* Top Bar: Header & Primary Actions */}
      <div className="flex flex-col justify-between gap-2.5 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="rounded bg-primary/10 px-1.5 py-0.5 font-bold uppercase tracking-wider text-primary">
              Katalog &amp; Stok
            </span>
            <span className="text-outline">•</span>
            <span className="flex items-center gap-1 text-tertiary font-medium">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-tertiary" />
              Sinkron POS &amp; KDS Aktif
            </span>
          </div>
          <h1 className="mt-0.5 text-base sm:text-lg font-extrabold tracking-tight text-on-surface">
            Manajemen Katalog Menu &amp; Kontrol Stok Harian
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setTableQrDialogOpen(true)}
            className="h-8 gap-1.5 border-warm-border bg-cream-sand px-2.5 text-xs font-bold text-primary hover:bg-primary/10"
          >
            <MaterialIcon name="qr_code_2" className="text-sm text-primary" />
            <span>Kelola Meja &amp; QR</span>
          </Button>

          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleQuickSync}
            className="h-8 gap-1 rounded-lg border border-warm-border bg-surface-container px-2.5 text-xs font-semibold text-on-surface hover:bg-surface-container-high"
          >
            <MaterialIcon
              name={quickSyncDone ? "done_all" : "check_circle"}
              className="text-sm text-tertiary"
            />
            <span>{quickSyncDone ? "Semua Siap!" : "Set Semua Siap"}</span>
          </Button>

          <Button
            type="button"
            size="sm"
            onClick={openAddModal}
            className="h-8 gap-1 rounded-lg bg-primary px-3 text-xs font-bold text-on-primary shadow-xs hover:bg-primary-container"
          >
            <MaterialIcon name="add" className="text-sm" />
            <span>Tambah Menu</span>
          </Button>
        </div>
      </div>

      {/* Metrik Cepat Inventaris (4 Stat Bento Tiles) */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Card className="flex flex-col justify-between rounded-xl border border-warm-border bg-surface-container-lowest p-2.5 sm:p-3 shadow-xs">
          <div className="flex items-center justify-between text-[11px] text-on-surface-variant font-semibold">
            <span>Total Menu</span>
            <MaterialIcon name="restaurant_menu" className="text-sm text-on-surface-variant" />
          </div>
          <div className="mt-1 flex items-baseline gap-1">
            <span className="text-xl font-black text-on-surface tabular-nums">
              {stats.totalCatalog}
            </span>
            <span className="text-[10px] text-on-surface-variant">Item</span>
          </div>
        </Card>

        <Card className="flex flex-col justify-between rounded-xl border border-warm-border bg-surface-container-lowest p-2.5 sm:p-3 shadow-xs">
          <div className="flex items-center justify-between text-[11px] text-tertiary font-semibold">
            <span>Siap Jual</span>
            <Badge variant="herb" className="px-1 py-0 text-[9px] font-bold">
              {stats.readyPercent}%
            </Badge>
          </div>
          <div className="mt-1 flex items-baseline gap-1">
            <span className="text-xl font-black text-tertiary tabular-nums">
              {stats.readyCount}
            </span>
            <span className="text-[10px] text-on-surface-variant">Porsi Aman</span>
          </div>
        </Card>

        <Card className="flex flex-col justify-between rounded-xl border border-warm-border bg-surface-container-lowest p-2.5 sm:p-3 shadow-xs">
          <div className="flex items-center justify-between text-[11px] text-secondary font-semibold">
            <span>Menipis (&lt;5)</span>
            <Badge variant="amber" className="px-1 py-0 text-[9px] font-bold">
              Perlu Refill
            </Badge>
          </div>
          <div className="mt-1 flex items-baseline gap-1">
            <span className="text-xl font-black text-secondary tabular-nums">
              {stats.criticalCount}
            </span>
            <span className="text-[10px] text-on-surface-variant">Item Kritis</span>
          </div>
        </Card>

        <Card className="flex flex-col justify-between rounded-xl border border-warm-border bg-surface-container-lowest p-2.5 sm:p-3 shadow-xs">
          <div className="flex items-center justify-between text-[11px] text-primary font-semibold">
            <span>Habis (Sold Out)</span>
            <Badge variant="terracotta" className="px-1 py-0 text-[9px] font-bold">
              Nonaktif
            </Badge>
          </div>
          <div className="mt-1 flex items-baseline gap-1">
            <span className="text-xl font-black text-primary tabular-nums">
              {stats.emptyCount}
            </span>
            <span className="text-[10px] text-on-surface-variant">Menu Nonaktif</span>
          </div>
        </Card>
      </div>

      {/* Filter Bar & Search Layer */}
      <Card className="flex flex-col items-stretch justify-between gap-2 rounded-xl border border-warm-border bg-surface-container-lowest p-2.5 sm:p-3 shadow-xs lg:flex-row lg:items-center">
        <search className="relative min-w-[200px] flex-1">
          <label htmlFor="admin-menu-search" className="sr-only">
            Cari nama menu, SKU
          </label>
          <MaterialIcon
            name="search"
            className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-sm text-outline"
          />
          <Input
            id="admin-menu-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari menu, SKU, bahan..."
            className="h-8 rounded-lg border border-warm-border bg-cream-sand pr-3 pl-8 text-xs text-on-surface placeholder:text-outline"
          />
        </search>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="no-scrollbar flex items-center gap-1 overflow-x-auto rounded-lg bg-cream-sand p-0.5">
            {ADMIN_MENU_CATEGORIES.map((cat) => {
              const active = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCategory(cat.id)}
                  className={cn(
                    "h-7 cursor-pointer rounded px-2 text-[11px] font-semibold whitespace-nowrap transition-all",
                    active
                      ? "bg-primary text-on-primary shadow-xs font-bold"
                      : "text-on-surface-variant hover:text-on-surface"
                  )}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          <Select
            value={statusFilter}
            onValueChange={(v) => setStatusFilter(v as "all" | AdminStockStatus)}
          >
            <SelectTrigger className="h-7 cursor-pointer rounded border border-warm-border bg-cream-sand px-2 text-xs text-on-surface">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Status: Semua</SelectItem>
              <SelectItem value="ready">Tersedia</SelectItem>
              <SelectItem value="critical">Stok Menipis (&lt;5)</SelectItem>
              <SelectItem value="empty">Habis (Sold Out)</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={stationFilter}
            onValueChange={(v) =>
              setStationFilter(v as "all" | AdminKitchenStation)
            }
          >
            <SelectTrigger className="h-7 cursor-pointer rounded border border-warm-border bg-cream-sand px-2 text-xs text-on-surface">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Stasiun: Semua</SelectItem>
              <SelectItem value="wok">Lauk &amp; Gulai</SelectItem>
              <SelectItem value="dimsum">Nasi &amp; Prasmanan</SelectItem>
              <SelectItem value="minuman">Minuman</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </Card>

      {/* Main Workspace: Data Table & Live Kitchen Sync Status */}
      <div className="grid grid-cols-1 items-start gap-3 xl:grid-cols-12">
        {/* Interactive Data Table (9 cols desktop) */}
        <Card className="flex flex-col gap-0 overflow-hidden rounded-xl border border-warm-border bg-surface-container-lowest p-0 shadow-xs xl:col-span-9">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-warm-border bg-cream-sand px-3 py-2">
            <div className="flex items-center gap-1.5">
              <h2 className="text-xs sm:text-sm font-bold text-on-surface">
                Katalog Menu Qiu-Qiu
              </h2>
              <Badge className="bg-surface-container px-2 py-0 text-[10px] font-semibold text-on-surface-variant tabular-nums">
                {filteredItems.length} Menu
              </Badge>
            </div>
            <div className="flex items-center gap-1 text-[11px] text-outline">
              <MaterialIcon name="bolt" className="text-xs text-tertiary" />
              Perubahan stok tersinkron ke POS &amp; Meja Pelanggan
            </div>
          </div>

          <div className="w-full overflow-x-auto">
            <Table className="w-full text-left text-xs">
              <TableHeader>
                <TableRow className="border-b border-warm-border bg-surface-container-low text-[11px] uppercase tracking-wider text-on-surface-variant hover:bg-surface-container-low">
                  <TableHead className="py-2 pr-2 pl-3 font-bold">
                    Menu &amp; SKU
                  </TableHead>
                  <TableHead className="px-2 py-2 font-bold">Kategori</TableHead>
                  <TableHead className="px-2 py-2 font-bold">Harga</TableHead>
                  <TableHead className="px-2 py-2 text-center font-bold">
                    Stok Sisa
                  </TableHead>
                  <TableHead className="px-2 py-2 font-bold">Status</TableHead>
                  <TableHead className="px-2 py-2 font-bold">Stasiun</TableHead>
                  <TableHead className="py-2 pr-3 pl-2 text-right font-bold">
                    Aksi
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y divide-warm-border/50 text-on-surface">
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={7} className="py-10 text-center">
                      <div className="flex items-center justify-center gap-2 text-on-surface-variant">
                        <MaterialIcon name="sync" className="animate-spin text-lg" />
                        <span className="text-xs font-semibold">
                          Memuat menu dari database...
                        </span>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : filteredItems.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="py-10 text-center">
                      <div className="flex flex-col items-center justify-center gap-1.5 text-on-surface-variant">
                        <MaterialIcon name="restaurant_menu" className="text-2xl text-on-surface-variant/40" />
                        <span className="text-xs font-semibold">
                          {items.length === 0
                            ? "Belum ada menu yang ditambahkan"
                            : "Tidak ada menu yang cocok dengan filter"}
                        </span>
                        <span className="text-[11px] text-on-surface-variant/70">
                          {items.length === 0
                            ? "Klik tombol \"+ Tambah Menu\" di atas untuk mendaftarkan menu pertama."
                            : "Ubah kata kunci atau filter kategori/stasiun."}
                        </span>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredItems.map((item) => {
                  const status = getStockStatus(item.stock);
                  const isEmpty = status === "empty";
                  const isCritical = status === "critical";

                  return (
                    <TableRow
                      key={item.id}
                      className={cn(
                        "transition-colors hover:bg-cream-sand/40",
                        isEmpty && "bg-error-container/10"
                      )}
                    >
                      {/* Menu & SKU */}
                      <TableCell className="py-2 pr-2 pl-3">
                        <div className="flex items-center gap-2">
                          <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded bg-surface-container flex items-center justify-center">
                            {item.image ? (
                              <Image
                                src={item.image}
                                alt={item.imageAlt || item.name}
                                fill
                                unoptimized
                                sizes="40px"
                                className="object-cover"
                              />
                            ) : (
                              <MaterialIcon name="restaurant" className="text-sm text-on-surface-variant/50" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1">
                              <span className="truncate font-bold text-on-surface">
                                {item.name}
                              </span>
                            </div>
                            <span className="font-mono text-[10px] text-on-surface-variant/70">
                              {item.sku}
                            </span>
                          </div>
                        </div>
                      </TableCell>

                      {/* Kategori */}
                      <TableCell className="px-2 py-2 text-on-surface-variant">
                        {item.categoryLabel}
                      </TableCell>

                      {/* Harga Jual */}
                      <TableCell className="px-2 py-2 font-bold text-primary tabular-nums">
                        {formatRupiah(item.price)}
                      </TableCell>

                      {/* Stok Sisa Counter */}
                      <TableCell className="px-2 py-2 text-center">
                        <div className="inline-flex items-center gap-1 rounded bg-cream-sand p-0.5 border border-warm-border/60">
                          <button
                            type="button"
                            onClick={() => updateStock(item.id, item.stock - 1)}
                            className="h-5 w-5 rounded text-xs text-on-surface hover:bg-surface-container-lowest"
                          >
                            -
                          </button>
                          <span
                            className={cn(
                              "w-7 text-center font-bold tabular-nums",
                              isEmpty && "text-error",
                              isCritical && "text-secondary",
                              !isEmpty && !isCritical && "text-on-surface"
                            )}
                          >
                            {item.stock}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateStock(item.id, item.stock + 1)}
                            className="h-5 w-5 rounded text-xs text-on-surface hover:bg-surface-container-lowest"
                          >
                            +
                          </button>
                        </div>
                      </TableCell>

                      {/* Status Ketersediaan */}
                      <TableCell className="px-2 py-2">
                        <Badge
                          variant={
                            isEmpty
                              ? "terracotta"
                              : isCritical
                              ? "amber"
                              : "herb"
                          }
                          className="px-1.5 py-0 text-[10px] font-bold"
                        >
                          {isEmpty
                            ? "Habis"
                            : isCritical
                            ? "Kritis"
                            : "Tersedia"}
                        </Badge>
                      </TableCell>

                      {/* Stasiun Dapur */}
                      <TableCell className="px-2 py-2 text-on-surface-variant">
                        <div className="flex items-center gap-1">
                          <MaterialIcon
                            name={item.stationIcon}
                            className="text-xs text-primary"
                          />
                          <span className="text-[11px]">{item.stationLabel}</span>
                        </div>
                      </TableCell>

                      {/* Aksi Cepat */}
                      <TableCell className="py-2 pr-3 pl-2 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => toggleSoldOut(item)}
                            className={cn(
                              "h-6 px-1.5 text-[10px] font-bold",
                              isEmpty
                                ? "text-tertiary hover:bg-tertiary/10"
                                : "text-error hover:bg-error-container/20"
                            )}
                          >
                            {isEmpty ? "Set Ready" : "Set Habis"}
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => openEditModal(item)}
                            className="h-6 w-6 p-0 text-on-surface-variant hover:text-primary"
                            title="Edit Menu"
                          >
                            <MaterialIcon name="edit" className="text-xs" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                }))}
              </TableBody>
            </Table>
          </div>
        </Card>

        {/* Panel Kanan (3 cols desktop): Log Perubahan Stok */}
        <div className="flex flex-col gap-3 xl:col-span-3">
          <Card className="flex flex-col gap-2 rounded-xl border border-warm-border bg-surface-container-lowest p-3 shadow-xs">
            <div className="flex items-center justify-between border-b border-warm-border pb-2">
              <span className="text-xs font-bold text-on-surface">
                Aktivitas Stok Terkini
              </span>
              <MaterialIcon name="history" className="text-sm text-on-surface-variant" />
            </div>

            <div className="flex flex-col gap-1.5">
              {logs.map((log) => (
                <div
                  key={log.id}
                  className="flex items-start gap-2 rounded-lg border border-warm-border/50 bg-cream-sand/50 p-2 text-xs"
                >
                  <span
                    className={cn(
                      "mt-1 h-2 w-2 shrink-0 rounded-full",
                      log.dotTone === "primary" && "bg-primary",
                      log.dotTone === "amber" && "bg-secondary",
                      log.dotTone === "tertiary" && "bg-tertiary"
                    )}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-on-surface text-[11px]">
                      {log.title}
                    </p>
                    <span className="text-[10px] text-on-surface-variant">
                      {log.subtitle}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleDownloadRecap}
              className="mt-1 h-7 w-full gap-1 text-[11px] font-semibold text-on-surface hover:bg-cream-sand"
            >
              <MaterialIcon name="download" className="text-xs" />
              <span>{recapDownloaded ? "Rekap Terunduh!" : "Unduh Rekap Harian"}</span>
            </Button>
          </Card>
        </div>
      </div>

      {/* Dialog Add / Edit Menu */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-md p-0">
          <DialogHeader className="border-b border-warm-border bg-cream-sand px-4 py-3">
            <DialogTitle className="text-sm font-bold text-on-surface">
              {editingItem ? "Edit Data Menu" : "Tambah Menu Baru"}
            </DialogTitle>
            <DialogDescription className="text-xs text-on-surface-variant">
              Perubahan langsung tersimpan ke sistem operasional Qiu-Qiu.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveMenu} className="flex flex-col gap-3 p-4 text-xs">
            <div>
              <Label htmlFor="form-name" className="text-xs font-semibold">
                Nama Menu
              </Label>
              <Input
                id="form-name"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="Mis. Rendang Daging Sapi"
                className="mt-1 h-8 text-xs bg-surface-container-lowest"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label htmlFor="form-sku" className="text-xs font-semibold">
                  SKU / Kode (otomatis)
                </Label>
                <Input
                  id="form-sku"
                  value={formSku}
                  readOnly
                  className="mt-1 h-8 cursor-not-allowed bg-cream-sand text-xs font-mono text-on-surface-variant"
                />
              </div>

              <div>
                <Label htmlFor="form-category" className="text-xs font-semibold">
                  Kategori
                </Label>
                <Select
                  value={formCategory}
                  onValueChange={(v) =>
                    setFormCategory(v as Exclude<AdminMenuCategory, "all">)
                  }
                >
                  <SelectTrigger
                    id="form-category"
                    className="mt-1 h-8 text-xs bg-surface-container-lowest"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="nasi">Nasi</SelectItem>
                    <SelectItem value="lauk">Lauk Utama</SelectItem>
                    <SelectItem value="sayur">Sayur &amp; Pelengkap</SelectItem>
                    <SelectItem value="minuman">Minuman</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label htmlFor="form-price" className="text-xs font-semibold">
                  Harga Jual (Rp)
                </Label>
                <Input
                  id="form-price"
                  type="number"
                  value={formPrice}
                  onChange={(e) => setFormPrice(e.target.value)}
                  className="mt-1 h-8 text-xs bg-surface-container-lowest"
                />
              </div>

              <div>
                <Label htmlFor="form-stock" className="text-xs font-semibold">
                  Stok Awal
                </Label>
                <Input
                  id="form-stock"
                  type="number"
                  value={formStock}
                  onChange={(e) => setFormStock(e.target.value)}
                  className="mt-1 h-8 text-xs bg-surface-container-lowest"
                />
              </div>
            </div>

            <div>
              <Label htmlFor="form-station" className="text-xs font-semibold">
                Stasiun Dapur (KDS)
              </Label>
              <Select
                value={formStation}
                onValueChange={(v) => setFormStation(v as AdminKitchenStation)}
              >
                <SelectTrigger
                  id="form-station"
                  className="mt-1 h-8 text-xs bg-surface-container-lowest"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="wok">Lauk &amp; Gulai</SelectItem>
                  <SelectItem value="dimsum">Nasi &amp; Prasmanan</SelectItem>
                  <SelectItem value="minuman">Minuman</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {formError && (
              <div
                role="alert"
                className="flex items-start gap-1.5 rounded-lg border border-error/20 bg-error-container/25 p-2 text-[11px] font-semibold text-error"
              >
                <MaterialIcon name="error" className="mt-0.5 shrink-0 text-sm" />
                <span>{formError}</span>
              </div>
            )}

            <DialogFooter className="mt-2 border-t border-warm-border pt-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setFormOpen(false)}
                className="h-8 text-xs"
              >
                Batal
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={saving}
                className="h-8 bg-primary text-xs font-bold text-on-primary hover:bg-primary-container disabled:cursor-not-allowed disabled:opacity-60"
              >
                {saving ? "Menyimpan..." : "Simpan Menu"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Kelola Meja & QR */}
      <TableQrManagerDialog
        open={tableQrDialogOpen}
        onOpenChange={setTableQrDialogOpen}
      />
    </div>
  );
}
