import QRCode from "qrcode";
import type { PosTableStatus } from "./kedaios-data";

export interface RestaurantTable {
  code: string;
  tableNum: string;
  qrToken?: string;
  capacity: number;
  capacityLabel: string;
  status: PosTableStatus;
  guests: number;
  subLabel: string;
  createdAt?: number;
}

const ACTIVE_TABLE_KEY = "kedaios_active_table";

function normalizeTable(raw: Record<string, unknown>): RestaurantTable {
  return {
    code: String(raw.code ?? ""),
    tableNum: String(raw.tableNum ?? ""),
    qrToken: raw.qrToken ? String(raw.qrToken) : undefined,
    capacity: Number(raw.capacity ?? 4),
    capacityLabel: String(raw.capacityLabel ?? `${raw.capacity ?? 4}K`),
    status: (raw.status as PosTableStatus) || "available",
    guests: Number(raw.guests ?? 0),
    subLabel: String(raw.subLabel ?? "Tersedia"),
    createdAt: raw.createdAt ? new Date(raw.createdAt as string).getTime() : undefined,
  };
}

export function notifyTablesChanged(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("kedaios_tables_changed"));
}

export async function fetchTables(): Promise<RestaurantTable[]> {
  try {
    const res = await fetch("/api/tables", { cache: "no-store" });
    if (!res.ok) return [];
    const data = await res.json();
    if (!Array.isArray(data)) return [];
    return data
      .map((row) => normalizeTable(row as Record<string, unknown>))
      .filter((t) => t.code && t.tableNum);
  } catch {
    return [];
  }
}

export async function createTable(
  tableNumInput: string,
  capacity: number = 4
): Promise<RestaurantTable | null> {
  try {
    const res = await fetch("/api/tables", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tableNum: tableNumInput, capacity }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    notifyTablesChanged();
    return normalizeTable(data as Record<string, unknown>);
  } catch {
    return null;
  }
}

export async function deleteTable(code: string): Promise<boolean> {
  try {
    const res = await fetch(`/api/tables?code=${encodeURIComponent(code)}`, {
      method: "DELETE",
    });
    if (!res.ok) return false;
    notifyTablesChanged();
    return true;
  } catch {
    return false;
  }
}

export async function rotateTableQr(code: string): Promise<RestaurantTable | null> {
  try {
    const res = await fetch("/api/tables", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, rotateQr: true }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    notifyTablesChanged();
    return normalizeTable(data as Record<string, unknown>);
  } catch {
    return null;
  }
}

export async function updateTableStatus(
  code: string,
  status: PosTableStatus,
  guests?: number,
  subLabel?: string
): Promise<void> {
  try {
    await fetch("/api/tables", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code,
        status,
        ...(guests !== undefined && { guests }),
        ...(subLabel !== undefined && { subLabel }),
      }),
    });
    notifyTablesChanged();
  } catch (err) {
    console.error("Gagal memperbarui status meja:", err);
  }
}

export function getActiveCustomerTable(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem(ACTIVE_TABLE_KEY);
  } catch {
    return null;
  }
}

export function setActiveCustomerTable(tableNum: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (tableNum) {
      localStorage.setItem(ACTIVE_TABLE_KEY, tableNum);
      window.dispatchEvent(
        new CustomEvent("kedaios_active_table_changed", { detail: tableNum })
      );
    } else {
      localStorage.removeItem(ACTIVE_TABLE_KEY);
      window.dispatchEvent(
        new CustomEvent("kedaios_active_table_changed", { detail: null })
      );
    }
  } catch (err) {
    console.error("Gagal menyimpan meja aktif:", err);
  }
}

export function getAppBaseUrl(origin?: string): string {
  const envBase = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/+$/, "");
  if (envBase) return envBase;
  if (origin) return origin;
  if (typeof window !== "undefined") return window.location.origin;
  return "https://kedai-qiuqiu.local";
}

export function buildTableCustomerUrl(
  tableNum: string,
  qrToken: string,
  origin?: string
): string {
  const base = getAppBaseUrl(origin);
  const cleanNum = tableNum.replace(/[^\d]/g, "") || tableNum;
  const params = new URLSearchParams({ meja: cleanNum });
  if (qrToken) params.set("qr", qrToken);
  return `${base}/pelanggan/menu?${params.toString()}`;
}

export async function generateTableQr(
  tableNum: string,
  qrToken: string,
  origin?: string
): Promise<string> {
  const targetUrl = buildTableCustomerUrl(tableNum, qrToken, origin);

  return QRCode.toDataURL(targetUrl, {
    width: 280,
    margin: 2,
    color: {
      dark: "#b41d12",
      light: "#ffffff",
    },
  });
}

export type VerifyTableQrResult =
  | { ok: true; tableNum: string }
  | { ok: false; error: string };

export async function verifyTableQr(
  tableNum: string,
  token: string
): Promise<VerifyTableQrResult> {
  try {
    const res = await fetch("/api/tables/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tableNum, token }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      return {
        ok: false,
        error:
          (data && typeof data.error === "string" && data.error) ||
          "QR meja tidak valid. Silakan scan ulang QR di meja Anda.",
      };
    }
    return {
      ok: true,
      tableNum:
        data && typeof data.tableNum === "string" ? data.tableNum : tableNum,
    };
  } catch {
    return {
      ok: false,
      error: "Tidak dapat menghubungi server. Silakan coba lagi.",
    };
  }
}

export async function fetchTableSession(): Promise<string | null> {
  try {
    const res = await fetch("/api/tables/session", { cache: "no-store" });
    if (!res.ok) return null;
    const data = await res.json();
    return data && typeof data.tableNum === "string" ? data.tableNum : null;
  } catch {
    return null;
  }
}

export async function clearTableSession(): Promise<void> {
  try {
    await fetch("/api/tables/session", { method: "DELETE" });
  } catch {
    // Abaikan; cookie sesi akan kedaluwarsa sendiri.
  }
}
