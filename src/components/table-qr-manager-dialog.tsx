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
  buildTableCustomerUrl,
  createTable,
  deleteTable,
  fetchTables,
  generateTableQr,
  rotateTableQr,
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
  const [rotatingCode, setRotatingCode] = useState<string | null>(null);
  const [confirmRotateCode, setConfirmRotateCode] = useState<string | null>(null);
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
        if (!qrCache[t.tableNum] && t.qrToken) {
          try {
            const qr = await generateTableQr(t.tableNum, t.qrToken, origin);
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
      if (created.qrToken) {
        const qr = await generateTableQr(created.tableNum, created.qrToken);
        setQrCache((prev) => ({ ...prev, [created.tableNum]: qr }));
      }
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
    if (!t.qrToken) {
      setError("Token QR meja belum tersedia. Muat ulang dialog lalu coba lagi.");
      return;
    }
    setPreviewTable(t);
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    let qr = qrCache[t.tableNum];
    if (!qr) {
      qr = await generateTableQr(t.tableNum, t.qrToken, origin);
      setQrCache((prev) => ({ ...prev, [t.tableNum]: qr }));
    }
    setPreviewQr(qr);
  }

  async function handleRotateQr(code: string) {
    setRotatingCode(code);
    setError(null);
    const updated = await rotateTableQr(code);
    setRotatingCode(null);
    setConfirmRotateCode(null);

    if (!updated || !updated.qrToken) {
      setError("Gagal mereset QR meja. Coba lagi.");
      return;
    }

    setTables((prev) => prev.map((t) => (t.code === code ? updated : t)));
    setQrCache((prev) => {
      const next = { ...prev };
      delete next[updated.tableNum];
      return next;
    });
    if (previewTable?.code === code) setPreviewTable(null);
  }

  function handleCopyUrl(table: RestaurantTable) {
    if (!table.qrToken) return;
    const url = buildTableCustomerUrl(table.tableNum, table.qrToken);
    navigator.clipboard.writeText(url);
    setCopiedUrl(table.tableNum);
    setTimeout(() => setCopiedUrl(null), 2000);
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="flex max-h-[calc(100dvh-1.5rem)] w-[calc(100vw-1.5rem)] max-w-5xl flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:max-h-[88dvh] sm:w-[calc(100vw-3rem)] sm:max-w-5xl">
          {/* Header */}
          <DialogHeader className="shrink-0 gap-0 border-b border-warm-border bg-cream-sand px-4 py-4 pr-14 sm:px-6 sm:py-5 sm:pr-16">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
              <div className="min-w-0 space-y-1">
                <DialogTitle className="flex items-center gap-2 text-base font-bold leading-tight text-on-surface sm:text-lg">
                  <MaterialIcon name="qr_code_2" className="shrink-0 text-xl text-primary" />
                  <span>Kelola Meja &amp; QR Code Pelanggan</span>
                </DialogTitle>
                <DialogDescription className="text-xs leading-relaxed text-on-surface-variant sm:text-sm">
                  Setiap meja memiliki QR unik dengan token rahasia. Pelanggan
                  wajib memindai QR untuk membuka menu.
                </DialogDescription>
              </div>
              <Badge
                variant="herbSolid"
                className="w-fit shrink-0 self-start whitespace-nowrap px-2.5 py-1 text-xs"
              >
                {tables.length} Meja Terdaftar
              </Badge>
            </div>
          </DialogHeader>

          <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-x-hidden overflow-y-auto overscroll-contain p-4 sm:gap-5 sm:p-6">
            {/* Quick Add Form */}
            <form
              onSubmit={handleAddTable}
              className="grid shrink-0 grid-cols-1 gap-3 rounded-2xl border border-warm-border bg-cream-sand/60 p-4 sm:grid-cols-[minmax(0,1fr)_9.5rem_auto] sm:items-end sm:gap-3"
            >
              <div className="min-w-0">
                <Label
                  htmlFor="new-table-num"
                  className="text-xs font-semibold text-on-surface sm:text-sm"
                >
                  Nomor Meja Baru
                </Label>
                <div className="relative mt-1.5">
                  <MaterialIcon
                    name="tag"
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-base text-on-surface-variant"
                  />
                  <Input
                    id="new-table-num"
                    value={newTableNum}
                    onChange={(e) => setNewTableNum(e.target.value)}
                    placeholder={`Mis. ${String(tables.length + 1).padStart(2, "0")}`}
                    className="h-10 bg-surface-container-lowest pl-9 text-sm"
                  />
                </div>
              </div>

              <div className="min-w-0">
                <Label
                  htmlFor="new-capacity"
                  className="text-xs font-semibold text-on-surface sm:text-sm"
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
                  className="mt-1.5 h-10 bg-surface-container-lowest text-sm"
                />
              </div>

              <Button
                type="submit"
                disabled={adding}
                className="h-10 w-full shrink-0 gap-1.5 rounded-xl bg-primary px-4 text-xs font-bold text-on-primary hover:bg-primary-container disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto sm:text-sm"
              >
                <MaterialIcon
                  name={adding ? "sync" : "add"}
                  className={`text-base ${adding ? "animate-spin" : ""}`}
                />
                <span className="whitespace-nowrap">
                  {adding ? "Menyimpan..." : "Tambah Meja & Buat QR"}
                </span>
              </Button>
            </form>

            {error && (
              <div
                role="alert"
                className="flex shrink-0 items-start gap-2 rounded-xl border border-error/20 bg-error-container/40 px-3 py-2.5 text-xs font-medium leading-relaxed text-error"
              >
                <MaterialIcon name="error" className="mt-0.5 shrink-0 text-base" />
                <span className="min-w-0 break-words">{error}</span>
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
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {tables.map((table) => {
                  const qrImage = qrCache[table.tableNum];
                  const isSelected = confirmDeleteCode === table.code;

                  return (
                    <div
                      key={table.code}
                      className="flex min-w-0 flex-col gap-4 rounded-2xl border border-warm-border bg-surface-container-lowest p-4 transition-all hover:border-primary/50 hover:shadow-warm-sm"
                    >
                      <div className="flex items-start gap-4">
                        {/* QR Thumbnail */}
                        <button
                          type="button"
                          onClick={() => void openPrintPreview(table)}
                          className="relative flex h-24 w-24 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-xl border border-warm-border bg-parchment-white p-1.5 shadow-xs transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                          title="Klik untuk perbesar & cetak QR"
                        >
                          {qrImage ? (
                            <Image
                              src={qrImage}
                              alt={`QR Meja ${table.tableNum}`}
                              width={96}
                              height={96}
                              className="h-full w-full object-contain"
                            />
                          ) : (
                            <MaterialIcon
                              name="qr_code_2"
                              className="animate-pulse text-3xl text-on-surface-variant/40"
                            />
                          )}
                          <span className="sr-only">
                            Perbesar QR Meja {table.tableNum}
                          </span>
                        </button>

                        {/* Table Info */}
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-base font-bold leading-none text-on-surface">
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
                              className="px-2 py-0.5 text-[10px] font-bold uppercase"
                            >
                              {table.subLabel || table.status}
                            </Badge>
                          </div>
                          <p className="text-xs text-on-surface-variant sm:text-sm">
                            Kode {table.code} • Kapasitas {table.capacity} kursi
                          </p>
                          <p className="break-all rounded-lg bg-cream-sand/70 px-2.5 py-1.5 font-mono text-[11px] leading-snug text-on-surface-variant">
                            /pelanggan/menu?meja={table.tableNum}
                          </p>
                        </div>
                      </div>

                      {/* Action Buttons */}
                      <div className="mt-auto border-t border-warm-border/60 pt-3 text-xs">
                        {confirmRotateCode === table.code ? (
                          <div className="flex flex-col gap-3 rounded-xl border border-error/20 bg-error-container/20 p-3">
                            <p className="text-xs font-semibold leading-relaxed text-error">
                              Reset QR meja ini? Link dan QR lama langsung tidak
                              berlaku, lalu cetak ulang QR baru.
                            </p>
                            <div className="flex flex-wrap justify-end gap-2">
                              <Button
                                type="button"
                                variant="outline"
                                onClick={() => setConfirmRotateCode(null)}
                                className="h-9 px-3 text-xs font-semibold"
                              >
                                Batal
                              </Button>
                              <Button
                                type="button"
                                variant="destructive"
                                disabled={rotatingCode === table.code}
                                onClick={() => void handleRotateQr(table.code)}
                                className="h-9 px-3 text-xs font-bold"
                              >
                                {rotatingCode === table.code ? "Mereset..." : "Reset QR"}
                              </Button>
                            </div>
                          </div>
                        ) : isSelected ? (
                          <div className="flex flex-col gap-3 rounded-xl border border-error/20 bg-error-container/20 p-3">
                            <p className="text-xs font-semibold leading-relaxed text-error">
                              Hapus Meja {table.tableNum}? Tindakan ini tidak
                              dapat dibatalkan.
                            </p>
                            <div className="flex flex-wrap justify-end gap-2">
                              <Button
                                type="button"
                                variant="outline"
                                onClick={() => setConfirmDeleteCode(null)}
                                className="h-9 px-3 text-xs font-semibold"
                              >
                                Batal
                              </Button>
                              <Button
                                type="button"
                                variant="destructive"
                                disabled={deletingCode === table.code}
                                onClick={() => handleDeleteTable(table.code)}
                                className="h-9 px-3 text-xs font-bold"
                              >
                                {deletingCode === table.code ? "Menghapus..." : "Hapus"}
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-col gap-2">
                            <div className="grid grid-cols-2 gap-2">
                              <Button
                                type="button"
                                variant="outline"
                                onClick={() => void openPrintPreview(table)}
                                className="h-9 min-w-0 justify-center gap-1.5 rounded-xl border-warm-border bg-cream-sand/60 px-3 text-xs font-bold text-on-surface hover:bg-cream-sand"
                              >
                                <MaterialIcon name="print" className="shrink-0 text-base text-primary" />
                                <span className="truncate">Cetak QR</span>
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                disabled={!table.qrToken}
                                onClick={() => handleCopyUrl(table)}
                                className="h-9 min-w-0 justify-center gap-1.5 rounded-xl border-warm-border bg-cream-sand/60 px-3 text-xs font-bold text-on-surface hover:bg-cream-sand"
                              >
                                <MaterialIcon
                                  name={
                                    copiedUrl === table.tableNum
                                      ? "check"
                                      : "content_copy"
                                  }
                                  className="shrink-0 text-base text-primary"
                                />
                                <span className="truncate">
                                  {copiedUrl === table.tableNum
                                    ? "Tersalin!"
                                    : "Salin Link"}
                                </span>
                              </Button>
                            </div>
                            <div className="flex items-center justify-end gap-2">
                              <Button
                                type="button"
                                variant="ghost"
                                disabled={!table.qrToken}
                                onClick={() => setConfirmRotateCode(table.code)}
                                title="Reset QR (batalkan link QR lama)"
                                className="h-8 gap-1.5 rounded-lg px-2.5 text-[11px] font-semibold text-on-surface-variant hover:bg-cream-sand hover:text-primary"
                              >
                                <MaterialIcon name="restart_alt" className="text-sm" />
                                <span>Reset QR</span>
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                onClick={() => setConfirmDeleteCode(table.code)}
                                className="h-8 gap-1.5 rounded-lg px-2.5 text-[11px] font-semibold text-on-surface-variant/70 hover:bg-error-container/20 hover:text-error"
                              >
                                <MaterialIcon name="delete" className="text-sm" />
                                <span>Hapus</span>
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <DialogFooter className="mx-0 mb-0 shrink-0 rounded-b-xl border-t border-warm-border bg-cream-sand/50 px-4 py-3 sm:flex-row sm:justify-end sm:px-6">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="h-10 text-sm font-semibold sm:h-9"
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
          <DialogContent className="max-h-[calc(100dvh-1.5rem)] w-[calc(100vw-1.5rem)] max-w-sm gap-0 overflow-y-auto rounded-2xl p-0">
            <div
              id="printable-qr-stand"
              className="flex flex-col items-center rounded-t-2xl bg-parchment-white p-5 text-center text-on-surface shadow-md sm:p-6"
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
                    className="h-44 w-44 object-contain sm:h-48 sm:w-48"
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

            <DialogFooter className="mx-0 mb-0 flex shrink-0 flex-col-reverse items-stretch justify-between gap-2 rounded-b-2xl border-t border-warm-border bg-cream-sand px-4 py-3 sm:flex-row sm:items-center sm:px-5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setPreviewTable(null)}
                className="h-10 text-xs font-semibold sm:h-9"
              >
                Tutup
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  window.print();
                }}
                className="h-10 gap-1.5 bg-primary text-xs font-bold text-on-primary hover:bg-primary-container sm:h-9"
              >
                <MaterialIcon name="print" className="text-sm" />
                <span>Cetak Stand Meja</span>
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
