export type StaffRole = "kasir" | "dapur" | "admin";

export interface AuthUser {
  username: string;
  role: StaffRole;
  name: string;
  badge: string;
  avatarIcon: string;
}

const AUTH_STORAGE_KEY = "kedaios_staff_auth";

const ROLE_META: Record<
  StaffRole,
  { badge: string; avatarIcon: string; defaultPath: string }
> = {
  kasir: {
    badge: "Kasir • Shift Siang",
    avatarIcon: "point_of_sale",
    defaultPath: "/kasir",
  },
  dapur: {
    badge: "Head Chef • Dapur Utama",
    avatarIcon: "soup_kitchen",
    defaultPath: "/dapur",
  },
  admin: {
    badge: "Manajer Operasional",
    avatarIcon: "admin_panel_settings",
    defaultPath: "/admin/menu",
  },
};

export function getRoleDefaultPath(role: StaffRole): string {
  return ROLE_META[role]?.defaultPath || "/";
}

export function getStoredAuthUser(): AuthUser | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function buildAuthUser(data: {
  username?: unknown;
  name?: unknown;
  role?: unknown;
}): AuthUser | null {
  const role = data.role as StaffRole;
  const meta = ROLE_META[role];
  if (!meta || typeof data.username !== "string" || typeof data.name !== "string") {
    return null;
  }
  return {
    username: data.username,
    role,
    name: data.name,
    badge: meta.badge,
    avatarIcon: meta.avatarIcon,
  };
}

function cacheAuthUser(user: AuthUser | null): void {
  if (typeof window === "undefined") return;
  if (user) {
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(user));
  } else {
    localStorage.removeItem(AUTH_STORAGE_KEY);
  }
  window.dispatchEvent(new CustomEvent("kedaios_auth_changed", { detail: user }));
}

export async function authenticateStaff(
  usernameInput: string,
  passwordInput: string
): Promise<
  { success: true; user: AuthUser } | { success: false; message: string }
> {
  const username = usernameInput.trim().toLowerCase();
  const password = passwordInput;

  if (!username || !password) {
    return { success: false, message: "Silakan isi username dan password." };
  }

  try {
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });

    const data = await res.json();

    if (!res.ok) {
      return {
        success: false,
        message:
          data?.error || "Username atau password tidak sesuai. Coba lagi.",
      };
    }

    const user = buildAuthUser(data);
    if (!user) {
      return { success: false, message: "Peran akun staf tidak dikenali." };
    }

    cacheAuthUser(user);
    return { success: true, user };
  } catch {
    return {
      success: false,
      message:
        "Tidak dapat menghubungi server. Pastikan database PostgreSQL aktif.",
    };
  }
}

/**
 * Memverifikasi sesi staf ke server (cookie httpOnly), bukan sekadar percaya localStorage.
 */
export async function verifyStaffSession(): Promise<AuthUser | null> {
  if (typeof window === "undefined") return null;
  try {
    const res = await fetch("/api/auth/me", { cache: "no-store" });
    if (!res.ok) {
      cacheAuthUser(null);
      return null;
    }
    const data = await res.json();
    const user = buildAuthUser(data);
    if (!user) {
      cacheAuthUser(null);
      return null;
    }
    cacheAuthUser(user);
    return user;
  } catch {
    return null;
  }
}

export function logoutStaff(): void {
  if (typeof window !== "undefined") {
    cacheAuthUser(null);
    void fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
  }
}
