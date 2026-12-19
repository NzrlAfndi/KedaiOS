"use client";

import Image from "next/image";
import { useCallback, useEffect, useState, type SyntheticEvent } from "react";
import { cn } from "cn";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { MaterialIcon } from "@/components/material-icon";
import {
  fetchTables,
  setActiveCustomerTable,
  type RestaurantTable,
} from "@/data/table-store";

interface CustomerQrScanViewProps {
  onTableSelected: (tableNum: string) => void;
}

type AccessTab = "tables" | "qr";

const ONBOARDING_STEPS = [
  {
    step: "01",
    title: "Pilih Meja",
    desc: "Pindai QR atau pilih nomor meja.",
    icon: "table_restaurant",
  },
  {
    step: "02",
    title: "Pilih Menu",
    desc: "Cek foto, harga & ketersediaan live.",
    icon: "restaurant_menu",
  },
  {
    step: "03",
    title: "Pantau Dapur",
    desc: "Status masak real-time (FCFS).",
    icon: "soup_kitchen",
  },
] as const;

export function CustomerQrScanView({ onTableSelected }: CustomerQrScanViewProps) {
  const [tables, setTables] = useState<RestaurantTable[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<AccessTab>("tables");
  const [inputTableNum, setInputTableNum] = useState("");
  const [scanSuccessTable, setScanSuccessTable] = useState<string | null>(null);

  const loadTables = useCallback(async () => {
    setLoading(true);
    const data = await fetchTables();
    setTables(data);
    setLoading(false);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const data = await fetchTables();
      if (cancelled) return;
      setTables(data);
      setLoading(false);
    }

    load();
    window.addEventListener("kedaios_tables_changed", load);
    return () => {
      cancelled = true;
      window.removeEventListener("kedaios_tables_changed", load);
    };
  }, []);

  function handleSelectTable(num: string) {
    const clean = num.replace(/[^\d]/g, "") || num;
    setScanSuccessTable(clean);
    setActiveCustomerTable(clean);
    setTimeout(() => {
      onTableSelected(clean);
    }, 400);
  }

  function handleSubmitManual(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!inputTableNum.trim()) return;
    handleSelectTable(inputTableNum.trim());
  }

  return (
    <div className="bg-culinary-backdrop w-full">
      <div className="mx-auto grid min-h-[calc(100vh-8.5rem)] max-w-5xl grid-cols-1 items-center gap-8 px-4 py-6 lg:grid-cols-12">
        {/* Kolom Kiri: Hero & Pengenalan Layanan */}
        <section className="animate-fade-up flex flex-col items-start gap-5 lg:col-span-6">
          {/* Pill Badge */}
          <div className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-[11px] font-bold text-primary">
            <MaterialIcon name="auto_awesome" className="text-xs" />
            <span>Pemesanan Mandiri • Tanpa Instal Aplikasi</span>
          </div>

          {/* Brand Identity Row */}
          <div className="flex items-center gap-3.5">
            <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-2xl border border-warm-border/80 bg-surface-container-lowest shadow-warm-md ring-2 ring-white">
              <Image
                src="/images/logo-qiu-qiu.jpg"
                alt="Kedai Makan Qiu-Qiu"
                fill
                sizes="56px"
                className="object-cover"
                priority
              />
            </div>
            <div className="flex flex-col">
              <span className="text-xs font-extrabold tracking-[0.14em] text-primary uppercase">
                KEDAI MAKAN QIU-QIU
              </span>
              <span className="text-xs font-medium text-on-surface-variant">
                Hidangan Hangat • Wok, Dimsum &amp; Racikan Segar
              </span>
            </div>
          </div>

          {/* Main Headline & Subtitle */}
          <div className="space-y-2.5">
            <h1 className="text-3xl font-extrabold leading-[1.15] tracking-tight text-on-surface sm:text-4xl">
              Pesan Lebih Cepat,{" "}
              <span className="text-primary">Langsung dari Meja Anda.</span>
            </h1>
            <p className="max-w-lg text-sm leading-relaxed text-on-surface-variant">
              Jelajahi katalog menu lengkap dengan ketersediaan stok langsung,
              kirim pesanan ke dapur tanpa antre, dan pantau progres masakan
              meja Anda secara real-time.
            </p>
          </div>

          {/* 3 Mini Step Cards */}
          <div className="grid w-full grid-cols-1 gap-2.5 sm:grid-cols-3">
            {ONBOARDING_STEPS.map((item) => (
              <div
                key={item.step}
                className="flex flex-row items-start gap-2.5 rounded-2xl border border-warm-border/80 bg-surface-container-lowest/90 p-3 shadow-warm-sm sm:flex-col sm:gap-1.5"
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-cream-sand text-primary border border-warm-border/60">
                  <MaterialIcon name={item.icon} className="text-base" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-on-surface">
                    <span className="text-primary">{item.step}</span> •{" "}
                    {item.title}
                  </p>
                  <p className="mt-0.5 text-[11px] leading-snug text-on-surface-variant">
                    {item.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* Live Kitchen Status & Friendly Help Note */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-warm-border/70 bg-cream-sand/80 px-3.5 py-2.5 text-xs text-on-surface-variant">
            <div className="flex items-center gap-2 font-bold text-tertiary">
              <span className="relative flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-tertiary opacity-60" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-tertiary" />
              </span>
              <span>Antrean Dapur Aktif</span>
            </div>
            <span className="hidden h-3.5 w-px bg-warm-border sm:inline-block" />
            <span className="text-[11px]">
              Butuh bantuan? Silakan panggil pelayan atau hubungi meja kasir.
            </span>
          </div>
        </section>

        {/* Kolom Kanan: Kartu Akses Meja Interaktif */}
        <section className="animate-fade-up lg:col-span-6">
          <Card className="w-full overflow-hidden rounded-3xl border border-warm-border/90 bg-surface-container-lowest p-5 shadow-warm-md sm:p-6">
            {/* Segmented Tab */}
            <div
              role="tablist"
              aria-label="Metode pilih meja"
              className="grid grid-cols-2 gap-1 rounded-2xl border border-warm-border/80 bg-cream-sand p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "tables"}
                onClick={() => setActiveTab("tables")}
                className={cn(
                  "flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition-all",
                  activeTab === "tables"
                    ? "bg-surface-container-lowest text-primary shadow-warm-sm ring-1 ring-warm-border/60"
                    : "text-on-surface-variant hover:text-on-surface"
                )}
              >
                <MaterialIcon name="table_restaurant" className="text-base" />
                <span>Pilih Meja</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "qr"}
                onClick={() => setActiveTab("qr")}
                className={cn(
                  "flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition-all",
                  activeTab === "qr"
                    ? "bg-surface-container-lowest text-primary shadow-warm-sm ring-1 ring-warm-border/60"
                    : "text-on-surface-variant hover:text-on-surface"
                )}
              >
                <MaterialIcon name="qr_code_scanner" className="text-base" />
                <span>Pindai QR</span>
              </button>
            </div>

            {/* State Sukses Saat Meja Terpilih */}
            {scanSuccessTable ? (
              <div className="flex min-h-[320px] flex-col items-center justify-center gap-3 py-8 text-center">
                <div className="flex h-20 w-20 items-center justify-center rounded-full bg-tertiary/10 text-tertiary ring-4 ring-tertiary/15">
                  <MaterialIcon
                    name="check_circle"
                    filled
                    className="text-5xl"
                  />
                </div>
                <div className="space-y-1">
                  <h2 className="text-lg font-extrabold text-on-surface">
                    Meja {scanSuccessTable} Terverifikasi!
                  </h2>
                  <p className="text-xs text-on-surface-variant">
                    Membuka katalog menu Kedai Makan Qiu-Qiu...
                  </p>
                </div>
              </div>
            ) : activeTab === "tables" ? (
              /* Tab 1 (Default): Pilih Meja */
              <div className="mt-4 flex flex-col gap-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-extrabold text-on-surface">
                      Daftar Meja Kedai
                    </h2>
                    <Badge
                      variant="herb"
                      className="rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums"
                    >
                      {tables.length} Meja
                    </Badge>
                  </div>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={loadTables}
                    disabled={loading}
                    title="Muat ulang daftar meja"
                    className="h-7 gap-1 rounded-full border-warm-border bg-cream-sand/70 px-2.5 text-[11px] font-semibold text-on-surface-variant hover:border-primary/40 hover:text-primary"
                  >
                    <MaterialIcon
                      name={loading ? "sync" : "refresh"}
                      className={cn("text-sm", loading && "animate-spin")}
                    />
                    <span className="hidden sm:inline">Muat Ulang</span>
                  </Button>
                </div>

                {/* Grid Kartu Meja */}
                {loading ? (
                  <div className="flex min-h-[160px] flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-warm-border bg-cream-sand/40 p-6 text-center">
                    <MaterialIcon
                      name="sync"
                      className="animate-spin text-2xl text-primary"
                    />
                    <span className="text-xs font-medium text-on-surface-variant">
                      Memuat daftar meja dari database...
                    </span>
                  </div>
                ) : tables.length === 0 ? (
                  <div className="flex min-h-[160px] flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-warm-border bg-cream-sand/40 p-6 text-center">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-cream-sand text-on-surface-variant/60">
                      <MaterialIcon
                        name="table_restaurant"
                        className="text-2xl"
                      />
                    </div>
                    <p className="text-xs font-bold text-on-surface">
                      Belum ada meja terdaftar
                    </p>
                    <p className="max-w-xs text-[11px] leading-relaxed text-on-surface-variant">
                      Anda tetap dapat mengetik nomor meja secara manual di
                      bawah atau meminta bantuan kasir.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
                    {tables.map((t) => {
                      const isAvailable =
                        t.status === "available" || t.status === "ready";
                      return (
                        <button
                          key={t.code}
                          type="button"
                          onClick={() => handleSelectTable(t.tableNum)}
                          className="group relative flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-warm-border/90 bg-cream-sand/40 px-2.5 py-3 text-center transition-all hover:-translate-y-0.5 hover:border-primary hover:bg-surface-container-lowest hover:shadow-warm-sm active:scale-[0.98]"
                        >
                          <span
                            title={
                              isAvailable ? "Meja tersedia" : "Meja sedang terisi"
                            }
                            className={cn(
                              "absolute top-2.5 right-2.5 h-2 w-2 rounded-full",
                              isAvailable
                                ? "bg-tertiary"
                                : "bg-secondary-container"
                            )}
                          />
                          <span className="text-[10px] font-semibold tracking-wider text-on-surface-variant uppercase">
                            Meja
                          </span>
                          <span className="mt-0.5 text-lg font-extrabold leading-none text-on-surface tabular-nums group-hover:text-primary">
                            {t.tableNum}
                          </span>
                          <span className="mt-1.5 rounded-full bg-cream-sand px-2 py-0.5 text-[10px] font-semibold text-on-surface-variant">
                            {t.capacity} Kursi
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Legenda Status Ringkas */}
                {tables.length > 0 && (
                  <div className="flex items-center justify-end gap-3 text-[10px] font-medium text-on-surface-variant">
                    <span className="flex items-center gap-1">
                      <span className="h-2 w-2 rounded-full bg-tertiary" />
                      Tersedia
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="h-2 w-2 rounded-full bg-secondary-container" />
                      Terisi
                    </span>
                  </div>
                )}

                {/* Divider */}
                <div className="flex items-center gap-3">
                  <div className="h-px flex-1 bg-warm-border/80" />
                  <span className="text-[10px] font-bold tracking-wider text-on-surface-variant/80 uppercase">
                    Atau Ketik Nomor Meja
                  </span>
                  <div className="h-px flex-1 bg-warm-border/80" />
                </div>

                {/* Form Input Manual */}
                <form
                  onSubmit={handleSubmitManual}
                  className="flex flex-col gap-2 sm:flex-row"
                >
                  <div className="relative flex-1">
                    <MaterialIcon
                      name="tag"
                      className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-on-surface-variant"
                    />
                    <Input
                      type="text"
                      value={inputTableNum}
                      onChange={(e) => setInputTableNum(e.target.value)}
                      placeholder="Masukkan nomor meja (mis. 01)"
                      className="h-10 rounded-xl border-warm-border bg-cream-sand/40 pl-9 text-xs text-on-surface placeholder:text-on-surface-variant/65 focus-visible:bg-surface-container-lowest focus-visible:ring-primary"
                    />
                  </div>
                  <Button
                    type="submit"
                    disabled={!inputTableNum.trim()}
                    className="h-10 shrink-0 cursor-pointer gap-1.5 rounded-xl bg-primary px-4 text-xs font-bold text-on-primary shadow-warm-sm transition-all hover:bg-primary-container disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <span>Mulai Pesan</span>
                    <MaterialIcon name="arrow_forward" className="text-sm" />
                  </Button>
                </form>
              </div>
            ) : (
              /* Tab 2: Pindai QR */
              <div className="mt-5 flex flex-col items-center gap-4 text-center">
                {/* Viewfinder */}
                <div className="relative flex aspect-square w-full max-w-[230px] flex-col items-center justify-center overflow-hidden rounded-3xl border border-warm-border bg-on-surface/[0.04] p-5 shadow-inner">
                  {/* Corner Accents */}
                  <span className="absolute top-3 left-3 h-6 w-6 rounded-tl-xl border-t-[3px] border-l-[3px] border-primary" />
                  <span className="absolute top-3 right-3 h-6 w-6 rounded-tr-xl border-t-[3px] border-r-[3px] border-primary" />
                  <span className="absolute bottom-3 left-3 h-6 w-6 rounded-bl-xl border-b-[3px] border-l-[3px] border-primary" />
                  <span className="absolute bottom-3 right-3 h-6 w-6 rounded-br-xl border-b-[3px] border-r-[3px] border-primary" />

                  {/* Animated Laser Scan Line */}
                  <div className="pointer-events-none absolute inset-x-4 top-4 bottom-4 overflow-hidden">
                    <div className="h-[calc(100%-2px)] w-full animate-qr-scan-line">
                      <div className="h-0.5 w-full rounded-full bg-gradient-to-r from-transparent via-primary to-transparent shadow-[0_0_8px_rgba(180,29,18,0.65)]" />
                    </div>
                  </div>

                  {/* Center QR Icon */}
                  <div className="relative z-10 flex flex-col items-center gap-2 text-on-surface-variant">
                    <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-warm-border/70 bg-surface-container-lowest/90 shadow-warm-sm">
                      <MaterialIcon
                        name="qr_code_2"
                        className="text-4xl text-on-surface/75"
                      />
                    </div>
                    <span className="text-xs font-bold text-on-surface">
                      Siap Memindai QR Meja
                    </span>
                  </div>
                </div>

                <div className="max-w-xs space-y-1">
                  <p className="text-xs font-semibold text-on-surface">
                    Arahkan kamera ponsel ke stiker QR di meja Anda
                  </p>
                  <p className="text-[11px] leading-relaxed text-on-surface-variant">
                    Tautan QR meja akan langsung membuka daftar menu sesuai
                    nomor meja. Jika kamera tidak tersedia, pilih meja secara
                    manual.
                  </p>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setActiveTab("tables")}
                  className="h-9 cursor-pointer gap-1.5 rounded-xl border-warm-border bg-cream-sand/80 px-4 text-xs font-bold text-on-surface hover:border-primary/50 hover:text-primary"
                >
                  <MaterialIcon name="table_restaurant" className="text-sm" />
                  <span>Pilih Meja Secara Manual</span>
                </Button>
              </div>
            )}
          </Card>
        </section>
      </div>
    </div>
  );
}
