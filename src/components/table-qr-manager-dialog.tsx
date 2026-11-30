"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { MaterialIcon } from "@/components/material-icon";
import {
  createTable,
  deleteTable,
  fetchTables,
  generateTableQr,
  type RestaurantTable,
} from "@/data/table-store";

interface TableQrManagerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function TableQrManagerDialog({
  open,
  onOpenChange,
}: TableQrManagerDialogProps) {
  const [tables, setTables] = useState<RestaurantTable[]>([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [deletingCode, setDeletingCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [qrCache, setQrCache] = useState<Record<string, string>>({});
  const [newTableNum, setNewTableNum] = useState("");
  const [newCapacity, setNewCapacity] = useState("4");
  const [confirmDeleteCode, setConfirmDeleteCode] = useState<string | null>(null);
  const [previewTable, setPreviewTable] = useState<RestaurantTable | null>(null);
  const [previewQr, setPreviewQr] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);

  const loadTables = useCallback(async () => {
    setLoading(true);
    const data = await fetchTables();
    setTables(data);
    setLoading(false);
  }, []);

  // Load tables from database whenever the dialog opens
  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    async function load() {
      const data = await fetchTables();
      if (cancelled) return;
      setTables(data);
      setLoading(false);
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [open]);

  // Generate QR codes for tables that do not have one cached yet
  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    async function loadQrs() {
      const origin = typeof window !== "undefined" ? window.location.origin : "";
      const results: Record<string, string> = {};
      for (const t of tables) {
        if (!qrCache[t.tableNum]) {
          try {
            const qr = await generateTableQr(t.tableNum, origin);
            results[t.tableNum] = qr;
          } catch (e) {
            console.error(e);
          }
        }
      }
      if (!cancelled && Object.keys(results).length > 0) {
        setQrCache((prev) => ({ ...prev, ...results }));
      }
    }

    loadQrs();
    return () => {
      cancelled = true;
    };
  }, [tables, open, qrCache]);

  async function handleAddTable(e: React.FormEvent) {
    e.preventDefault();
    if (adding) return;
    setAdding(true);
    setError(null);

    const cap = parseInt(newCapacity, 10) || 4;
    const created = await createTable(
      newTableNum || String(tables.length + 1),
      cap
    );

    if (!created) {
      setAdding(false);
      setError("Gagal menambah meja. Pastikan database PostgreSQL aktif.");
      return;
    }

    setNewTableNum("");
    setNewCapacity("4");
    await loadTables();

    // Pre-cache newly added table's QR
    try {
      const qr = await generateTableQr(created.tableNum);
      setQrCache((prev) => ({ ...prev, [created.tableNum]: qr }));
    } catch (err) {
      console.error(err);
    }
    setAdding(false);
  }

  async function handleDeleteTable(code: string) {
    setDeletingCode(code);
    setError(null);
    const success = await deleteTable(code);
    setDeletingCode(null);
    setConfirmDeleteCode(null);

    if (!success) {
      setError("Gagal menghapus meja. Coba lagi.");
      return;
    }

    setTables((prev) => prev.filter((t) => t.code !== code));
  }

  async function openPrintPreview(t: RestaurantTable) {
    setPreviewTable(t);
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    let qr = qrCache[t.tableNum];
    if (!qr) {
      qr = await generateTableQr(t.tableNum, origin);
      setQrCache((prev) => ({ ...prev, [t.tableNum]: qr }));
    }
    setPreviewQr(qr);
  }

  function handleCopyUrl(tableNum: string) {
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const url = `${origin}/pelanggan/menu?meja=${encodeURIComponent(tableNum)}`;
    navigator.clipboard.writeText(url);
    setCopiedUrl(tableNum);
    setTimeout(() => setCopiedUrl(null), 2000);
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="flex max-h-[90vh] w-full max-w-3xl flex-col gap-0 overflow-hidden p-0 sm:max-h-[85vh]">
          {/* Header */}
          <DialogHeader className="shrink-0 border-b border-warm-border bg-cream-sand px-5 py-4 pr-12">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <DialogTitle className="flex items-center gap-2 text-base font-bold text-on-surface sm:text-lg">
                  <MaterialIcon name="qr_code_2" className="text-xl text-primary" />
                  Kelola Meja & QR Code Pelanggan
                </DialogTitle>
                <DialogDescription className="mt-0.5 text-xs text-on-surface-variant">
                  Setiap meja memiliki kode QR unik. Pelanggan wajib memindai QR
                  untuk memilih menu.
                </DialogDescription>
              </div>
              <Badge variant="herbSolid" className="shrink-0 text-xs">
                {tables.length} Meja Terdaftar
              </Badge>
            </div>
          </DialogHeader>

          <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4 sm:p-5">
            {/* Quick Add Form */}
            <form
              onSubmit={handleAddTable}
              className="flex flex-col gap-3 rounded-xl border border-warm-border bg-cream-sand/60 p-3 sm:flex-row sm:items-end sm:p-4"
            >
              <div className="min-w-0 flex-1">
                <Label
                  htmlFor="new-table-num"
                  className="text-xs font-semibold text-on-surface"
                >
                  Nomor Meja Baru
                </Label>
                <div className="relative mt-1">
                  <MaterialIcon
                    name="tag"
                    className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-sm text-on-surface-variant"
                  />
                  <Input
                    id="new-table-num"
                    value={newTableNum}
                    onChange={(e) => setNewTableNum(e.target.value)}
                    placeholder={`Mis. ${String(tables.length + 1).padStart(2, "0")}`}
                    className="h-9 bg-surface-container-lowest pl-8 text-xs"
                  />
                </div>
              </div>

              <div className="w-full sm:w-28">
                <Label
                  htmlFor="new-capacity"
                  className="text-xs font-semibold text-on-surface"
                >
                  Kapasitas (Orang)
                </Label>
                <Input
                  id="new-capacity"
                  type="number"
                  min="1"
                  max="20"
                  value={newCapacity}
                  onChange={(e) => setNewCapacity(e.target.value)}
                  className="mt-1 h-9 bg-surface-container-lowest text-xs"
                />
              </div>

              <Button
                type="submit"
                size="sm"
                disabled={adding}
                className="h-9 shrink-0 gap-1.5 bg-primary text-xs font-semibold text-on-primary hover:bg-primary-container disabled:cursor-not-allowed disabled:opacity-60"
              >
                <MaterialIcon
                  name={adding ? "sync" : "add"}
                  className={`text-base ${adding ? "animate-spin" : ""}`}
                />
                <span>{adding ? "Menyimpan..." : "Tambah Meja & Buat QR"}</span>
              </Button>
            </form>

            {error && (
              <div className="flex items-center gap-1.5 rounded-lg bg-error-container/40 px-3 py-2 text-xs font-medium text-error">
                <MaterialIcon name="error" className="text-sm" />
                <span>{error}</span>
              </div>
            )}

            {/* Tables Grid */}
            {loading ? (
              <div className="flex flex-col items-center justify-center gap-2 py-10 text-center text-on-surface-variant">
                <MaterialIcon name="sync" className="animate-spin text-2xl" />
                <span className="text-xs">Memuat meja dari database...</span>
              </div>
            ) : tables.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-warm-border bg-surface-container-lowest py-10 text-center text-on-surface-variant">
                <MaterialIcon name="table_restaurant" className="text-3xl opacity-40" />
                <span className="text-xs font-semibold">
                  Belum ada meja yang ditambahkan
                </span>
                <span className="max-w-xs text-[11px]">
                  Tambahkan meja pertama melalui formulir di atas untuk membuat
                  QR pelanggan.
                </span>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {tables.map((table) => {
                  const qrImage = qrCache[table.tableNum];
                  const isSelected = confirmDeleteCode === table.code;

                  return (
                    <div
                      key={table.code}
                      className="flex flex-col gap-2.5 rounded-xl border border-warm-border bg-surface-container-lowest p-3 transition-all hover:border-primary/50 hover:shadow-warm-sm"
                    >
                      <div className="flex items-start gap-3">
                        {/* QR Thumbnail */}
                        <div
                          onClick={() => openPrintPreview(table)}
                          className="relative flex h-16 w-16 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-warm-border bg-parchment-white p-1 hover:border-primary"
                          title="Klik untuk perbesar & cetak QR"
                        >
                          {qrImage ? (
                            <Image
                              src={qrImage}
                              alt={`QR Meja ${table.tableNum}`}
                              width={64}
                              height={64}
                              className="h-full w-full object-contain"
                            />
                          ) : (
                            <MaterialIcon
                              name="qr_code_2"
                              className="animate-pulse text-2xl text-on-surface-variant/40"
                            />
                          )}
                          <span className="sr-only">
                            Perbesar QR Meja {table.tableNum}
                          </span>
                        </div>

                        {/* Table Info */}
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center justify-between gap-1">
                            <span className="text-sm font-bold text-on-surface">
                              Meja {table.tableNum}
                            </span>
                            <Badge
                              variant={
                                table.status === "available"
                                  ? "herb"
                                  : table.status === "ready"
                                  ? "herbSolid"
                                  : "terracotta"
                              }
                              className="px-1.5 py-0 text-[10px] font-bold uppercase"
                            >
                              {table.subLabel || table.status}
                            </Badge>
                          </div>
                          <p className="mt-0.5 text-xs text-on-surface-variant">
                            Kode: {table.code} • Kapasitas {table.capacity} Kursi
                          </p>
                          <p className="mt-1 truncate font-mono text-[10px] text-on-surface-variant/70">
                            /pelanggan/menu?meja={table.tableNum}
                          </p>
                        </div>
                      </div>

                      {/* Action Buttons */}
                      <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-warm-border/60 pt-2 text-xs">
                        {isSelected ? (
                          <div className="flex w-full items-center justify-end gap-1.5">
                            <span className="mr-auto text-[11px] font-semibold text-error">
                              Hapus meja ini?
                            </span>
                            <Button
                              type="button"
                              size="sm"
                              variant="destructive"
                              disabled={deletingCode === table.code}
                              onClick={() => handleDeleteTable(table.code)}
                              className="h-7 px-2 text-[10px] font-bold"
                            >
                              {deletingCode === table.code ? "Menghapus..." : "Hapus"}
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() => setConfirmDeleteCode(null)}
                              className="h-7 px-2 text-[10px]"
                            >
                              Batal
                            </Button>
                          </div>
                        ) : (
                          <>
                            <div className="flex min-w-0 items-center gap-1">
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => openPrintPreview(table)}
                                className="h-7 px-2 text-[11px] font-medium text-primary hover:bg-cream-sand"
                              >
                                <MaterialIcon name="print" className="mr-1 text-xs" />
                                Cetak QR
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => handleCopyUrl(table.tableNum)}
                                className="h-7 px-2 text-[11px] font-medium text-on-surface-variant hover:bg-cream-sand"
                              >
                                <MaterialIcon
                                  name={
                                    copiedUrl === table.tableNum
                                      ? "check"
                                      : "content_copy"
                                  }
                                  className="mr-1 text-xs"
                                />
                                {copiedUrl === table.tableNum
                                  ? "Tersalin!"
                                  : "Salin Link"}
                              </Button>
                            </div>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => setConfirmDeleteCode(table.code)}
                              className="h-7 w-7 shrink-0 p-0 text-on-surface-variant/60 hover:bg-error-container/20 hover:text-error"
                              title="Hapus Meja"
                            >
                              <MaterialIcon name="delete" className="text-sm" />
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <DialogFooter className="mx-0 mb-0 shrink-0 rounded-b-xl border-t border-warm-border bg-cream-sand/50 px-5 py-3 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
              className="text-xs"
            >
              Tutup
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Printable QR Code Modal */}
      {previewTable && (
        <Dialog
          open={!!previewTable}
          onOpenChange={(next) => !next && setPreviewTable(null)}
        >
          <DialogContent className="max-w-sm gap-0 p-0">
            <div
              id="printable-qr-stand"
              className="flex flex-col items-center rounded-t-xl bg-parchment-white p-6 text-center text-on-surface shadow-md"
            >
              <div className="flex items-center gap-2">
                <Image
                  src="/images/logo-qiu-qiu.jpg"
                  alt="Logo Qiu-Qiu"
                  width={28}
                  height={28}
                  className="rounded object-contain"
                />
                <span className="text-base font-bold tracking-tight text-primary">
                  Kedai Makan Qiu-Qiu
                </span>
              </div>

              <div className="mt-4 rounded-lg bg-primary/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-primary">
                Dine-In • Meja Nomor
              </div>

              <div className="mt-2 text-4xl font-extrabold tracking-tight text-on-surface">
                {previewTable.tableNum}
              </div>

              {/* QR Container */}
              <div className="my-4 rounded-xl border-2 border-primary/20 bg-white p-3 shadow-warm-sm">
                {previewQr && (
                  <Image
                    src={previewQr}
                    alt={`QR Code Meja ${previewTable.tableNum}`}
                    width={200}
                    height={200}
                    className="h-48 w-48 object-contain"
                  />
                )}
              </div>

              <p className="text-xs font-semibold text-on-surface">
                Pindai QR ini dengan kamera HP Anda
              </p>
              <p className="mt-0.5 text-[11px] text-on-surface-variant">
                Pilih menu dan pesan langsung tanpa perlu antre di kasir.
              </p>
              <p className="mt-2 font-mono text-[9px] text-on-surface-variant/60">
                Meja {previewTable.tableNum} ({previewTable.code})
              </p>
            </div>

            <DialogFooter className="mx-0 mb-0 flex items-center justify-between rounded-b-xl border-t border-warm-border bg-cream-sand px-4 py-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setPreviewTable(null)}
                className="text-xs"
              >
                Tutup
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  window.print();
                }}
                className="gap-1 bg-primary text-xs text-on-primary hover:bg-primary-container"
              >
                <MaterialIcon name="print" className="text-xs" />
                <span>Cetak Stand Meja</span>
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
