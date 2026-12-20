"use client";

import { useEffect, useMemo, useState } from "react";
import { cn } from "cn";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { MaterialIcon } from "@/components/material-icon";
import {
  KDS_STATIONS,
  type KdsStation,
  type KdsStatus,
} from "@/data/kedaios-data";
import {
  fetchOrders,
  updateOrderStatus,
  type RestaurantOrder,
} from "@/data/order-store";

function formatTimer(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function KitchenKdsView() {
  const [activeStation, setActiveStation] = useState<KdsStation>("all");
  const [orders, setOrders] = useState<RestaurantOrder[]>([]);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const frameId = requestAnimationFrame(() => {
      if (!cancelled) setCurrentTime(Date.now());
    });

    async function load() {
      const data = await fetchOrders();
      if (!cancelled) setOrders(data);
    }

    load();
    window.addEventListener("kedaios_orders_changed", load);

    // Poll the database so new orders from customers appear automatically.
    const poll = setInterval(load, 5000);
    const tick = setInterval(() => {
      setCurrentTime(Date.now());
    }, 1000);

    return () => {
      cancelled = true;
      cancelAnimationFrame(frameId);
      clearInterval(poll);
      clearInterval(tick);
      window.removeEventListener("kedaios_orders_changed", load);
    };
  }, []);

  // Order queue: earliest order processed first
  const sortedOrders = useMemo(() => {
    return [...orders].sort((a, b) => a.createdAt - b.createdAt);
  }, [orders]);

  const visibleOrders = useMemo(() => {
    return sortedOrders.filter(
      (ord) => activeStation === "all" || ord.station === activeStation
    );
  }, [sortedOrders, activeStation]);

  const pendingOrders = useMemo(
    () => visibleOrders.filter((o) => o.status === "pending"),
    [visibleOrders]
  );
  const cookingOrders = useMemo(
    () => visibleOrders.filter((o) => o.status === "cooking"),
    [visibleOrders]
  );
  const readyOrders = useMemo(
    () => visibleOrders.filter((o) => o.status === "ready"),
    [visibleOrders]
  );

  async function advanceOrder(id: string, currentStatus: KdsStatus) {
    if (updatingId) return;
    const nextStatus: KdsStatus | null =
      currentStatus === "pending"
        ? "cooking"
        : currentStatus === "cooking"
        ? "ready"
        : null;
    if (!nextStatus) return;

    setUpdatingId(id);
    const success = await updateOrderStatus(id, nextStatus);
    if (success) {
      const data = await fetchOrders();
      setOrders(data);
    }
    setUpdatingId(null);
  }

  return (
    <div className="flex w-full flex-col">
      <h1 className="sr-only">Dapur — Kitchen Display System (KDS)</h1>

      {/* Top Station Filter Bar */}
      <section className="w-full border-b border-warm-border bg-cream-sand px-3 py-2 sm:px-5">
        <div className="flex flex-col justify-between gap-2 xl:flex-row xl:items-center">
          <div className="flex flex-wrap items-center gap-1.5">
            {KDS_STATIONS.map((station) => {
              const active = activeStation === station.id;
              return (
                <button
                  key={station.id}
                  type="button"
                  onClick={() => setActiveStation(station.id)}
                  className={cn(
                    "flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-xs font-bold transition-all border",
                    active
                      ? "border-primary bg-primary text-on-primary shadow-xs"
                      : "border-warm-border bg-surface-container-lowest text-on-surface-variant hover:text-on-surface"
                  )}
                >
                  <MaterialIcon name={station.icon} className="text-sm" />
                  <span>{station.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="flex items-center gap-1 rounded-md bg-secondary-container/20 px-2.5 py-1 text-secondary font-bold">
              <span className="h-2 w-2 rounded-full bg-secondary-container" />
              <span className="tabular-nums">
                {pendingOrders.length} Menunggu
              </span>
            </div>
            <div className="flex items-center gap-1 rounded-md bg-primary/15 px-2.5 py-1 text-primary font-bold">
              <span className="h-2 w-2 animate-pulse rounded-full bg-primary" />
              <span className="tabular-nums">
                {cookingOrders.length} Dimasak
              </span>
            </div>
            <div className="flex items-center gap-1 rounded-md bg-tertiary/15 px-2.5 py-1 text-tertiary font-bold">
              <span className="h-2 w-2 rounded-full bg-tertiary" />
              <span className="tabular-nums">
                {readyOrders.length} Siap Saji
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 3-Column Kanban Board */}
      <section className="w-full px-3 py-3 sm:px-5 sm:py-4">
        <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-3">
          <KdsLane
            title="1. Pesanan Masuk"
            badgeLabel="Pending"
            badgeTone="pending"
            dotClass="bg-secondary-container"
            orders={pendingOrders}
            currentTime={currentTime}
            updatingId={updatingId}
            onAdvance={advanceOrder}
          />
          <KdsLane
            title="2. Sedang Dimasak"
            badgeLabel="Cooking"
            badgeTone="cooking"
            dotClass="bg-primary animate-pulse"
            orders={cookingOrders}
            currentTime={currentTime}
            updatingId={updatingId}
            onAdvance={advanceOrder}
          />
          <KdsLane
            title="3. Siap Disajikan"
            badgeLabel="Ready"
            badgeTone="ready"
            dotClass="bg-tertiary"
            orders={readyOrders}
            currentTime={currentTime}
            updatingId={updatingId}
            onAdvance={advanceOrder}
          />
        </div>
      </section>
    </div>
  );
}

interface KdsLaneProps {
  title: string;
  badgeLabel: string;
  badgeTone: KdsStatus;
  dotClass: string;
  orders: RestaurantOrder[];
  currentTime: number;
  updatingId: string | null;
  onAdvance: (id: string, status: KdsStatus) => void;
}

function KdsLane({
  title,
  badgeLabel,
  badgeTone,
  dotClass,
  orders,
  currentTime,
  updatingId,
  onAdvance,
}: KdsLaneProps) {
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-warm-border bg-cream-sand/60 p-2.5">
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-1.5">
          <span className={cn("h-2.5 w-2.5 rounded-full", dotClass)} />
          <h2 className="text-xs sm:text-sm font-bold text-on-surface">{title}</h2>
        </div>
        <Badge
          className={cn(
            "rounded px-1.5 py-0 text-[10px] font-bold uppercase",
            badgeTone === "pending" && "bg-secondary-container/20 text-secondary",
            badgeTone === "cooking" && "bg-primary/15 text-primary",
            badgeTone === "ready" && "bg-tertiary/15 text-tertiary"
          )}
        >
          {badgeLabel} ({orders.length})
        </Badge>
      </div>

      <div className="flex flex-col gap-2">
        {orders.length === 0 ? (
          <Card className="items-center justify-center rounded-lg border border-warm-border/60 bg-surface-container-lowest/70 p-4 text-center">
            <p className="text-xs text-on-surface-variant">
              Tidak ada tiket pada kolom ini.
            </p>
          </Card>
        ) : (
          orders.map((ord) => {
            const isReady = ord.status === "ready";
            const elapsedSec = Math.max(0, Math.floor((currentTime - ord.createdAt) / 1000));
            const isUrgent = !isReady && elapsedSec >= 900;
            const isWarning = !isReady && elapsedSec >= 480 && elapsedSec < 900;

            return (
              <Card
                key={ord.id}
                className="flex flex-col gap-0 overflow-hidden rounded-xl border border-warm-border bg-surface-container-lowest p-0 shadow-xs transition-all hover:border-primary/50"
              >
                {/* Header Card */}
                <div
                  className={cn(
                    "flex items-center justify-between border-b border-warm-border/60 px-3 py-2",
                    isReady && "bg-tertiary/10",
                    isUrgent && "bg-primary/10",
                    isWarning && "bg-secondary-container/15",
                    !isReady && !isUrgent && !isWarning && "bg-cream-sand/80"
                  )}
                >
                  <div className="flex min-w-0 flex-col">
                    <div className="flex items-center gap-1.5">
                      <span className="rounded bg-primary px-1.5 py-0 text-[9px] font-black text-on-primary uppercase tracking-wider">
                        Antrean #{ord.queueIndex}
                      </span>
                      <span className="truncate text-[10px] font-bold text-on-surface-variant">
                        #{ord.id} • Stasiun {ord.station.toUpperCase()}
                      </span>
                    </div>
                    <h3 className="mt-0.5 text-sm sm:text-base font-black tracking-tight text-on-surface">
                      MEJA {ord.tableNum}
                    </h3>
                  </div>

                  <div
                    className={cn(
                      "flex shrink-0 items-center gap-1 rounded px-2 py-0.5 text-xs font-bold tabular-nums",
                      isReady && "bg-tertiary text-on-tertiary",
                      isUrgent && "bg-primary text-on-primary",
                      isWarning && "bg-secondary-container text-on-secondary-fixed",
                      !isReady && !isUrgent && !isWarning && "bg-surface-container-lowest text-on-surface border border-warm-border"
                    )}
                  >
                    <MaterialIcon
                      name={isReady ? "done_all" : "timer"}
                      className="text-xs"
                    />
                    <span>{formatTimer(elapsedSec)}</span>
                  </div>
                </div>

                {/* Items in ticket */}
                <div className="flex flex-col gap-2 p-3 text-xs">
                  {ord.items.map((item, iIdx) => (
                    <div key={iIdx} className="flex flex-col">
                      <div className="flex items-baseline gap-1.5 font-semibold text-on-surface">
                        <span
                          className={cn(
                            "font-black tabular-nums",
                            isReady ? "text-tertiary" : "text-primary"
                          )}
                        >
                          {item.qty}x
                        </span>
                        <span className="truncate">{item.name}</span>
                      </div>
                      {item.note && (
                        <p className="pl-4 text-[11px] font-medium italic text-secondary">
                          Catatan: {item.note}
                        </p>
                      )}
                    </div>
                  ))}
                </div>

                {/* Action button */}
                <div className="px-3 pb-2.5">
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => onAdvance(ord.id, ord.status)}
                    disabled={isReady || updatingId === ord.id}
                    className={cn(
                      "h-8 w-full cursor-pointer gap-1.5 rounded-lg text-xs font-bold tracking-wider uppercase shadow-xs",
                      ord.status === "pending" &&
                        "bg-primary text-on-primary hover:bg-primary-container",
                      ord.status === "cooking" &&
                        "bg-tertiary text-on-tertiary hover:bg-tertiary-container",
                      ord.status === "ready" &&
                        "bg-cream-sand text-on-surface border border-warm-border cursor-default opacity-80"
                    )}
                  >
                    <MaterialIcon
                      name={
                        ord.status === "pending"
                          ? "local_fire_department"
                          : ord.status === "cooking"
                          ? "check_circle"
                          : "room_service"
                      }
                      className="text-sm"
                    />
                    <span>
                      {ord.status === "pending"
                        ? "MULAI MASAK"
                        : ord.status === "cooking"
                        ? "TANDAI SELESAI"
                        : "SUDAH SIAP DISAJIKAN"}
                    </span>
                  </Button>
                </div>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}
