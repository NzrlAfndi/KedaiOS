"use client";

import { useEffect, useMemo, useState } from "react";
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
import {
  formatRupiah,
  type FinanceTransaction,
} from "@/data/kedaios-data";

export function AdminFinanceView() {
  const [dateRange, setDateRange] = useState("Hari Ini (Shift Siang)");
  const [paymentFilter, setPaymentFilter] = useState("Semua Pembayaran");
  const [cashierFilter, setCashierFilter] = useState("Semua Kasir");
  const [tableSearch, setTableSearch] = useState("");
  const [transactions, setTransactions] = useState<FinanceTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [lastSync, setLastSync] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadTransactions() {
      try {
        const res = await fetch("/api/transactions", { cache: "no-store" });
        const data = await res.json();
        if (!cancelled && Array.isArray(data)) {
          setTransactions(data);
          setLastSync(
            new Date().toLocaleTimeString("id-ID", {
              hour: "2-digit",
              minute: "2-digit",
            })
          );
        }
      } catch {
        // Keep the current list; the empty state is shown when nothing loads.
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadTransactions();
    window.addEventListener("kedaios_transactions_changed", loadTransactions);
    return () => {
      cancelled = true;
      window.removeEventListener(
        "kedaios_transactions_changed",
        loadTransactions
      );
    };
  }, []);

  const [exportState, setExportState] = useState<"idle" | "loading" | "done">(
    "idle"
  );

  // Closing Cash Modal State
  const [closingModalOpen, setClosingModalOpen] = useState(false);
  const [physicalCashText, setPhysicalCashText] = useState("0");
  const [closingStatus, setClosingStatus] = useState<
    "idle" | "processing" | "done"
  >("idle");

  const filteredTransactions = useMemo(() => {
    const q = tableSearch.toLowerCase().trim();
    const now = new Date();
    const startOfToday = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate()
    ).getTime();
    const dayMs = 24 * 60 * 60 * 1000;
    const startOfYesterday = startOfToday - dayMs;
    const startOf7Days = startOfToday - 6 * dayMs;

    return transactions.filter((tx) => {
      const matchesPayment =
        paymentFilter === "Semua Pembayaran" ||
        tx.paymentCategory === paymentFilter;
      const matchesCashier =
        cashierFilter === "Semua Kasir" || tx.cashierGroup === cashierFilter;
      const matchesQuery =
        q === "" ||
        tx.id.toLowerCase().includes(q) ||
        tx.tableLabel.toLowerCase().includes(q) ||
        tx.itemsSummary.toLowerCase().includes(q);

      let matchesDate = true;
      if (tx.createdAt) {
        const ts = new Date(tx.createdAt).getTime();
        if (!Number.isNaN(ts)) {
          if (
            dateRange === "Hari Ini (Shift Siang)" ||
            dateRange === "Hari Ini (Semua Shift)"
          ) {
            matchesDate = ts >= startOfToday;
          } else if (dateRange === "Kemarin") {
            matchesDate = ts >= startOfYesterday && ts < startOfToday;
          } else if (dateRange === "7 Hari Terakhir") {
            matchesDate = ts >= startOf7Days;
          }
        }
      }
      return matchesPayment && matchesCashier && matchesQuery && matchesDate;
    });
  }, [transactions, paymentFilter, cashierFilter, tableSearch, dateRange]);

  const totalRevenue = filteredTransactions.reduce((sum, t) => sum + t.total, 0);
  const totalCount = filteredTransactions.length;
  const qrisRevenue = filteredTransactions
    .filter((t) => t.paymentCategory === "QRIS")
    .reduce((sum, t) => sum + t.total, 0);
  const cashRevenue = filteredTransactions
    .filter((t) => t.paymentCategory === "Tunai")
    .reduce((sum, t) => sum + t.total, 0);
  const cardRevenue = filteredTransactions
    .filter((t) => t.paymentCategory === "Debit / Kartu")
    .reduce((sum, t) => sum + t.total, 0);
  const avgOrder = totalCount > 0 ? Math.round(totalRevenue / totalCount) : 0;
  const qrisPercent =
    totalRevenue > 0 ? Math.round((qrisRevenue / totalRevenue) * 100) : 0;
  const cashPercent =
    totalRevenue > 0 ? Math.round((cashRevenue / totalRevenue) * 100) : 0;
  const cardPercent =
    totalRevenue > 0
      ? Math.max(0, 100 - qrisPercent - cashPercent)
      : 0;

  const cashierOptions = useMemo(() => {
    const groups = new Set<string>();
    transactions.forEach((tx) => {
      if (tx.cashierGroup) groups.add(tx.cashierGroup);
    });
    return Array.from(groups).sort();
  }, [transactions]);

  const hourlyBars = useMemo(() => {
    const buckets = new Map<number, number>();
    for (const tx of filteredTransactions) {
      const hour = parseInt(String(tx.time).split(":")[0], 10);
      if (Number.isNaN(hour)) continue;
      buckets.set(hour, (buckets.get(hour) || 0) + tx.total);
    }
    const entries = Array.from(buckets.entries()).sort((a, b) => a[0] - b[0]);
    if (entries.length === 0) return [];
    const max = Math.max(...entries.map(([, value]) => value), 1);
    const step = 600 / entries.length;
    return entries.map(([hour, value], idx) => {
      const height = Math.max(6, Math.round((value / max) * 120));
      return {
        hour: `${String(hour).padStart(2, "0")}:00`,
        value,
        height,
        y: 150 - height,
        x: 40 + idx * step,
        width: Math.min(32, Math.max(12, step - 12)),
        isPeak: value === max,
      };
    });
  }, [filteredTransactions]);

  const chartMax = hourlyBars.length
    ? Math.max(...hourlyBars.map((bar) => bar.value))
    : 0;

  const parsedCashCount = parseInt(physicalCashText.replace(/[^\d]/g, ""), 10) || 0;
  const cashDifference = parsedCashCount - cashRevenue;

  function escapeCsvCell(value: string | number | null | undefined): string {
    const str = String(value ?? "");
    if (/[",\r\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  function handleExportExcel() {
    if (exportState !== "idle") return;
    setExportState("loading");

    try {
      const headers = [
        "ID",
        "Waktu",
        "Meja",
        "Item",
        "Subtotal",
        "PB1",
        "Total",
        "Metode Pembayaran",
        "Kasir",
        "Status",
      ];

      const rows = filteredTransactions.map((tx) => [
        tx.id,
        tx.time,
        tx.tableLabel,
        tx.itemsSummary,
        tx.subtotal,
        tx.pb1,
        tx.total,
        tx.paymentCategory || tx.paymentLabel,
        tx.cashier,
        tx.status,
      ]);

      const csvLines = [
        headers.map(escapeCsvCell).join(","),
        ...rows.map((row) => row.map(escapeCsvCell).join(",")),
      ];
      const csvContent = `\uFEFF${csvLines.join("\r\n")}`;

      const blob = new Blob([csvContent], {
        type: "text/csv;charset=utf-8;",
      });
      const url = URL.createObjectURL(blob);
      const dateStamp = new Date().toISOString().slice(0, 10);
      const link = document.createElement("a");
      link.href = url;
      link.download = `laporan-keuangan-kedaios-${dateStamp}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      setExportState("done");
      setTimeout(() => setExportState("idle"), 2000);
    } catch {
      setExportState("idle");
    }
  }

  function handleConfirmClosing() {
    if (closingStatus !== "idle") return;
    setClosingStatus("processing");
    setTimeout(() => {
      setClosingStatus("done");
      setTimeout(() => {
        setClosingModalOpen(false);
        setClosingStatus("idle");
      }, 1500);
    }, 800);
  }

  return (
    <div className="flex w-full flex-col gap-3 px-3 py-3 sm:px-5 sm:py-4 xl:px-margin-lg">
      {/* Top Filter & Command Bar */}
      <div className="flex flex-col justify-between gap-2.5 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
            <span className="inline-block h-2 w-2 rounded-full bg-primary" />
            <span>Buku Kas &amp; Rekonsiliasi Real-Time</span>
            <span className="text-outline">/</span>
            <span>Outlet Utama</span>
          </div>
          <h1 className="mt-0.5 text-base sm:text-lg font-extrabold tracking-tight text-on-surface">
            Laporan Keuangan &amp; Riwayat Transaksi
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleExportExcel}
            className="h-8 gap-1 rounded-lg border border-warm-border bg-cream-sand px-2.5 text-xs font-semibold text-on-surface hover:bg-cream-sand/90"
          >
            <MaterialIcon
              name={exportState === "done" ? "check" : "table_chart"}
              className="text-sm text-tertiary"
            />
            <span>{exportState === "loading" ? "Mengunduh..." : exportState === "done" ? "Tersimpan" : "Export Excel"}</span>
          </Button>

          <Button
            type="button"
            size="sm"
            onClick={() => setClosingModalOpen(true)}
            className="h-8 gap-1 rounded-lg bg-primary px-3 text-xs font-bold text-on-primary shadow-xs hover:bg-primary-container"
          >
            <MaterialIcon name="point_of_sale" className="text-sm" />
            <span>Tutup Kasir (PDF)</span>
          </Button>
        </div>
      </div>

      {/* Filter Control Card */}
      <Card className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-warm-border bg-cream-sand p-2.5 sm:p-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="flex items-center gap-1.5">
            <Label htmlFor="filter-date" className="text-xs font-semibold text-on-surface-variant">
              Rentang:
            </Label>
            <Select value={dateRange} onValueChange={setDateRange}>
              <SelectTrigger
                id="filter-date"
                className="h-7 min-w-[170px] rounded border border-warm-border bg-surface-container-lowest px-2 text-xs text-on-surface"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Hari Ini (Shift Siang)">
                  Hari Ini (Shift Siang)
                </SelectItem>
                <SelectItem value="Hari Ini (Semua Shift)">
                  Hari Ini (Semua Shift)
                </SelectItem>
                <SelectItem value="Kemarin">Kemarin</SelectItem>
                <SelectItem value="7 Hari Terakhir">7 Hari Terakhir</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-1.5">
            <Label htmlFor="filter-payment" className="text-xs font-semibold text-on-surface-variant">
              Metode:
            </Label>
            <Select value={paymentFilter} onValueChange={setPaymentFilter}>
              <SelectTrigger
                id="filter-payment"
                className="h-7 min-w-[140px] rounded border border-warm-border bg-surface-container-lowest px-2 text-xs text-on-surface"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Semua Pembayaran">Semua Pembayaran</SelectItem>
                <SelectItem value="QRIS">QRIS</SelectItem>
                <SelectItem value="Tunai">Tunai</SelectItem>
                <SelectItem value="Debit / Kartu">Debit / Kartu</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-1.5">
            <Label htmlFor="filter-cashier" className="text-xs font-semibold text-on-surface-variant">
              Kasir:
            </Label>
            <Select value={cashierFilter} onValueChange={setCashierFilter}>
              <SelectTrigger
                id="filter-cashier"
                className="h-7 min-w-[150px] rounded border border-warm-border bg-surface-container-lowest px-2 text-xs text-on-surface"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Semua Kasir">Semua Kasir</SelectItem>
                {cashierOptions.map((cashier) => (
                  <SelectItem key={cashier} value={cashier}>
                    {cashier}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="flex items-center gap-1.5 rounded-full border border-warm-border bg-surface-container-lowest px-2 py-0.5 text-[11px] text-on-surface-variant">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-tertiary" />
          <span>Sinkron: {lastSync || "--:--"} WIB</span>
        </div>
      </Card>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Card className="flex flex-col justify-between rounded-xl border border-warm-border bg-surface-container-lowest p-2.5 sm:p-3 shadow-xs">
          <div className="flex items-center justify-between text-xs text-on-surface-variant">
            <span className="font-semibold">Pendapatan Bersih</span>
            <span className="rounded bg-primary/10 p-1 text-primary">
              <MaterialIcon name="account_balance_wallet" className="text-sm" />
            </span>
          </div>
          <div className="mt-1">
            <span className="text-lg font-black tracking-tight text-on-surface tabular-nums">
              {formatRupiah(totalRevenue)}
            </span>
            <div className="flex items-center gap-1 text-[10px] text-tertiary font-bold">
              <span>{totalCount} transaksi masuk</span>
            </div>
          </div>
        </Card>

        <Card className="flex flex-col justify-between rounded-xl border border-warm-border bg-surface-container-lowest p-2.5 sm:p-3 shadow-xs">
          <div className="flex items-center justify-between text-xs text-on-surface-variant">
            <span className="font-semibold">Transaksi Selesai</span>
            <span className="rounded bg-secondary-container/20 p-1 text-secondary">
              <MaterialIcon name="receipt_long" className="text-sm" />
            </span>
          </div>
          <div className="mt-1">
            <span className="text-lg font-black tracking-tight text-on-surface tabular-nums">
              {totalCount} <span className="text-xs font-medium text-on-surface-variant">Nota</span>
            </span>
            <div className="text-[10px] text-on-surface-variant">
              Rata-rata: {formatRupiah(avgOrder)}
            </div>
          </div>
        </Card>

        <Card className="flex flex-col justify-between rounded-xl border border-warm-border bg-surface-container-lowest p-2.5 sm:p-3 shadow-xs">
          <div className="flex items-center justify-between text-xs text-on-surface-variant">
            <span className="font-semibold">Penerimaan QRIS</span>
            <span className="rounded bg-tertiary/10 p-1 text-tertiary">
              <MaterialIcon name="qr_code_scanner" className="text-sm" />
            </span>
          </div>
          <div className="mt-1">
            <span className="text-lg font-black tracking-tight text-on-surface tabular-nums">
              {formatRupiah(qrisRevenue)}
            </span>
            <div className="text-[10px] text-tertiary font-bold">
              {qrisPercent}% Porsi Digital
            </div>
          </div>
        </Card>

        <Card className="flex flex-col justify-between rounded-xl border border-warm-border bg-surface-container-lowest p-2.5 sm:p-3 shadow-xs">
          <div className="flex items-center justify-between text-xs text-on-surface-variant">
            <span className="font-semibold">Kas Tunai di Laci</span>
            <span className="rounded bg-surface-container p-1 text-on-surface">
              <MaterialIcon name="lock" className="text-sm" />
            </span>
          </div>
          <div className="mt-1">
            <span className="text-lg font-black tracking-tight text-on-surface tabular-nums">
              {formatRupiah(cashRevenue)}
            </span>
            <div className="text-[10px] text-tertiary font-bold">
              Total Kas Fisik Masuk
            </div>
          </div>
        </Card>
      </div>

      {/* Visualizations: 2 Columns */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        {/* Left Column: Hourly Revenue Bar Chart */}
        <Card className="flex flex-col justify-between rounded-xl border border-warm-border bg-surface-container-lowest p-3 shadow-xs lg:col-span-7 xl:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-warm-border pb-2">
            <div>
              <h2 className="text-xs sm:text-sm font-bold text-on-surface">
                Tren Omzet per Jam &amp; Komparasi Shift
              </h2>
              <p className="text-[11px] text-on-surface-variant">
                Puncak jam makan siang (11:30 - 13:30)
              </p>
            </div>
            <div className="flex items-center gap-2 text-[11px]">
              <span className="flex items-center gap-1 font-semibold text-primary">
                <span className="h-2 w-2 rounded-sm bg-primary" /> Shift Siang
              </span>
            </div>
          </div>

          <div className="w-full pt-2">
            {loading ? (
              <div className="flex h-44 items-center justify-center gap-2 text-on-surface-variant">
                <MaterialIcon name="sync" className="animate-spin text-lg" />
                <span className="text-xs">Memuat data transaksi...</span>
              </div>
            ) : hourlyBars.length === 0 ? (
              <div className="flex h-44 flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-warm-border/70 bg-cream-sand/30 text-on-surface-variant">
                <MaterialIcon name="bar_chart" className="text-2xl opacity-40" />
                <span className="text-xs font-semibold">
                  Belum ada data omzet
                </span>
                <span className="text-[11px]">
                  Grafik muncul setelah ada transaksi pembayaran.
                </span>
              </div>
            ) : (
              <svg
                role="img"
                aria-label="Grafik omzet per jam"
                className="h-44 w-full overflow-visible"
                preserveAspectRatio="none"
                viewBox="0 0 680 180"
              >
                <line opacity="0.6" stroke="#E2D9CC" strokeDasharray="4 4" strokeWidth="1" x1="0" x2="680" y1="20" y2="20" />
                <line opacity="0.6" stroke="#E2D9CC" strokeDasharray="4 4" strokeWidth="1" x1="0" x2="680" y1="70" y2="70" />
                <line opacity="0.6" stroke="#E2D9CC" strokeDasharray="4 4" strokeWidth="1" x1="0" x2="680" y1="120" y2="120" />
                <line opacity="0.8" stroke="#E2D9CC" strokeWidth="1" x1="0" x2="680" y1="150" y2="150" />
                <text fill="#8f706b" fontSize="9" x="0" y="16">
                  {formatRupiah(chartMax)}
                </text>
                <text fill="#8f706b" fontSize="9" x="0" y="66">
                  {formatRupiah(Math.round(chartMax / 2))}
                </text>
                <text fill="#8f706b" fontSize="9" x="0" y="116">
                  Rp 0
                </text>

                {hourlyBars.map((bar) => (
                  <g key={bar.hour} className="cursor-pointer">
                    <rect
                      fill={bar.isPeak ? "#b41d12" : "#d9b8a8"}
                      height={bar.height}
                      rx="3"
                      width={bar.width}
                      x={bar.x}
                      y={bar.y}
                    />
                    <text
                      fill={bar.isPeak ? "#b41d12" : "#5b403c"}
                      fontSize="10"
                      fontWeight={bar.isPeak ? "700" : "600"}
                      textAnchor="middle"
                      x={bar.x + bar.width / 2}
                      y="165"
                    >
                      {bar.hour}
                    </text>
                    <text
                      className="tabular-nums"
                      fill={bar.isPeak ? "#b41d12" : "#111c2d"}
                      fontSize="8"
                      fontWeight={bar.isPeak ? "700" : "600"}
                      textAnchor="middle"
                      x={bar.x + bar.width / 2}
                      y={bar.y - 4}
                    >
                      {formatRupiah(bar.value)}
                    </text>
                  </g>
                ))}
              </svg>
            )}
          </div>
        </Card>

        {/* Right Column: Composition Breakdown */}
        <Card className="flex flex-col justify-between rounded-xl border border-warm-border bg-surface-container-lowest p-3 shadow-xs lg:col-span-5 xl:col-span-4">
          <div className="border-b border-warm-border pb-1.5">
            <h2 className="text-xs sm:text-sm font-bold text-on-surface">
              Komposisi Kas &amp; Beban
            </h2>
            <p className="text-[11px] text-on-surface-variant">
              Penerimaan &amp; taksiran operasional
            </p>
          </div>

          <div className="flex items-center justify-center py-2">
            <div className="relative flex h-32 w-32 items-center justify-center">
              <svg
                role="img"
                aria-label="Komposisi pembayaran"
                className="h-full w-full -rotate-90"
                viewBox="0 0 36 36"
              >
                <path
                  className="text-warm-border"
                  d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="text-tertiary"
                  d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  fill="none"
                  stroke="currentColor"
                  strokeDasharray={`${qrisPercent}, 100`}
                  strokeLinecap="round"
                  strokeWidth="4.5"
                />
                <path
                  className="text-secondary-container"
                  d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  fill="none"
                  stroke="currentColor"
                  strokeDasharray={`${cashPercent}, 100`}
                  strokeDashoffset={`-${qrisPercent}`}
                  strokeWidth="4"
                />
                <path
                  className="text-primary"
                  d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  fill="none"
                  stroke="currentColor"
                  strokeDasharray={`${cardPercent}, 100`}
                  strokeDashoffset={`-${qrisPercent + cashPercent}`}
                  strokeWidth="4"
                />
              </svg>
              <div className="absolute flex flex-col items-center justify-center">
                <span className="text-[9px] text-on-surface-variant uppercase">
                  Net
                </span>
                <span className="text-xs font-bold text-on-surface">
                  100%
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-1 text-[11px]">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-tertiary" />
                <span>QRIS Digital</span>
              </span>
              <span className="font-bold text-on-surface tabular-nums">
                {qrisPercent}% ({formatRupiah(qrisRevenue)})
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-secondary-container" />
                <span>Uang Tunai</span>
              </span>
              <span className="font-bold text-on-surface tabular-nums">
                {cashPercent}% ({formatRupiah(cashRevenue)})
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-primary" />
                <span>Kartu / Debit</span>
              </span>
              <span className="font-bold text-on-surface tabular-nums">
                {cardPercent}% ({formatRupiah(cardRevenue)})
              </span>
            </div>
          </div>
        </Card>
      </div>

      {/* Ledger Transaction History (Data Table) */}
      <Card className="flex flex-col gap-0 overflow-hidden rounded-xl border border-warm-border bg-surface-container-lowest p-0 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-warm-border bg-cream-sand px-3 py-2">
          <div>
            <h2 className="text-xs sm:text-sm font-bold text-on-surface">
              Buku Rincian Transaksi Kasir
            </h2>
            <p className="text-[10px] text-on-surface-variant">
              Shift Siang per meja dan pesanan takeaway
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="relative">
              <MaterialIcon
                name="search"
                className="pointer-events-none absolute top-1/2 left-2 -translate-y-1/2 text-xs text-on-surface-variant"
              />
              <Input
                id="ledger-search"
                type="search"
                value={tableSearch}
                onChange={(e) => setTableSearch(e.target.value)}
                placeholder="Cari order / meja..."
                className="h-7 w-48 rounded border border-warm-border bg-surface-container-lowest pr-2 pl-7 text-[11px]"
              />
            </div>
          </div>
        </div>

        <div className="w-full overflow-x-auto">
          <Table className="w-full text-left text-xs">
            <TableHeader>
              <TableRow className="border-b border-warm-border bg-cream-sand text-[10px] font-bold uppercase tracking-wider text-on-surface-variant hover:bg-cream-sand">
                <TableHead className="py-2 pr-2 pl-3">ID Order</TableHead>
                <TableHead className="px-2 py-2">Jam</TableHead>
                <TableHead className="px-2 py-2">Meja</TableHead>
                <TableHead className="px-2 py-2">Ringkasan</TableHead>
                <TableHead className="px-2 py-2 text-right">Subtotal</TableHead>
                <TableHead className="px-2 py-2 text-right">PB1 (10%)</TableHead>
                <TableHead className="px-2 py-2 text-right">Total</TableHead>
                <TableHead className="px-2 py-2">Metode</TableHead>
                <TableHead className="px-2 py-2">Kasir</TableHead>
                <TableHead className="py-2 pr-3 pl-2 text-center">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y divide-warm-border/50 text-on-surface">
              {filteredTransactions.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={10} className="py-12 text-center">
                    <div className="flex flex-col items-center justify-center gap-1.5 text-on-surface-variant">
                      <MaterialIcon
                        name={loading ? "sync" : "receipt_long"}
                        className={`text-2xl text-on-surface-variant/40 ${loading ? "animate-spin" : ""}`}
                      />
                      <span className="text-xs font-semibold">
                        {loading
                          ? "Memuat riwayat transaksi..."
                          : "Belum ada riwayat transaksi di database"}
                      </span>
                      <span className="text-[11px] text-on-surface-variant/70">
                        {loading
                          ? "Menghubungkan ke database PostgreSQL."
                          : "Transaksi akan otomatis tercatat saat kasir memverifikasi pembayaran meja."}
                      </span>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                filteredTransactions.map((tx) => (
                <TableRow key={tx.id} className="hover:bg-cream-sand/40">
                  <TableCell className="py-2 pr-2 pl-3 font-mono font-bold text-primary tabular-nums">
                    {tx.id}
                  </TableCell>
                  <TableCell className="px-2 py-2 text-on-surface-variant tabular-nums">
                    {tx.time}
                  </TableCell>
                  <TableCell className="px-2 py-2">
                    <span className="font-semibold text-on-surface">{tx.tableLabel}</span>
                  </TableCell>
                  <TableCell className="max-w-[180px] truncate px-2 py-2 text-on-surface-variant text-[11px]">
                    {tx.itemsSummary}
                  </TableCell>
                  <TableCell className="px-2 py-2 text-right tabular-nums">
                    {formatRupiah(tx.subtotal)}
                  </TableCell>
                  <TableCell className="px-2 py-2 text-right tabular-nums">
                    {formatRupiah(tx.pb1)}
                  </TableCell>
                  <TableCell className="px-2 py-2 text-right font-bold text-primary tabular-nums">
                    {formatRupiah(tx.total)}
                  </TableCell>
                  <TableCell className="px-2 py-2">
                    <Badge variant="herb" className="px-1.5 py-0 text-[10px] font-bold">
                      {tx.paymentCategory}
                    </Badge>
                  </TableCell>
                  <TableCell className="px-2 py-2 text-on-surface-variant text-[11px]">
                    {tx.cashier}
                  </TableCell>
                  <TableCell className="py-2 pr-3 pl-2 text-center">
                    <span className="text-[11px] font-bold text-tertiary">
                      {tx.status}
                    </span>
                  </TableCell>
                </TableRow>
              )))}
            </TableBody>
          </Table>
        </div>
      </Card>

      {/* Modal Tutup Kasir */}
      <Dialog open={closingModalOpen} onOpenChange={setClosingModalOpen}>
        <DialogContent className="max-w-md p-0">
          <DialogHeader className="border-b border-warm-border bg-cream-sand px-4 py-3">
            <DialogTitle className="text-sm font-bold text-on-surface">
              Rekonsiliasi Kas &amp; Tutup Kasir
            </DialogTitle>
            <DialogDescription className="text-xs text-on-surface-variant">
              Hitung uang fisik di laci kasir dan bandingkan dengan catatan sistem POS.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-3 p-4 text-xs">
            <div className="rounded-lg bg-cream-sand p-2.5">
              <div className="flex items-center justify-between text-on-surface-variant">
                <span>Catatan Sistem POS:</span>
                <span className="font-bold text-on-surface tabular-nums">
                  {formatRupiah(cashRevenue)}
                </span>
              </div>
              <div className="mt-1 flex items-center justify-between text-on-surface-variant">
                <span>Uang Fisik Dihitung:</span>
                <span className="font-bold text-on-surface tabular-nums">
                  {formatRupiah(parsedCashCount)}
                </span>
              </div>
              <div className="mt-1.5 border-t border-warm-border pt-1.5 flex items-center justify-between font-bold">
                <span>Selisih:</span>
                <span className={cn(cashDifference === 0 ? "text-tertiary" : "text-error")}>
                  {cashDifference === 0
                    ? "Rp 0 (Sempurna)"
                    : cashDifference > 0
                    ? `Lebih ${formatRupiah(cashDifference)}`
                    : `Kurang ${formatRupiah(Math.abs(cashDifference))}`}
                </span>
              </div>
            </div>

            <div>
              <Label htmlFor="physical-cash" className="text-xs font-semibold">
                Input Uang Fisik di Laci (Rp)
              </Label>
              <Input
                id="physical-cash"
                type="text"
                value={physicalCashText}
                onChange={(e) => setPhysicalCashText(e.target.value)}
                className="mt-1 h-8 text-xs bg-surface-container-lowest font-bold text-right"
              />
            </div>

            <DialogFooter className="mt-2 border-t border-warm-border pt-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setClosingModalOpen(false)}
                className="h-8 text-xs"
              >
                Batal
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={handleConfirmClosing}
                disabled={closingStatus !== "idle"}
                className="h-8 bg-primary text-xs font-bold text-on-primary hover:bg-primary-container"
              >
                {closingStatus === "processing"
                  ? "Menutup Shift..."
                  : closingStatus === "done"
                  ? "Shift Ditutup!"
                  : "Konfirmasi & Cetak PDF"}
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
