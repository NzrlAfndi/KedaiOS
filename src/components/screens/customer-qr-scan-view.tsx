"use client";

import { Card } from "@/components/ui/card";
import { MaterialIcon } from "@/components/material-icon";

interface CustomerQrScanViewProps {
  errorMessage?: string | null;
}

export function CustomerQrScanView({ errorMessage }: CustomerQrScanViewProps) {
  return (
    <div className="bg-culinary-backdrop flex min-h-[calc(100vh-8.5rem)] w-full items-center justify-center px-4 py-8">
      <Card className="w-full max-w-md rounded-3xl border border-warm-border/90 bg-surface-container-lowest p-6 text-center shadow-warm-md sm:p-8">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-primary/15 bg-primary/10 text-primary">
          <MaterialIcon name="qr_code_scanner" className="text-3xl" />
        </div>

        <h1 className="mt-4 text-lg font-extrabold tracking-tight text-on-surface sm:text-xl">
          Pindai QR di Meja Anda
        </h1>
        <p className="mx-auto mt-1.5 max-w-xs text-xs leading-relaxed text-on-surface-variant sm:text-sm">
          Arahkan kamera HP ke stiker QR yang tertempel di meja untuk membuka
          menu dan memesan.
        </p>

        {errorMessage && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-xl border border-error/20 bg-error-container/25 p-3 text-left text-[11px] font-semibold text-error"
          >
            <MaterialIcon name="error" className="mt-0.5 shrink-0 text-sm" />
            <span>{errorMessage}</span>
          </div>
        )}

        <div className="relative mx-auto mt-6 flex aspect-square w-full max-w-[230px] flex-col items-center justify-center overflow-hidden rounded-3xl border border-warm-border bg-on-surface/[0.04] p-5 shadow-inner">
          <span className="absolute top-3 left-3 h-6 w-6 rounded-tl-xl border-t-[3px] border-l-[3px] border-primary" />
          <span className="absolute top-3 right-3 h-6 w-6 rounded-tr-xl border-t-[3px] border-r-[3px] border-primary" />
          <span className="absolute bottom-3 left-3 h-6 w-6 rounded-bl-xl border-b-[3px] border-l-[3px] border-primary" />
          <span className="absolute bottom-3 right-3 h-6 w-6 rounded-br-xl border-b-[3px] border-r-[3px] border-primary" />

          <div className="pointer-events-none absolute inset-x-4 top-4 bottom-4 overflow-hidden">
            <div className="h-[calc(100%-2px)] w-full animate-qr-scan-line">
              <div className="h-0.5 w-full rounded-full bg-gradient-to-r from-transparent via-primary to-transparent shadow-[0_0_8px_rgba(180,29,18,0.65)]" />
            </div>
          </div>

          <div className="relative z-10 flex flex-col items-center gap-2 text-on-surface-variant">
            <MaterialIcon name="qr_code_2" className="text-6xl text-on-surface/70" />
            <span className="text-xs font-bold text-on-surface">
              Menunggu Scan QR
            </span>
          </div>
        </div>

        <p className="mt-5 text-[11px] leading-relaxed text-on-surface-variant">
          Tidak bisa scan? Minta bantuan kasir untuk memindai atau mencetak
          ulang QR meja.
        </p>
      </Card>
    </div>
  );
}
