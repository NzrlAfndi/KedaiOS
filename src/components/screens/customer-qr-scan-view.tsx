"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import jsQR from "jsqr";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { MaterialIcon } from "@/components/material-icon";

interface CustomerQrScanViewProps {
  errorMessage?: string | null;
}

type CameraStatus = "idle" | "starting" | "scanning" | "error";

function extractTableQr(raw: string): { tableNum: string; token: string } | null {
  const text = raw.trim();
  if (!text) return null;
  try {
    const url = new URL(text, window.location.origin);
    const meja = url.searchParams.get("meja") ?? url.searchParams.get("table");
    const token = url.searchParams.get("qr");
    if (!meja || !token) return null;
    const digits = meja.replace(/[^\d]/g, "");
    if (!digits) return null;
    return { tableNum: digits.padStart(2, "0"), token: token.trim() };
  } catch {
    return null;
  }
}

export function CustomerQrScanView({ errorMessage }: CustomerQrScanViewProps) {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastFrameAtRef = useRef(0);
  const lastInvalidRef = useRef<{ text: string; at: number } | null>(null);

  const [status, setStatus] = useState<CameraStatus>("idle");
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [invalidQr, setInvalidQr] = useState<string | null>(null);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const startCamera = useCallback(async () => {
    setCameraError(null);
    setInvalidQr(null);
    lastInvalidRef.current = null;

    if (typeof window === "undefined") return;

    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus("error");
      setCameraError(
        window.isSecureContext === false
          ? "Kamera hanya bisa diakses lewat HTTPS (atau localhost). Buka aplikasi dengan alamat https:// agar fitur scan QR aktif."
          : "Browser ini tidak mendukung akses kamera. Gunakan kamera bawaan HP untuk memindai QR meja."
      );
      return;
    }

    setStatus("starting");
    stopCamera();

    let stream: MediaStream;
    try {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
      }
    } catch {
      setStatus("error");
      setCameraError(
        "Tidak bisa mengakses kamera. Izinkan akses kamera di browser, lalu tekan tombol coba lagi."
      );
      return;
    }

    streamRef.current = stream;
    const video = videoRef.current;
    if (!video) {
      stopCamera();
      return;
    }

    video.srcObject = stream;
    try {
      await video.play();
    } catch {
      // Sebagian browser butuh interaksi; video tetap diputar saat frame tersedia
    }
    setStatus("scanning");
    lastFrameAtRef.current = 0;

    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });

    const tick = (now: number) => {
      if (!streamRef.current) return;
      const currentVideo = videoRef.current;

      if (
        ctx &&
        currentVideo &&
        currentVideo.readyState >= 2 &&
        now - lastFrameAtRef.current >= 120
      ) {
        lastFrameAtRef.current = now;
        const vw = currentVideo.videoWidth;
        const vh = currentVideo.videoHeight;

        if (vw > 0 && vh > 0) {
          const scale = Math.min(1, 640 / Math.max(vw, vh));
          const width = Math.max(1, Math.round(vw * scale));
          const height = Math.max(1, Math.round(vh * scale));
          canvas.width = width;
          canvas.height = height;
          ctx.drawImage(currentVideo, 0, 0, width, height);

          const imageData = ctx.getImageData(0, 0, width, height);
          const result = jsQR(imageData.data, width, height, {
            inversionAttempts: "dontInvert",
          });

          if (result?.data) {
            const parsed = extractTableQr(result.data);
            if (parsed) {
              stopCamera();
              setStatus("idle");
              router.replace(
                `/pelanggan/menu?meja=${encodeURIComponent(
                  parsed.tableNum
                )}&qr=${encodeURIComponent(parsed.token)}`
              );
              return;
            }

            const prev = lastInvalidRef.current;
            if (
              !prev ||
              prev.text !== result.data ||
              Date.now() - prev.at > 3000
            ) {
              lastInvalidRef.current = { text: result.data, at: Date.now() };
              setInvalidQr(
                "QR terbaca, tapi bukan QR meja KedaiOS. Pastikan memindai stiker QR yang tertempel di meja Anda."
              );
            }
          }
        }
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
  }, [router, stopCamera]);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) void startCamera();
    });
    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [startCamera, stopCamera]);

  const displayError = cameraError || invalidQr || errorMessage;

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

        {displayError && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-xl border border-error/20 bg-error-container/25 p-3 text-left text-[11px] font-semibold text-error"
          >
            <MaterialIcon name="error" className="mt-0.5 shrink-0 text-sm" />
            <span>{displayError}</span>
          </div>
        )}

        <div className="relative mx-auto mt-6 flex aspect-square w-full max-w-[260px] flex-col items-center justify-center overflow-hidden rounded-3xl border border-warm-border bg-on-surface/[0.04] p-5 shadow-inner">
          <video
            ref={videoRef}
            playsInline
            muted
            autoPlay
            aria-label="Pratinjau kamera untuk scan QR"
            className={cn(
              "absolute inset-0 h-full w-full object-cover",
              status === "scanning" ? "opacity-100" : "opacity-0"
            )}
          />

          {status !== "scanning" && (
            <div className="relative z-10 flex flex-col items-center gap-2 text-on-surface-variant">
              <MaterialIcon
                name={status === "starting" ? "sync" : "qr_code_2"}
                className={cn(
                  "text-6xl text-on-surface/70",
                  status === "starting" && "animate-spin text-3xl"
                )}
              />
              <span className="text-xs font-bold text-on-surface">
                {status === "starting"
                  ? "Membuka kamera..."
                  : status === "error"
                  ? "Kamera belum aktif"
                  : "Menyiapkan kamera..."}
              </span>
            </div>
          )}

          <span className="pointer-events-none absolute top-3 left-3 z-10 h-6 w-6 rounded-tl-xl border-t-[3px] border-l-[3px] border-primary" />
          <span className="pointer-events-none absolute top-3 right-3 z-10 h-6 w-6 rounded-tr-xl border-t-[3px] border-r-[3px] border-primary" />
          <span className="pointer-events-none absolute bottom-3 left-3 z-10 h-6 w-6 rounded-bl-xl border-b-[3px] border-l-[3px] border-primary" />
          <span className="pointer-events-none absolute bottom-3 right-3 z-10 h-6 w-6 rounded-br-xl border-b-[3px] border-r-[3px] border-primary" />

          {status === "scanning" && (
            <div className="pointer-events-none absolute inset-x-4 top-4 bottom-4 z-10 overflow-hidden">
              <div className="h-[calc(100%-2px)] w-full animate-qr-scan-line">
                <div className="h-0.5 w-full rounded-full bg-gradient-to-r from-transparent via-primary to-transparent shadow-[0_0_8px_rgba(180,29,18,0.65)]" />
              </div>
            </div>
          )}
        </div>

        {status === "error" && (
          <Button
            type="button"
            onClick={() => void startCamera()}
            className="mt-4 h-10 w-full gap-1.5 rounded-xl bg-primary text-xs font-bold text-on-primary hover:bg-primary-container"
          >
            <MaterialIcon name="photo_camera" className="text-base" />
            <span>Coba Aktifkan Kamera Lagi</span>
          </Button>
        )}

        <p className="mt-5 text-[11px] leading-relaxed text-on-surface-variant">
          Tidak bisa scan? Minta bantuan kasir untuk memindai atau mencetak
          ulang QR meja.
        </p>
      </Card>
    </div>
  );
}
