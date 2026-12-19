"use client";

export function AppFooter() {
  return (
    <footer className="mt-auto w-full border-t border-warm-border/80 bg-cream-sand/90 py-2.5 px-3 sm:px-5 xl:px-margin-lg">
      <div className="flex w-full flex-col items-center justify-between gap-1 text-[11px] sm:flex-row sm:gap-2 sm:text-xs text-on-surface-variant">
        <div className="flex items-center gap-2 truncate">
          <span className="truncate font-semibold text-on-surface/80">
            © 2026 Kedai Makan Qiu-Qiu
          </span>
        </div>
        <div className="flex items-center gap-1.5 text-[10px] sm:text-[11px] text-on-surface-variant/85">
          <span className="h-1.5 w-1.5 rounded-full bg-tertiary" />
          <span className="truncate">Sistem E-Menu &amp; Antrean Real-Time</span>
        </div>
      </div>
    </footer>
  );
}
