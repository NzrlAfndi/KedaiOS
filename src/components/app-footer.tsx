"use client";

export function AppFooter() {
  return (
    <footer className="fixed bottom-0 left-0 right-0 z-40 border-t border-warm-border bg-cream-sand/95 backdrop-blur-md py-1.5 px-3 sm:px-4 shadow-xs">
      <div className="flex w-full items-center justify-between gap-2 text-[11px] sm:text-xs text-on-surface-variant sm:px-2 xl:px-margin-lg">
        <div className="flex items-center gap-2 truncate">
          <span className="truncate font-medium">
            © 2026 Kedai Makan Qiu-Qiu
          </span>
        </div>
      </div>
    </footer>
  );
}
