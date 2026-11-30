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

export async function authenticateStaff(
  usernameInput: string,
  passwordInput: string
): Promise<
  { success: true; user: AuthUser } | { success: false; message: string }
> {
  const username = usernameInput.trim().toLowerCase();
  const password = passwordInput.trim();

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

    const role = data.role as StaffRole;
    const meta = ROLE_META[role];
    const user: AuthUser = {
      username: data.username,
      role,
      name: data.name,
      badge: meta?.badge || role,
      avatarIcon: meta?.avatarIcon || "badge",
    };

    if (typeof window !== "undefined") {
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(user));
      window.dispatchEvent(
        new CustomEvent("kedaios_auth_changed", { detail: user })
      );
    }

    return { success: true, user };
  } catch {
    return {
      success: false,
      message:
        "Tidak dapat menghubungi server. Pastikan database PostgreSQL aktif.",
    };
  }
}

export function logoutStaff(): void {
  if (typeof window !== "undefined") {
    localStorage.removeItem(AUTH_STORAGE_KEY);
    window.dispatchEvent(
      new CustomEvent("kedaios_auth_changed", { detail: null })
    );
  }
}
