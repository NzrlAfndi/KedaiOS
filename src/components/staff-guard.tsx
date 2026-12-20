"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useState,
  type ReactElement,
  type ReactNode,
  type SyntheticEvent,
} from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MaterialIcon } from "@/components/material-icon";
import {
  authenticateStaff,
  getRoleDefaultPath,
  logoutStaff,
  verifyStaffSession,
  type AuthUser,
  type StaffRole,
} from "@/data/auth-store";

export interface StaffGuardProps {
  allowedRoles?: StaffRole[];
  children: ReactNode;
}

export function StaffGuard({
  allowedRoles,
  children,
}: StaffGuardProps): ReactElement {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [username, setUsername] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const frameId = requestAnimationFrame(async () => {
      const verified = await verifyStaffSession();
      if (cancelled) return;
      setUser(verified);
      setHydrated(true);
    });

    function onAuthChange(e: Event) {
      const custom = e as CustomEvent<AuthUser | null>;
      setUser(custom.detail);
    }
    window.addEventListener("kedaios_auth_changed", onAuthChange);
    return () => {
      cancelled = true;
      cancelAnimationFrame(frameId);
      window.removeEventListener("kedaios_auth_changed", onAuthChange);
    };
  }, []);

  async function handleLogin(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!username.trim() || !password.trim()) {
      setError("Silakan isi username dan password.");
      return;
    }
    setLoading(true);
    setError(null);

    const res = await authenticateStaff(username, password);
    setLoading(false);

    if (!res.success) {
      setError(res.message);
      return;
    }

    setUser(res.user);

    if (allowedRoles && !allowedRoles.includes(res.user.role)) {
      router.push(getRoleDefaultPath(res.user.role));
    }
  }

  if (!hydrated) {
    return (
      <div className="mx-auto flex min-h-[60vh] w-full max-w-md flex-col items-center justify-center gap-2 px-4 py-8 text-center">
        <MaterialIcon name="sync" className="animate-spin text-2xl text-primary" />
        <p className="text-xs font-medium text-on-surface-variant">
          Memeriksa sesi staf...
        </p>
      </div>
    );
  }

  // Already logged in but insufficient role privilege
  if (
    user &&
    allowedRoles &&
    !allowedRoles.includes(user.role)
  ) {
    const roleDefault = getRoleDefaultPath(user.role);

    return (
      <div className="mx-auto flex min-h-[60vh] w-full max-w-md flex-col items-center justify-center px-4 py-8">
        <Card className="w-full rounded-2xl border border-warm-border bg-surface-container-lowest p-6 text-center shadow-warm-md">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-error-container/20 text-error">
            <MaterialIcon name="gpp_bad" className="text-2xl" />
          </div>
          <Badge variant="terracotta" className="mt-3 text-[10px] font-bold uppercase">
            Akses Ditolak
          </Badge>
          <h2 className="mt-1.5 text-base font-extrabold text-on-surface">
            Hak Akses Tidak Memadai
          </h2>
          <p className="mt-1 text-xs text-on-surface-variant">
            Anda saat ini masuk sebagai <strong>{user.name}</strong> ({user.role.toUpperCase()}).
            Halaman ini membutuhkan akses khusus peran{" "}
            <strong>{allowedRoles.join(" / ").toUpperCase()}</strong>.
          </p>

          <div className="mt-4 flex flex-col gap-2">
            <Button
              type="button"
              onClick={() => router.push(roleDefault)}
              className="h-8 w-full bg-primary text-xs font-bold text-on-primary hover:bg-primary-container"
            >
              Buka Halaman {user.role.toUpperCase()} Anda
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                logoutStaff();
                router.push("/kasir");
              }}
              className="h-8 w-full text-xs font-semibold text-on-surface hover:bg-cream-sand"
            >
              Ganti Akun Lain
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  // Authenticated and authorized
  const isAuthorized =
    user && (!allowedRoles || allowedRoles.includes(user.role));

  if (isAuthorized) {
    return <>{children}</>;
  }

  // Login view
  return (
    <div className="mx-auto flex min-h-[70vh] w-full max-w-md flex-col items-center justify-center px-4 py-8">
      <Card className="w-full rounded-2xl border border-warm-border bg-surface-container-lowest p-5 sm:p-6 shadow-warm-md">
        {/* Header */}
        <div className="flex flex-col items-center text-center">
          <div className="relative mb-2.5 h-12 w-12 overflow-hidden rounded-xl border border-warm-border shadow-xs">
            <Image
              src="/images/logo-qiu-qiu.jpg"
              alt="Logo Qiu-Qiu"
              fill
              className="object-cover"
              priority
            />
          </div>
          <Badge variant="terracotta" className="text-[10px] font-bold uppercase tracking-wider">
            Portal Operasional Restoran
          </Badge>
          <h1 className="mt-1.5 text-base sm:text-lg font-black text-on-surface">
            Login Staf Kedai Makan Qiu-Qiu
          </h1>
          <p className="mt-0.5 text-xs text-on-surface-variant">
            Akses terbatas untuk Kasir, Tim Dapur (KDS), dan Admin Outlet.
          </p>
        </div>

        {/* Login Form with Username & Password */}
        <form onSubmit={handleLogin} className="mt-4 flex flex-col gap-3">
          <div>
            <Label htmlFor="staff-username" className="text-xs font-semibold text-on-surface">
              Username Staf
            </Label>
            <div className="relative mt-1">
              <MaterialIcon
                name="person"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-on-surface-variant"
              />
              <Input
                id="staff-username"
                type="text"
                autoComplete="username"
                required
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  setError(null);
                }}
                placeholder="mis. kasir / dapur / admin"
                className="h-9 pl-9 text-xs bg-surface-container-lowest"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <Label htmlFor="staff-password" className="text-xs font-semibold text-on-surface">
                Password
              </Label>
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="text-[11px] font-medium text-primary hover:underline"
              >
                {showPassword ? "Sembunyikan" : "Tampilkan"}
              </button>
            </div>
            <div className="relative mt-1">
              <MaterialIcon
                name="lock"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-on-surface-variant"
              />
              <Input
                id="staff-password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError(null);
                }}
                placeholder="Masukkan password staf"
                className="h-9 pl-9 pr-9 text-xs bg-surface-container-lowest"
              />
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-1.5 rounded-lg bg-error-container/20 p-2 text-xs font-semibold text-error">
              <MaterialIcon name="error" className="text-sm shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <Button
            type="submit"
            disabled={loading}
            className="mt-1 h-9 w-full bg-primary text-xs font-bold text-on-primary hover:bg-primary-container shadow-xs"
          >
            {loading ? (
              <span className="flex items-center gap-1.5">
                <MaterialIcon name="sync" className="animate-spin text-sm" />
                Memverifikasi...
              </span>
            ) : (
              "Masuk ke Sistem Operasional"
            )}
          </Button>
        </form>

        {/* Catatan akun */}
        <div className="mt-4 border-t border-warm-border/70 pt-3">
          <p className="text-center text-[11px] leading-relaxed text-on-surface-variant">
            Akun staf dikelola langsung di database. Hubungi admin outlet jika
            Anda belum memiliki akses.
          </p>
        </div>

        {/* Back link */}
        <div className="mt-4 text-center border-t border-warm-border/60 pt-3">
          <Link
            href="/"
            className="text-xs font-semibold text-on-surface-variant hover:text-primary transition-colors"
          >
            ← Kembali ke Menu Pemesanan Pelanggan
          </Link>
        </div>
      </Card>
    </div>
  );
}
