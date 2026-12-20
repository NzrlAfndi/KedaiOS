"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Menu } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { MaterialIcon } from "@/components/material-icon";
import { TableQrManagerDialog } from "@/components/table-qr-manager-dialog";
import {
  getStoredAuthUser,
  logoutStaff,
  getRoleDefaultPath,
  type AuthUser,
  type StaffRole,
} from "@/data/auth-store";
import { getActiveCustomerTable } from "@/data/table-store";
import { fetchActiveOrderByTable } from "@/data/order-store";

interface NavItem {
  label: string;
  href: string;
  matchPaths: string[];
  roles?: StaffRole[]; // If undefined, public (customer)
}

export function AppHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [tableQrOpen, setTableQrOpen] = useState(false);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [mounted, setMounted] = useState(false);
  const [hasActiveOrder, setHasActiveOrder] = useState(false);

  useEffect(() => {
    const syncStoredUser = () => {
      setAuthUser(getStoredAuthUser());
      setMounted(true);
    };
    const frameId = requestAnimationFrame(syncStoredUser);

    function onAuthChange(e: Event) {
      const custom = e as CustomEvent<AuthUser | null>;
      setAuthUser(custom.detail);
    }
    window.addEventListener("kedaios_auth_changed", onAuthChange);
    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener("kedaios_auth_changed", onAuthChange);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function checkActiveOrder() {
      const table = getActiveCustomerTable();
      if (!table) {
        if (!cancelled) setHasActiveOrder(false);
        return;
      }
      const order = await fetchActiveOrderByTable(table);
      if (!cancelled) setHasActiveOrder(!!order);
    }

    checkActiveOrder();
    window.addEventListener("kedaios_orders_changed", checkActiveOrder);
    window.addEventListener("kedaios_active_table_changed", checkActiveOrder);
    return () => {
      cancelled = true;
      window.removeEventListener("kedaios_orders_changed", checkActiveOrder);
      window.removeEventListener("kedaios_active_table_changed", checkActiveOrder);
    };
  }, [pathname]);

  // Strict role-isolated navigation
  const visibleNavItems = useMemo(() => {
    if (!authUser) {
      const items: NavItem[] = [
        {
          label: "Menu Pemesanan",
          href: "/",
          matchPaths: ["/", "/pelanggan/menu"],
        },
      ];
      // Status antrean hanya muncul saat pelanggan sudah memesan dan masuk ke dapur
      if (hasActiveOrder) {
        items.push({
          label: "Status Antrean",
          href: "/pelanggan/antrean",
          matchPaths: ["/pelanggan/antrean"],
        });
      }
      return items;
    }

    if (authUser.role === "kasir") {
      return [
        {
          label: "Kasir (POS)",
          href: "/kasir",
          matchPaths: ["/kasir"],
        },
      ];
    }

    if (authUser.role === "dapur") {
      return [
        {
          label: "Dapur (KDS)",
          href: "/dapur",
          matchPaths: ["/dapur"],
        },
      ];
    }

    if (authUser.role === "admin") {
      return [
        {
          label: "Kelola Menu & Stok",
          href: "/admin/menu",
          matchPaths: ["/admin/menu"],
        },
        {
          label: "Laporan Keuangan",
          href: "/admin/laporan",
          matchPaths: ["/admin/laporan"],
        },
      ];
    }

    return [];
  }, [authUser, hasActiveOrder]);

  const canManageTables =
    authUser && (authUser.role === "kasir" || authUser.role === "admin");

  const brandHref = authUser ? getRoleDefaultPath(authUser.role) : "/";

  const isActive = (item: NavItem) => item.matchPaths.includes(pathname);

  function handleLogout() {
    logoutStaff();
    setAuthUser(null);
    setMobileOpen(false);

    // If currently on protected staff route, safely navigate back to customer menu
    if (
      pathname.startsWith("/kasir") ||
      pathname.startsWith("/dapur") ||
      pathname.startsWith("/admin")
    ) {
      router.push("/");
    }
  }

  return (
    <>
      <header className="fixed top-0 z-50 w-full border-b border-warm-border bg-parchment-white/95 backdrop-blur-xl">
        <div className="flex h-14 w-full items-center justify-between gap-2 px-3 sm:px-5 xl:px-margin-lg">
          {/* Logo & Brand */}
          <div className="flex shrink-0 items-center gap-2.5">
            <Link
              href={brandHref}
              className="group flex shrink-0 items-center gap-2.5 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-warm-border/80 bg-surface-container-lowest p-0.5 shadow-warm-sm transition-transform group-hover:scale-[1.03]">
                <Image
                  src="/images/logo-qiu-qiu.jpg"
                  alt="Kedai Makan Qiu-Qiu Logo"
                  width={28}
                  height={28}
                  className="h-full w-full rounded-[9px] object-cover"
                  priority
                />
              </span>
              <div className="flex flex-col">
                <span className="whitespace-nowrap text-sm font-extrabold leading-tight tracking-tight text-on-surface">
                  Kedai Makan Qiu-Qiu
                </span>
                <span className="hidden sm:block text-[10px] font-semibold leading-tight tracking-wide text-on-surface-variant/80">
                  E-Menu &amp; Antrean
                </span>
              </div>
            </Link>
          </div>

          {/* Desktop Navigation */}
          <nav
            aria-label="Navigasi utama"
            className="hidden md:flex items-center gap-1 rounded-full border border-warm-border bg-cream-sand/90 p-1 shadow-2xs"
          >
            {visibleNavItems.map((item) => {
              const active = isActive(item);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "inline-flex h-7 items-center whitespace-nowrap rounded-full text-xs font-bold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                    active
                      ? "bg-primary px-3.5 text-on-primary shadow-xs"
                      : "px-3 text-on-surface-variant hover:bg-parchment-white/90 hover:text-on-surface"
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Right Section Actions */}
          <div className="flex shrink-0 items-center gap-2">
            {/* Table & QR Manager Button (Kasir & Admin Only) */}
            {canManageTables && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setTableQrOpen(true)}
                className="hidden sm:inline-flex h-8 gap-1.5 rounded-full border-warm-border bg-cream-sand px-3 text-xs font-bold text-primary transition-colors hover:bg-primary/10"
                title="Kelola & Cetak QR Meja"
              >
                <MaterialIcon name="qr_code_2" className="text-base text-primary" />
                <span>QR Meja</span>
              </Button>
            )}

            {/* Staff Authentication Status / Portal Access */}
            {mounted &&
              (authUser ? (
                <div className="hidden sm:flex items-center gap-1.5 rounded-full border border-warm-border bg-cream-sand pl-2.5 pr-1 py-0.5 shadow-xs">
                  <span className="h-2 w-2 rounded-full bg-tertiary" />
                  <span className="text-[11px] font-bold text-on-surface truncate max-w-[140px]">
                    {authUser.name.split(" ")[0]} ({authUser.role.toUpperCase()})
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleLogout}
                    className="h-6 px-2 text-[10px] font-bold text-error hover:bg-error-container/20 rounded-full"
                    title="Logout Akun Staf"
                  >
                    Keluar
                  </Button>
                </div>
              ) : (
                <Link
                  href="/kasir"
                  className="hidden sm:inline-flex h-8 items-center gap-1.5 rounded-full border border-warm-border bg-cream-sand/80 px-3.5 text-xs font-semibold text-on-surface-variant shadow-2xs transition-all hover:border-primary/40 hover:bg-parchment-white hover:text-primary"
                  title="Masuk ke portal operasional kasir, dapur, dan admin"
                >
                  <MaterialIcon name="lock" className="text-xs" />
                  <span>Portal Staf</span>
                </Link>
              ))}

            {/* Mobile Menu Hamburger */}
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger asChild>
                <Button
                  type="button"
                  variant="secondary"
                  className="md:hidden h-8 w-8 p-0 border border-warm-border text-on-surface"
                  aria-label="Buka menu navigasi"
                >
                  <Menu className="size-4" aria-hidden="true" />
                </Button>
              </SheetTrigger>
              <SheetContent
                side="right"
                className="w-[min(85vw,20rem)] border-l border-warm-border bg-parchment-white p-0"
              >
                <SheetHeader className="border-b border-warm-border bg-cream-sand px-4 py-3 text-left">
                  <SheetTitle className="text-sm font-bold text-on-surface">
                    Kedai Makan Qiu-Qiu
                  </SheetTitle>
                  <SheetDescription className="flex items-center gap-1.5 text-[11px] text-on-surface-variant">
                    <span className="h-2 w-2 rounded-full bg-tertiary" />
                    Outlet Utama • Shift Siang
                  </SheetDescription>
                </SheetHeader>

                <div className="flex flex-col justify-between p-3 min-h-[calc(100vh-65px)]">
                  <div>
                    {/* Authenticated Staff Pill in Mobile */}
                    {authUser && (
                      <div className="mb-3 flex items-center justify-between rounded-lg border border-warm-border bg-cream-sand p-2.5">
                        <div className="flex items-center gap-2">
                          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 text-primary">
                            <MaterialIcon name={authUser.avatarIcon} className="text-base" />
                          </span>
                          <div className="text-xs">
                            <p className="font-bold text-on-surface">{authUser.name}</p>
                            <p className="text-[10px] text-on-surface-variant capitalize">{authUser.badge}</p>
                          </div>
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={handleLogout}
                          className="h-7 text-xs font-bold text-error hover:bg-error-container/20"
                        >
                          Keluar
                        </Button>
                      </div>
                    )}

                    {/* QR Meja Action (Mobile) */}
                    {canManageTables && (
                      <Button
                        type="button"
                        onClick={() => {
                          setMobileOpen(false);
                          setTableQrOpen(true);
                        }}
                        className="mb-3 w-full justify-start gap-2 bg-primary/10 text-xs font-bold text-primary hover:bg-primary/20"
                      >
                        <MaterialIcon name="qr_code_2" className="text-base" />
                        <span>Kelola &amp; Cetak QR Meja</span>
                      </Button>
                    )}

                    {/* Nav Links */}
                    <nav
                      aria-label="Navigasi seluler"
                      className="flex flex-col gap-1"
                    >
                      {visibleNavItems.map((item) => {
                        const active = isActive(item);
                        return (
                          <Link
                            key={item.href}
                            href={item.href}
                            aria-current={active ? "page" : undefined}
                            onClick={() => setMobileOpen(false)}
                            className={cn(
                              "flex h-9 items-center rounded-lg px-3 text-xs font-semibold transition-colors",
                              active
                                ? "bg-primary-container text-on-primary-container shadow-xs"
                                : "text-on-surface-variant hover:bg-cream-sand hover:text-on-surface"
                            )}
                          >
                            {item.label}
                          </Link>
                        );
                      })}
                    </nav>
                  </div>

                  {/* Discrete Staff Login Portal Link if Customer */}
                  {!authUser && (
                    <div className="border-t border-warm-border/60 pt-3">
                      <Link
                        href="/kasir"
                        onClick={() => setMobileOpen(false)}
                        className="flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-warm-border bg-cream-sand text-xs font-semibold text-on-surface-variant hover:text-primary hover:border-primary/50"
                      >
                        <MaterialIcon name="lock" className="text-xs" />
                        <span>Portal Masuk Staf</span>
                      </Link>
                    </div>
                  )}
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </header>

      {/* Global Table QR Manager Dialog */}
      {canManageTables && (
        <TableQrManagerDialog open={tableQrOpen} onOpenChange={setTableQrOpen} />
      )}
    </>
  );
}
