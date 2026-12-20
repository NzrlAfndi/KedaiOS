"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { cn } from "cn";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { MaterialIcon } from "@/components/material-icon";
import {
  TRACKING_LOGS,
  formatRupiah,
} from "@/data/kedaios-data";
import { getActiveCustomerTable } from "@/data/table-store";
import {
  fetchActiveOrderByTable,
  type RestaurantOrder,
} from "@/data/order-store";

const ESTIMATED_COOK_SECONDS = 15 * 60;

export function OrderTrackingView() {
  const router = useRouter();
  const [hydrated, setHydrated] = useState(false);
  const [activeTable, setActiveTable] = useState("");
  const [activeOrder, setActiveOrder] = useState<RestaurantOrder | null>(null);
  const [loadingOrder, setLoadingOrder] = useState(true);
  const [remainingSeconds, setRemainingSeconds] = useState(ESTIMATED_COOK_SECONDS);
  const [waiterStatus, setWaiterStatus] = useState<
    "idle" | "sending" | "notified"
  >("idle");

  useEffect(() => {
    const frameId = requestAnimationFrame(() => {
      setActiveTable(getActiveCustomerTable() || "");
      setHydrated(true);
    });
    return () => cancelAnimationFrame(frameId);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    let cancelled = false;

    async function refreshOrder(table: string) {
      const ord = table ? await fetchActiveOrderByTable(table) : null;
      if (cancelled) return;
      setActiveOrder(ord);
      setLoadingOrder(false);
      if (ord) {
        const elapsed = Math.floor((Date.now() - ord.createdAt) / 1000);
        setRemainingSeconds(Math.max(0, ESTIMATED_COOK_SECONDS - elapsed));
      }
    }

    refreshOrder(activeTable);

    const onTableChange = (e: Event) => {
      const customEvent = e as CustomEvent<string | null>;
      if (customEvent.detail) {
        setLoadingOrder(true);
        setActiveTable(customEvent.detail);
        refreshOrder(customEvent.detail);
      }
    };

    const onOrdersChange = () => {
      refreshOrder(activeTable);
    };

    // Poll so kitchen status changes appear without a manual refresh.
    const poll = setInterval(() => refreshOrder(activeTable), 5000);

    window.addEventListener("kedaios_active_table_changed", onTableChange);
    window.addEventListener("kedaios_orders_changed", onOrdersChange);
    return () => {
      cancelled = true;
      clearInterval(poll);
      window.removeEventListener("kedaios_active_table_changed", onTableChange);
      window.removeEventListener("kedaios_orders_changed", onOrdersChange);
    };
  }, [hydrated, activeTable]);

  const hasRemainingTime = remainingSeconds > 0;

  useEffect(() => {
    if (!hasRemainingTime) return;
    const interval = setInterval(() => {
      setRemainingSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [hasRemainingTime]);

  // Status antrean hanya tersedia setelah pelanggan memesan & pesanan masuk dapur
  useEffect(() => {
    if (!hydrated || loadingOrder || activeOrder) return;
    const timeout = setTimeout(() => {
      router.replace(
        activeTable ? `/pelanggan/menu?meja=${activeTable}` : "/pelanggan/menu"
      );
    }, 1500);
    return () => clearTimeout(timeout);
  }, [hydrated, loadingOrder, activeOrder, activeTable, router]);

  const mins = String(Math.floor(remainingSeconds / 60)).padStart(2, "0");
  const secs = String(remainingSeconds % 60).padStart(2, "0");

  function handleCallWaiter() {
    if (waiterStatus !== "idle") return;
    setWaiterStatus("sending");
    setTimeout(() => {
      setWaiterStatus("notified");
      setTimeout(() => {
        setWaiterStatus("idle");
      }, 3000);
    }, 1200);
  }

  const orderId = activeOrder ? `#${activeOrder.id}` : "";
  const queueBadge = activeOrder ? `Antrean #${activeOrder.queueIndex || 1}` : "";
  const orderStatus = activeOrder ? activeOrder.status : "pending";

  const isCooking = orderStatus === "cooking" || orderStatus === "ready";
  const isReady = orderStatus === "ready";

  const items = activeOrder ? activeOrder.items : [];
  const subtotal = activeOrder ? activeOrder.subtotal : 0;
  const tax = activeOrder ? activeOrder.tax : 0;
  const total = activeOrder ? activeOrder.total : 0;
  const isPaid = activeOrder ? activeOrder.paymentStatus === "paid" : false;

  if (loadingOrder) {
    return (
      <div className="flex w-full flex-col items-center justify-center gap-3 px-4 py-16 text-center">
        <MaterialIcon name="sync" className="animate-spin text-3xl text-primary" />
        <p className="text-xs text-on-surface-variant">
          Memeriksa status pesanan di database...
        </p>
      </div>
    );
  }

  if (!activeOrder) {
    return (
      <div className="flex w-full flex-col items-center justify-center gap-3 px-4 py-16 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-warm-border bg-cream-sand text-primary shadow-xs">
          <MaterialIcon name="table_restaurant" className="text-3xl" />
        </div>
        <div className="max-w-md">
          <h1 className="text-lg font-extrabold text-on-surface">
            Status Antrean Belum Tersedia
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-on-surface-variant">
            Status antrean hanya muncul setelah Anda mengirim pesanan ke dapur.
            Mengalihkan ke menu pemesanan...
          </p>
        </div>
        <Link
          href={
            activeTable ? `/pelanggan/menu?meja=${activeTable}` : "/pelanggan/menu"
          }
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-4 text-xs font-bold text-on-primary shadow-xs transition-all hover:bg-primary-container"
        >
          <MaterialIcon name="restaurant_menu" className="text-sm" />
          <span>Buka Menu &amp; Pesan Sekarang</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="flex w-full flex-col gap-3 px-3 py-3 sm:px-5 sm:py-4 xl:px-margin-lg">
      {/* Top Tracker Hero Bar */}
      <Card className="relative w-full overflow-hidden rounded-xl border border-warm-border bg-surface-container-lowest p-3.5 sm:p-4 shadow-warm-sm">
        <div className="relative z-10 flex flex-col items-start justify-between gap-3 lg:flex-row lg:items-center">
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge
                variant="terracottaFixed"
                className="gap-1 px-2 py-0 text-[10px] font-bold"
              >
                <MaterialIcon name="receipt_long" className="text-xs" />
                <span>{orderId}</span>
              </Badge>
              <Badge className="gap-1 bg-surface-container px-2 py-0 text-[10px] font-bold text-on-surface">
                <MaterialIcon name="table_restaurant" className="text-xs" />
                <span>Meja {activeTable} (Dine-In)</span>
              </Badge>
              <Badge
                variant="herbSolid"
                className="gap-1 px-2 py-0 text-[10px] font-extrabold uppercase"
              >
                <span>{queueBadge}</span>
              </Badge>
              <Badge
                variant="secondary"
                className="gap-1 bg-cream-sand px-2 py-0 text-[10px] text-secondary"
              >
                <span className="h-1.5 w-1.5 animate-ping rounded-full bg-secondary-container" />
                <span>UPDATE REAL-TIME</span>
              </Badge>
            </div>

            <h1 className="mt-0.5 text-base sm:text-lg font-extrabold text-on-surface tracking-tight">
              {isReady
                ? "Pesanan Siap Disajikan!"
                : isCooking
                ? "Sedang Dimasak oleh Dapur"
                : "Pesanan Diterima (Dalam Antrean)"}
            </h1>
            <p className="text-xs text-on-surface-variant">
              {isReady
                ? "Hidangan Anda telah selesai dimasak oleh chef dan sedang diantar ke meja."
                : isCooking
                ? "Chef sedang memasak hidangan meja Anda sesuai urutan antrean."
                : "Pesanan Anda telah diterima sistem dan segera dimasak oleh dapur sesuai giliran masuk."}
            </p>
          </div>

          {/* Visual ETA Badge */}
          <div className="flex shrink-0 items-center gap-2.5 rounded-lg border border-warm-border/60 bg-cream-sand px-3 py-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-secondary-container/20 text-secondary">
              <MaterialIcon name="timer" className="animate-pulse text-lg" />
            </div>
            <div className="flex flex-col">
              <span className="text-[10px] font-bold tracking-wider text-on-surface-variant uppercase">
                Perkiraan Siap
              </span>
              <div className="flex items-baseline gap-1">
                <span className="text-lg font-black tracking-tight text-primary tabular-nums">
                  {isReady ? "00:00" : `${mins}:${secs}`}
                </span>
                <span className="text-[10px] font-semibold text-on-surface-variant">
                  {isReady ? "SELESAI" : "MENIT"}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Step Progress Bar */}
        <div className="relative mt-3 border-t border-warm-border/60 pt-3">
          <div className="relative grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="pointer-events-none absolute top-3.5 left-0 hidden h-1 w-full rounded-full bg-surface-container sm:block">
              <div
                className="h-full rounded-full bg-primary transition-all duration-500"
                style={{ width: isReady ? "100%" : isCooking ? "60%" : "25%" }}
              />
            </div>

            {/* Step 1 */}
            <div className="relative z-10 flex flex-col items-center text-center">
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-tertiary text-on-tertiary shadow-xs">
                <MaterialIcon name="check" filled className="text-xs" />
              </div>
              <span className="mt-1 text-[11px] font-bold text-on-surface">
                1. Pesanan Diterima
              </span>
              <span className="text-[10px] text-tertiary font-medium">
                Diterima Sistem
              </span>
            </div>

            {/* Step 2 */}
            <div className="relative z-10 flex flex-col items-center text-center">
              <div
                className={cn(
                  "flex h-7 w-7 items-center justify-center rounded-full shadow-xs transition-all",
                  isCooking
                    ? "bg-primary text-on-primary ring-2 ring-primary/20"
                    : "bg-surface-container text-on-surface-variant"
                )}
              >
                <MaterialIcon name="skillet" className="text-xs" />
              </div>
              <span
                className={cn(
                  "mt-1 text-[11px] font-bold",
                  isCooking ? "text-primary" : "text-on-surface-variant"
                )}
              >
                2. Sedang Dimasak
              </span>
              <span className="text-[10px] text-on-surface-variant">
                Stasiun Dapur Qiu-Qiu
              </span>
            </div>

            {/* Step 3 */}
            <div className="relative z-10 flex flex-col items-center text-center">
              <div
                className={cn(
                  "flex h-7 w-7 items-center justify-center rounded-full shadow-xs transition-all",
                  isReady
                    ? "bg-tertiary text-on-tertiary ring-2 ring-tertiary/20"
                    : "bg-surface-container text-on-surface-variant opacity-60"
                )}
              >
                <MaterialIcon name="room_service" className="text-xs" />
              </div>
              <span
                className={cn(
                  "mt-1 text-[11px] font-bold",
                  isReady ? "text-tertiary" : "text-on-surface-variant"
                )}
              >
                3. Siap Diantar
              </span>
              <span className="text-[10px] text-on-surface-variant">
                Pramusaji Siaga
              </span>
            </div>

            {/* Step 4 */}
            <div className="relative z-10 flex flex-col items-center text-center opacity-70">
              <div
                className={cn(
                  "flex h-7 w-7 items-center justify-center rounded-full",
                  isPaid
                    ? "bg-tertiary text-on-tertiary"
                    : "bg-surface-container text-on-surface-variant"
                )}
              >
                <MaterialIcon name="sentiment_very_satisfied" className="text-xs" />
              </div>
              <span className="mt-1 text-[11px] font-medium text-on-surface">
                4. Dinikmati &amp; Bayar
              </span>
              <span className="text-[10px] text-on-surface-variant">
                {isPaid ? "Lunas" : "Kasir"}
              </span>
            </div>
          </div>
        </div>
      </Card>

      {/* Main Content Dual-Column Layout */}
      <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-12">
        {/* Left Column: Status Per Hidangan & Live Kitchen Log */}
        <div className="flex flex-col gap-3 lg:col-span-7">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <MaterialIcon
                name="restaurant_menu"
                className="text-base text-primary"
              />
              <h2 className="text-xs sm:text-sm font-bold text-on-surface">
                Daftar Hidangan Pesanan (Meja {activeTable})
              </h2>
            </div>
            <Badge
              variant="secondary"
              className="bg-cream-sand px-2 py-0 text-[10px] text-on-surface-variant font-bold"
            >
              {items.length} Menu Dipesan
            </Badge>
          </div>

          <div className="flex flex-col gap-2">
            {items.map((dish) => (
              <Card
                key={dish.id}
                className="flex w-full flex-col items-start justify-between gap-2.5 rounded-xl border border-warm-border bg-surface-container-lowest p-2.5 sm:flex-row sm:items-center shadow-xs"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-cream-sand border border-warm-border text-primary font-black">
                    {dish.qty}x
                  </div>
                  <div className="flex min-w-0 flex-col">
                    <h3 className="truncate text-xs font-bold text-on-surface">
                      {dish.name}
                    </h3>
                    {dish.note && (
                      <p className="mt-0.5 text-[11px] italic text-secondary font-medium">
                        Catatan: {dish.note}
                      </p>
                    )}
                    <span className="text-[11px] text-primary font-bold tabular-nums">
                      {formatRupiah(dish.price * dish.qty)}
                    </span>
                  </div>
                </div>

                <div className="shrink-0 sm:self-center">
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold whitespace-nowrap",
                      isReady
                        ? "bg-tertiary/15 text-tertiary font-bold"
                        : isCooking
                        ? "bg-secondary-container/15 text-secondary"
                        : "bg-cream-sand text-on-surface"
                    )}
                  >
                    {isReady ? (
                      <>
                        <MaterialIcon name="check_circle" className="text-xs" />
                        <span>Siap Disajikan</span>
                      </>
                    ) : isCooking ? (
                      <>
                        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-secondary-container" />
                        <span>Sedang Dimasak</span>
                      </>
                    ) : (
                      <>
                        <MaterialIcon name="hourglass_empty" className="text-xs" />
                        <span>Menunggu Antrean</span>
                      </>
                    )}
                  </span>
                </div>
              </Card>
            ))}
          </div>

          {/* Live Kitchen Activity Log */}
          <Card className="flex w-full flex-col gap-2 rounded-xl border border-warm-border bg-cream-sand p-3 shadow-xs">
            <div className="flex items-center justify-between border-b border-warm-border/60 pb-1.5">
              <div className="flex items-center gap-1.5">
                <span className="h-2 w-2 animate-ping rounded-full bg-primary" />
                <span className="text-[11px] font-bold text-on-surface uppercase">
                  Aktivitas Dapur Terkini
                </span>
              </div>
              <span className="text-[10px] text-on-surface-variant">
                Live Sinkronisasi KDS
              </span>
            </div>

            <div className="flex flex-col gap-1.5">
              {TRACKING_LOGS.length === 0 ? (
                <p className="rounded border border-dashed border-warm-border/60 bg-surface-container-lowest/60 px-2 py-3 text-center text-[11px] text-on-surface-variant">
                  Belum ada aktivitas dapur untuk pesanan ini.
                </p>
              ) : (
                TRACKING_LOGS.map((log) => (
                  <div
                    key={log.time + log.station}
                    className="flex items-center gap-2 rounded border border-warm-border/40 bg-surface-container-lowest/80 px-2 py-1.5 text-xs"
                  >
                    <span className="shrink-0 text-[10px] font-bold text-primary tabular-nums">
                      {log.time}
                    </span>
                    <MaterialIcon
                      name={log.icon}
                      className={cn("shrink-0 text-xs", log.iconColorClass)}
                    />
                    <p className="truncate text-[11px] text-on-surface">
                      <strong>{log.station}</strong> {log.message}
                    </p>
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>

        {/* Right Column: Billing Receipt & Quick Guest Actions */}
        <div className="flex flex-col gap-3 lg:col-span-5">
          <Card className="flex w-full flex-col gap-0 rounded-xl border border-warm-border bg-surface-container-lowest p-3.5 shadow-warm-sm">
            <div className="flex items-start justify-between border-b border-warm-border/60 pb-2">
              <div>
                <span className="text-[10px] font-bold tracking-widest text-primary uppercase">
                  KEDAI MAKAN QIU-QIU
                </span>
                <h2 className="mt-0.5 text-xs sm:text-sm font-bold text-on-surface">
                  Rincian Tagihan Meja {activeTable}
                </h2>
                <p className="text-[10px] text-on-surface-variant font-mono">
                  {orderId} • {queueBadge}
                </p>
              </div>
              <Badge
                variant={isPaid ? "herb" : "terracotta"}
                className="gap-1 px-2 py-0.5 text-[10px] font-bold uppercase"
              >
                <MaterialIcon name={isPaid ? "verified" : "pending"} className="text-xs" />
                <span>{isPaid ? "LUNAS" : "BELUM BAYAR"}</span>
              </Badge>
            </div>

            <div className="flex flex-col gap-1.5 border-b border-warm-border/60 py-2.5 text-xs">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between text-on-surface"
                >
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold tabular-nums text-on-surface-variant">
                      {item.qty}x
                    </span>
                    <span className="truncate">{item.name}</span>
                  </div>
                  <span className="font-medium tabular-nums shrink-0">
                    {formatRupiah(item.price * item.qty)}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex flex-col gap-1 py-2 text-xs">
              <div className="flex items-center justify-between text-on-surface-variant">
                <span>Subtotal Pesanan</span>
                <span className="font-medium tabular-nums">{formatRupiah(subtotal)}</span>
              </div>
              <div className="flex items-center justify-between text-on-surface-variant">
                <span>Pajak Restoran PB1 (10%)</span>
                <span className="font-medium tabular-nums">{formatRupiah(tax)}</span>
              </div>
              <div className="mt-1 flex items-center justify-between border-t border-warm-border/80 pt-1.5 font-bold">
                <span className="text-on-surface">Total Tagihan</span>
                <span className="text-sm font-extrabold text-primary tabular-nums">
                  {formatRupiah(total)}
                </span>
              </div>
            </div>

            {/* Quick Guest Actions */}
            <div className="mt-2 flex flex-col gap-1.5 border-t border-warm-border/60 pt-2.5">
              <Button
                type="button"
                onClick={handleCallWaiter}
                disabled={waiterStatus !== "idle"}
                className="h-8 w-full gap-1.5 bg-primary text-xs font-bold text-on-primary hover:bg-primary-container"
              >
                <MaterialIcon name="notifications_active" className="text-sm" />
                <span>
                  {waiterStatus === "sending"
                    ? "Memanggil..."
                    : waiterStatus === "notified"
                    ? "Pelayan Segera Merapat!"
                    : "Panggil Pelayan ke Meja"}
                </span>
              </Button>
              <Link
                href="/"
                className="inline-flex h-7 w-full items-center justify-center gap-1 rounded-lg border border-warm-border bg-cream-sand text-xs font-semibold text-on-surface hover:bg-cream-sand/90"
              >
                <MaterialIcon name="add" className="text-xs" />
                <span>Tambah Menu Lagi</span>
              </Link>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
