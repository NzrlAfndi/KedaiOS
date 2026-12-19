"use client";

import { useEffect, useMemo, useState } from "react";
import { cn } from "cn";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { MaterialIcon } from "@/components/material-icon";
import { TableQrManagerDialog } from "@/components/table-qr-manager-dialog";
import { formatRupiah } from "@/data/kedaios-data";
import { getStoredAuthUser } from "@/data/auth-store";
import { fetchTables, type RestaurantTable } from "@/data/table-store";
import {
  fetchOrders,
  payOrder,
  type RestaurantOrder,
} from "@/data/order-store";

type PaymentMethod = "Tunai" | "QRIS" | "Kartu";

const STATUS_META: Record<
  RestaurantOrder["status"],
  { label: string; icon: string; className: string }
> = {
  pending: {
    label: "Menunggu Dapur",
    icon: "hourglass_top",
    className: "bg-surface-container text-on-surface-variant",
  },
  cooking: {
    label: "Sedang Dimasak",
    icon: "soup_kitchen",
    className: "bg-primary/15 text-primary",
  },
  ready: {
    label: "Siap Saji",
    icon: "room_service",
    className: "bg-tertiary/15 text-tertiary",
  },
};

export function CashierPosView() {
  const [tables, setTables] = useState<RestaurantTable[]>([]);
  const [orders, setOrders] = useState<RestaurantOrder[]>([]);
  const [selectedTableCode, setSelectedTableCode] = useState<string | null>(null);
  const [tableQrDialogOpen, setTableQrDialogOpen] = useState(false);

  const [promoRate, setPromoRate] = useState("0");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("Tunai");
  const [cashInput, setCashInput] = useState("");
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [paying, setPaying] = useState(false);

  // Sync tables & orders in real-time via local events and 5-second polling
  useEffect(() => {
    let cancelled = false;

    async function syncPosData() {
      const [tableData, orderData] = await Promise.all([
        fetchTables(),
        fetchOrders(),
      ]);
      if (cancelled) return;
      setTables(tableData);
      setOrders(orderData);
    }

    syncPosData();
    const poll = setInterval(syncPosData, 5000);
    window.addEventListener("kedaios_tables_changed", syncPosData);
    window.addEventListener("kedaios_orders_changed", syncPosData);

    return () => {
      cancelled = true;
      clearInterval(poll);
      window.removeEventListener("kedaios_tables_changed", syncPosData);
      window.removeEventListener("kedaios_orders_changed", syncPosData);
    };
  }, []);

  const selectedTable = useMemo(
    () => tables.find((t) => t.code === selectedTableCode) || null,
    [tables, selectedTableCode]
  );

  const activeOrder = useMemo(() => {
    if (!selectedTableCode) return null;
    const clean = selectedTableCode.replace(/[^\d]/g, "") || selectedTableCode;
    const padded = clean.padStart(2, "0");
    return (
      orders.find(
        (o) =>
          (o.tableNum === clean || o.tableNum === padded) &&
          o.paymentStatus === "unpaid"
      ) || null
    );
  }, [orders, selectedTableCode]);

  const calculations = useMemo(() => {
    const subtotal = activeOrder
      ? activeOrder.items.reduce((sum, item) => sum + item.price * item.qty, 0)
      : 0;
    const rate = parseFloat(promoRate) || 0;
    const discount = subtotal * rate;
    const afterDiscount = subtotal - discount;
    const tax = Math.round(afterDiscount * 0.1);
    const total = Math.round(afterDiscount + tax);
    const paid = parseFloat(cashInput) || 0;
    const change = paid - total;
    return { subtotal, discount, afterDiscount, tax, total, change };
  }, [activeOrder, promoRate, cashInput]);

  function showToast(message: string) {
    setToastMessage(message);
    setTimeout(() => {
      setToastMessage((prev) => (prev === message ? null : prev));
    }, 3500);
  }

  function handleSelectTable(code: string) {
    setSelectedTableCode(code);
    setPromoRate("0");
    setCashInput("");
    setPaymentMethod("Tunai");
  }

  async function handlePay() {
    if (!activeOrder || paying) return;
    setPaying(true);
    const ledgerMethod: "Tunai" | "QRIS" | "Debit / Kartu" =
      paymentMethod === "Kartu" ? "Debit / Kartu" : paymentMethod;

    const activeStaff = getStoredAuthUser();
    const shiftLabel = activeStaff?.badge?.split("•").pop()?.trim();
    const cashierGroup = activeStaff?.name
      ? shiftLabel
        ? `${activeStaff.name} (${shiftLabel})`
        : activeStaff.name
      : undefined;

    const success = await payOrder(
      activeOrder.id,
      ledgerMethod,
      {
        subtotal: Math.round(calculations.afterDiscount),
        tax: calculations.tax,
        total: calculations.total,
      },
      {
        name: activeStaff?.name,
        group: cashierGroup,
      }
    );

    setPaying(false);

    if (!success) {
      showToast("Gagal memproses pembayaran. Pastikan database aktif.");
      return;
    }

    showToast(
      `Pembayaran Meja ${activeOrder.tableNum} berhasil (${paymentMethod}).`
    );
    setSelectedTableCode(null);
    setCashInput("");
    setPromoRate("0");

    // Refresh table and order statuses from the database
    const [refreshedTables, refreshedOrders] = await Promise.all([
      fetchTables(),
      fetchOrders(),
    ]);
    setTables(refreshedTables);
    setOrders(refreshedOrders);
  }

  const availableCount = tables.filter((t) => t.status === "available").length;
  const occupiedCount = tables.filter(
    (t) => t.status === "occupied" || t.status === "active"
  ).length;
  const readyCount = tables.filter((t) => t.status === "ready").length;

  const statusMeta = activeOrder ? STATUS_META[activeOrder.status] : null;

  return (
    <div className="w-full px-3 py-3 sm:px-5 sm:py-4 xl:px-margin-lg">
      <h1 className="sr-only">Kasir — Layanan Meja &amp; Pembayaran</h1>

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="mb-3 flex items-center gap-1.5 rounded-lg bg-tertiary-fixed px-3 py-2 text-xs font-semibold text-on-tertiary-fixed shadow-xs"
        >
          <MaterialIcon name="check_circle" className="text-sm" />
          <span>{toastMessage}</span>
        </div>
      )}

      <div className="grid grid-cols-12 items-start gap-3.5">
        {/* PANEL KIRI (5 KOLOM): Daftar Meja */}
        <div className="col-span-12 flex min-w-0 flex-col gap-3 lg:col-span-5">
          <Card className="rounded-xl border border-warm-border bg-cream-sand p-3 sm:p-4 shadow-xs">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MaterialIcon
                  name="table_restaurant"
                  className="text-base text-primary"
                />
                <h2 className="text-xs sm:text-sm font-bold text-on-surface">
                  Daftar Meja ({tables.length})
                </h2>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setTableQrDialogOpen(true)}
                className="h-6 gap-1 border-warm-border bg-surface-container-lowest px-2 text-[11px] font-bold text-primary hover:bg-cream-sand"
              >
                <MaterialIcon name="qr_code_2" className="text-xs text-primary" />
                <span>Kelola Meja &amp; QR</span>
              </Button>
            </div>

            <div className="mb-2.5 flex flex-wrap items-center gap-2 text-[11px] text-on-surface-variant">
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full border border-warm-border bg-surface-container-lowest" />
                Tersedia ({availableCount})
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-primary" />
                Terisi ({occupiedCount})
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-tertiary" />
                Siap Saji ({readyCount})
              </span>
            </div>

            <p className="mb-2 text-[11px] text-on-surface-variant">
              Pilih meja terlebih dahulu untuk melihat detail antrean &amp;
              menagih pembayaran.
            </p>

            <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4 md:grid-cols-5">
              {tables.length === 0 ? (
                <div className="col-span-full py-4 text-center text-xs text-on-surface-variant">
                  Belum ada meja terdaftar. Klik &quot;Kelola Meja &amp; QR&quot;
                  untuk menambahkan meja baru.
                </div>
              ) : (
                tables.map((table) => {
                  const isSelected = table.code === selectedTableCode;
                  return (
                    <button
                      key={table.code}
                      type="button"
                      onClick={() => handleSelectTable(table.code)}
                      className={cn(
                        "flex min-h-[54px] cursor-pointer flex-col justify-between rounded-lg border p-2 text-left transition-all",
                        isSelected
                          ? "border-primary bg-primary-container text-on-primary-container shadow-xs"
                          : "border-warm-border/80 hover:border-primary/50 hover:shadow-xs",
                        !isSelected &&
                          table.status === "available" &&
                          "bg-surface-container-lowest text-on-surface",
                        !isSelected &&
                          (table.status === "occupied" ||
                            table.status === "active") &&
                          "bg-primary-fixed/60 text-on-primary-fixed",
                        !isSelected &&
                          table.status === "ready" &&
                          "bg-tertiary-fixed/60 text-on-tertiary-fixed"
                      )}
                    >
                      <div className="flex w-full items-center justify-between">
                        <span className="text-xs font-bold tabular-nums">
                          {table.code}
                        </span>
                        {isSelected ? (
                          <MaterialIcon
                            name="check_circle"
                            filled
                            className="text-[13px]"
                          />
                        ) : (
                          <span className="text-[10px] font-medium opacity-75">
                            {table.capacityLabel || `${table.capacity}K`}
                          </span>
                        )}
                      </div>
                      <span className="truncate text-[10px] font-semibold">
                        {isSelected ? "Dipilih" : table.subLabel}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </Card>
        </div>

        {/* PANEL KANAN (7 KOLOM): Detail Meja, Antrean & Pembayaran */}
        <aside className="col-span-12 lg:sticky lg:top-16 lg:col-span-7">
          {!selectedTable ? (
            <Card className="flex flex-col items-center justify-center gap-2 rounded-xl border border-warm-border bg-surface-container-lowest p-10 text-center shadow-xs">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-warm-border bg-cream-sand text-primary">
                <MaterialIcon name="touch_app" className="text-2xl" />
              </div>
              <h2 className="text-sm font-extrabold text-on-surface">
                Pilih Meja untuk Melayani
              </h2>
              <p className="max-w-sm text-xs text-on-surface-variant">
                Kasir hanya melayani pembayaran dan pemantauan antrean. Klik
                salah satu meja di panel kiri untuk melihat detail pesanan dan
                antrean dapur.
              </p>
            </Card>
          ) : !activeOrder ? (
            <Card className="flex flex-col items-center justify-center gap-2 rounded-xl border border-warm-border bg-surface-container-lowest p-10 text-center shadow-xs">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-warm-border bg-cream-sand text-tertiary">
                <MaterialIcon name="check_circle" className="text-2xl" />
              </div>
              <Badge
                variant="herb"
                className="rounded px-1.5 py-0 text-[10px] font-bold"
              >
                Meja {selectedTable.tableNum}
              </Badge>
              <h2 className="text-sm font-extrabold text-on-surface">
                Tidak Ada Pesanan Aktif
              </h2>
              <p className="max-w-sm text-xs text-on-surface-variant">
                Meja {selectedTable.tableNum} belum memiliki pesanan yang masuk
                ke dapur. Pelanggan dapat memesan sendiri melalui QR meja.
              </p>
            </Card>
          ) : (
            <Card className="flex flex-col gap-2.5 rounded-xl border border-warm-border bg-surface-container-lowest p-3 sm:p-4 shadow-warm-sm">
              <div className="flex items-start justify-between border-b border-warm-border/80 pb-2">
                <div>
                  <div className="flex items-center gap-1.5">
                    <Badge
                      variant="terracottaFixed"
                      className="rounded px-1.5 py-0 text-[10px] font-bold"
                    >
                      Dine-In
                    </Badge>
                    <span className="font-mono text-[10px] text-on-surface-variant">
                      #{activeOrder.id}
                    </span>
                  </div>
                  <h2 className="mt-0.5 text-xs sm:text-sm font-bold text-on-surface">
                    Meja {activeOrder.tableNum} • Antrean #
                    {activeOrder.queueIndex}
                  </h2>
                </div>
                {statusMeta && (
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold",
                      statusMeta.className
                    )}
                  >
                    <MaterialIcon
                      name={statusMeta.icon}
                      className="text-xs"
                    />
                    {statusMeta.label}
                  </span>
                )}
              </div>

              {/* Daftar Item Pesanan */}
              <div className="flex max-h-[240px] flex-col gap-1.5 overflow-y-auto pr-0.5">
                {activeOrder.items.map((item, idx) => (
                  <div
                    key={`${item.id}-${idx}`}
                    className="flex items-start justify-between gap-1.5 rounded-lg border border-warm-border/60 bg-cream-sand/60 px-2 py-1.5 text-xs"
                  >
                    <div className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate font-semibold text-on-surface">
                        {item.qty}x {item.name}
                      </span>
                      <span className="text-[11px] text-on-surface-variant tabular-nums">
                        {formatRupiah(item.price)}
                      </span>
                      {item.note && (
                        <span className="mt-0.5 text-[10px] italic text-on-surface-variant">
                          Catatan: {item.note}
                        </span>
                      )}
                    </div>
                    <span className="shrink-0 text-xs font-bold text-on-surface tabular-nums">
                      {formatRupiah(item.price * item.qty)}
                    </span>
                  </div>
                ))}
              </div>

              {/* Opsi Diskon / Promo */}
              <div className="flex items-center justify-between gap-2 rounded-lg border border-warm-border/60 bg-cream-sand/50 p-2 text-xs">
                <div className="flex items-center gap-1 text-on-surface">
                  <MaterialIcon
                    name="local_offer"
                    className="text-sm text-secondary"
                  />
                  <Label htmlFor="promo-select" className="text-xs font-medium">
                    Promo / Diskon
                  </Label>
                </div>
                <Select value={promoRate} onValueChange={setPromoRate}>
                  <SelectTrigger
                    id="promo-select"
                    className="h-7 w-auto min-w-[150px] rounded border border-warm-border bg-surface-container-lowest px-2 text-[11px] text-on-surface"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0">Tanpa Promo (0%)</SelectItem>
                    <SelectItem value="0.10">Member Qiu-Qiu (10%)</SelectItem>
                    <SelectItem value="0.15">Promo Lunch (15%)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Ringkasan Kalkulasi */}
              <div className="flex flex-col gap-1 rounded-lg border border-warm-border/60 bg-cream-sand/50 p-2 text-xs">
                <div className="flex items-center justify-between text-on-surface-variant">
                  <span>Subtotal</span>
                  <span className="font-semibold text-on-surface tabular-nums">
                    {formatRupiah(calculations.subtotal)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-on-surface-variant">
                  <span>Diskon</span>
                  <span className="font-semibold text-tertiary tabular-nums">
                    - {formatRupiah(calculations.discount)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-on-surface-variant">
                  <span>PB1 (10%)</span>
                  <span className="text-on-surface tabular-nums">
                    {formatRupiah(calculations.tax)}
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between border-t border-warm-border/80 pt-1">
                  <span className="font-bold text-on-surface">Total Tagihan</span>
                  <span className="text-sm font-extrabold text-primary tabular-nums">
                    {formatRupiah(calculations.total)}
                  </span>
                </div>
              </div>

              {/* Pilihan Metode Pembayaran */}
              <div className="flex flex-col gap-1">
                <span className="text-[10px] font-bold tracking-wider text-on-surface-variant uppercase">
                  Metode Pembayaran
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: "Tunai", icon: "payments" },
                      { id: "QRIS", icon: "qr_code_2" },
                      { id: "Kartu", icon: "credit_card" },
                    ] as const
                  ).map((method) => {
                    const active = paymentMethod === method.id;
                    return (
                      <Button
                        key={method.id}
                        type="button"
                        size="sm"
                        onClick={() => setPaymentMethod(method.id)}
                        className={cn(
                          "h-8 cursor-pointer gap-1 rounded-lg border text-xs font-semibold transition-all",
                          active
                            ? "border-primary bg-primary text-on-primary shadow-xs"
                            : "border-warm-border bg-cream-sand text-on-surface-variant hover:bg-cream-sand hover:text-on-surface"
                        )}
                      >
                        <MaterialIcon name={method.icon} className="text-sm" />
                        <span>{method.id}</span>
                      </Button>
                    );
                  })}
                </div>
              </div>

              {/* Input Nominal Bayar & Kembalian */}
              {paymentMethod === "Tunai" && (
                <div className="flex flex-col gap-1.5 rounded-lg border border-warm-border/60 bg-cream-sand/50 p-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <Label htmlFor="cash-input" className="text-xs font-semibold">
                      Nominal Bayar
                    </Label>
                    <div className="relative w-36">
                      <span className="pointer-events-none absolute top-1/2 left-2 -translate-y-1/2 text-xs text-on-surface-variant">
                        Rp
                      </span>
                      <Input
                        id="cash-input"
                        type="text"
                        inputMode="numeric"
                        value={cashInput}
                        onChange={(e) =>
                          setCashInput(e.target.value.replace(/[^\d]/g, ""))
                        }
                        className="h-7 rounded border border-warm-border bg-surface-container-lowest pr-2 pl-7 text-right text-xs font-bold text-on-surface tabular-nums"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setCashInput(String(calculations.total))}
                      className="h-6 rounded border-warm-border bg-surface-container-lowest text-[10px]"
                    >
                      Uang Pas
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setCashInput(
                          String(Math.ceil(calculations.total / 50000) * 50000)
                        )
                      }
                      className="h-6 rounded border-warm-border bg-surface-container-lowest text-[10px]"
                    >
                      50rb
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setCashInput(
                          String(Math.ceil(calculations.total / 100000) * 100000)
                        )
                      }
                      className="h-6 rounded border-warm-border bg-surface-container-lowest text-[10px]"
                    >
                      100rb
                    </Button>
                  </div>

                  <div className="flex items-center justify-between border-t border-warm-border/80 pt-1.5">
                    <span className="text-xs font-semibold text-on-surface">
                      Kembalian
                    </span>
                    <span
                      className={cn(
                        "text-xs font-extrabold tabular-nums",
                        calculations.change < 0
                          ? "text-error"
                          : "text-tertiary"
                      )}
                    >
                      {calculations.change < 0
                        ? `Kurang ${formatRupiah(Math.abs(calculations.change))}`
                        : formatRupiah(calculations.change)}
                    </span>
                  </div>
                </div>
              )}

              <Button
                type="button"
                onClick={handlePay}
                disabled={
                  paying ||
                  (paymentMethod === "Tunai" &&
                    (parseFloat(cashInput) || 0) < calculations.total)
                }
                className="h-9 w-full cursor-pointer gap-1.5 rounded-lg bg-primary text-xs font-bold text-on-primary shadow-xs hover:bg-primary-container disabled:cursor-not-allowed disabled:opacity-50"
              >
                <MaterialIcon
                  name={paying ? "sync" : "point_of_sale"}
                  className={`text-sm ${paying ? "animate-spin" : ""}`}
                />
                <span>
                  {paying
                    ? "Memproses Pembayaran..."
                    : `Verifikasi & Bayar — ${formatRupiah(calculations.total)}`}
                </span>
              </Button>
            </Card>
          )}
        </aside>
      </div>

      <TableQrManagerDialog
        open={tableQrDialogOpen}
        onOpenChange={setTableQrDialogOpen}
      />
    </div>
  );
}
