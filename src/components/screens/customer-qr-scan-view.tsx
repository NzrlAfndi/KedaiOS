"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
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

export function CustomerQrScanView({ onTableSelected }: CustomerQrScanViewProps) {
  const [tables, setTables] = useState<RestaurantTable[]>([]);
  const [loading, setLoading] = useState(true);
  const [inputTableNum, setInputTableNum] = useState("");
  const [scanSuccessTable, setScanSuccessTable] = useState<string | null>(null);

  const loadTables = useCallback(async () => {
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

  function handleSubmitManual(e: React.FormEvent) {
    e.preventDefault();
    if (!inputTableNum.trim()) return;
    handleSelectTable(inputTableNum.trim());
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col items-center px-4 py-6 sm:py-10">
      {/* Brand Header */}
      <div className="flex flex-col items-center text-center">
        <div className="relative mb-3 h-14 w-14 overflow-hidden rounded-xl border border-warm-border shadow-warm-sm">
          <Image
            src="/images/logo-qiu-qiu.jpg"
            alt="Kedai Makan Qiu-Qiu"
            fill
            className="object-cover"
            priority
          />
        </div>
        <h1 className="text-xl font-extrabold tracking-tight text-on-surface sm:text-2xl">
          Selamat Datang di Kedai Makan Qiu-Qiu
        </h1>
        <p className="mt-1 max-w-md text-xs sm:text-sm text-on-surface-variant">
          Silakan pindai kode QR di meja Anda atau masukkan nomor meja untuk
          melihat menu dan memesan langsung.
        </p>
      </div>

      {/* Main Scanner Box */}
      <Card className="mt-6 w-full overflow-hidden border border-warm-border bg-surface-container-lowest p-5 sm:p-6 shadow-warm-md">
        <div className="flex flex-col items-center">
          {/* Viewfinder */}
          <div className="relative flex aspect-square w-full max-w-[240px] flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-primary/40 bg-on-surface/5 p-4 shadow-inner">
            {/* Viewfinder Corner Accents */}
            <span className="absolute top-2 left-2 h-5 w-5 border-t-4 border-l-4 border-primary rounded-tl-md" />
            <span className="absolute top-2 right-2 h-5 w-5 border-t-4 border-r-4 border-primary rounded-tr-md" />
            <span className="absolute bottom-2 left-2 h-5 w-5 border-b-4 border-l-4 border-primary rounded-bl-md" />
            <span className="absolute bottom-2 right-2 h-5 w-5 border-b-4 border-r-4 border-primary rounded-br-md" />

            {scanSuccessTable ? (
              <div className="flex flex-col items-center text-center text-tertiary">
                <MaterialIcon name="check_circle" filled className="text-5xl" />
                <span className="mt-2 text-sm font-bold">
                  Meja {scanSuccessTable} Terverifikasi!
                </span>
                <span className="text-[11px] text-on-surface-variant">
                  Membuka daftar menu...
                </span>
              </div>
            ) : (
              <div className="flex flex-col items-center text-center text-on-surface-variant">
                <MaterialIcon name="qr_code_2" className="text-5xl opacity-60" />
                <span className="mt-2 text-xs font-medium text-on-surface">
                  Pindai QR Stand Meja
                </span>
                <span className="mt-1 max-w-[170px] text-[10px] leading-relaxed">
                  Arahkan kamera ponsel Anda ke stiker / stand QR di meja.
                </span>
              </div>
            )}
          </div>

          <div className="mt-4 flex flex-col items-center gap-2 w-full max-w-xs">
            <Button
              type="button"
              onClick={loadTables}
              disabled={loading || !!scanSuccessTable}
              className="h-10 w-full gap-2 bg-primary text-xs font-bold text-on-primary hover:bg-primary-container shadow-warm-sm"
            >
              <MaterialIcon
                name={loading ? "sync" : "refresh"}
                className={`text-base ${loading ? "animate-spin" : ""}`}
              />
              <span>{loading ? "Memuat Meja..." : "Muat Ulang Daftar Meja"}</span>
            </Button>
            <p className="text-[11px] text-on-surface-variant/70 text-center">
              Jika kamera tidak tersedia, pilih nomor meja secara manual di
              bawah.
            </p>
          </div>
        </div>

        {/* Divider */}
        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-warm-border" />
          <span className="text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">
            Atau Pilih Meja Anda
          </span>
          <div className="h-px flex-1 bg-warm-border" />
        </div>

        {/* Manual Table Number Input */}
        <form onSubmit={handleSubmitManual} className="flex gap-2">
          <div className="relative flex-1">
            <MaterialIcon
              name="tag"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-on-surface-variant"
            />
            <Input
              type="text"
              value={inputTableNum}
              onChange={(e) => setInputTableNum(e.target.value)}
              placeholder="Ketik nomor meja (mis. 08)"
              className="h-10 pl-9 text-xs bg-surface-container-lowest"
            />
          </div>
          <Button
            type="submit"
            disabled={!inputTableNum.trim() || !!scanSuccessTable}
            className="h-10 px-4 text-xs font-semibold bg-on-surface text-surface-container-lowest hover:bg-on-surface/90"
          >
            Masuk
          </Button>
        </form>

        {/* Quick Table Selection Grid */}
        <div className="mt-4">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="font-semibold text-on-surface">
              Pilih Cepat Meja di Qiu-Qiu:
            </span>
            <span className="text-[11px] text-on-surface-variant">
              {tables.length} Meja Terdaftar
            </span>
          </div>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
            {loading ? (
              <div className="col-span-full py-2 text-center text-xs text-on-surface-variant">
                Memuat daftar meja dari database...
              </div>
            ) : tables.length === 0 ? (
              <div className="col-span-full py-2 text-center text-xs text-on-surface-variant">
                Belum ada meja yang ditambahkan. Silakan ketik nomor meja secara
                manual di atas atau hubungi kasir.
              </div>
            ) : (
              tables.map((t) => {
                const isAvailable =
                  t.status === "available" || t.status === "ready";
                return (
                  <button
                    key={t.code}
                    type="button"
                    onClick={() => handleSelectTable(t.tableNum)}
                    className="flex flex-col items-center justify-center rounded-lg border border-warm-border bg-cream-sand/50 p-2 text-center transition-all hover:border-primary hover:bg-cream-sand hover:shadow-warm-sm active:scale-95"
                  >
                    <span className="text-xs font-bold text-on-surface">
                      Meja {t.tableNum}
                    </span>
                    <Badge
                      variant={isAvailable ? "herb" : "terracotta"}
                      className="mt-1 px-1 py-0 text-[9px] font-medium"
                    >
                      {t.capacityLabel || `${t.capacity}K`}
                    </Badge>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </Card>

      {/* Helpful Hint */}
      <div className="mt-5 flex items-center gap-2 rounded-lg bg-cream-sand px-3 py-2 text-xs text-on-surface-variant">
        <MaterialIcon name="info" className="text-base text-primary" />
        <span>
          Jika QR di meja Anda rusak atau tidak terbaca, silakan hubungi kasir
          atau pelayan.
        </span>
      </div>
    </div>
  );
}
