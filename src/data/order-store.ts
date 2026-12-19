import { getStoredAuthUser } from "./auth-store";

export type OrderStatus = "pending" | "cooking" | "ready";
export type PaymentStatus = "unpaid" | "paid";

export interface OrderItem {
  id: string;
  menuItemId?: string;
  name: string;
  price: number;
  qty: number;
  note?: string;
}

export interface RestaurantOrder {
  id: string;
  tableNum: string;
  queueIndex: number;
  items: OrderItem[];
  subtotal: number;
  tax: number;
  total: number;
  createdAt: number;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod?: string;
  station: "wok" | "dimsum" | "minuman";
}

function notifyOrdersChanged(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("kedaios_orders_changed"));
}

function normalizeOrder(raw: Record<string, unknown>): RestaurantOrder {
  const items = Array.isArray(raw.items) ? raw.items : [];
  return {
    id: String(raw.id ?? ""),
    tableNum: String(raw.tableNum ?? ""),
    queueIndex: Number(raw.queueIndex ?? 1),
    items: items.map((row) => {
      const item = row as Record<string, unknown>;
      return {
        id: String(item.id ?? ""),
        menuItemId: item.menuItemId ? String(item.menuItemId) : undefined,
        name: String(item.name ?? ""),
        price: Number(item.price ?? 0),
        qty: Number(item.qty ?? 1),
        note: item.note ? String(item.note) : undefined,
      };
    }),
    subtotal: Number(raw.subtotal ?? 0),
    tax: Number(raw.tax ?? 0),
    total: Number(raw.total ?? 0),
    createdAt: raw.createdAt ? new Date(raw.createdAt as string).getTime() : Date.now(),
    status: (raw.status as OrderStatus) || "pending",
    paymentStatus: (raw.paymentStatus as PaymentStatus) || "unpaid",
    paymentMethod: raw.paymentMethod ? String(raw.paymentMethod) : undefined,
    station: (raw.station as RestaurantOrder["station"]) || "wok",
  };
}

export async function fetchOrders(): Promise<RestaurantOrder[]> {
  try {
    const res = await fetch("/api/orders", { cache: "no-store" });
    if (!res.ok) return [];
    const data = await res.json();
    if (!Array.isArray(data)) return [];
    return data.map((row) => normalizeOrder(row as Record<string, unknown>));
  } catch {
    return [];
  }
}

export async function fetchActiveOrderByTable(
  tableNum: string
): Promise<RestaurantOrder | null> {
  const orders = await fetchOrders();
  const clean = tableNum.replace(/[^\d]/g, "") || tableNum;
  const padded = clean.padStart(2, "0");
  return (
    orders.find(
      (o) =>
        (o.tableNum === clean || o.tableNum === padded) &&
        o.paymentStatus === "unpaid"
    ) || null
  );
}

export async function createCustomerOrder(
  tableNum: string,
  items: OrderItem[],
  options?: { onError?: (message: string) => void }
): Promise<RestaurantOrder | null> {
  const cleanNum = tableNum.replace(/[^\d]/g, "") || tableNum;

  const subtotal = items.reduce((sum, item) => sum + item.price * item.qty, 0);
  const tax = Math.round(subtotal * 0.1);
  const total = subtotal + tax;

  const firstItemName = (items[0]?.name || "").toLowerCase();
  const station: "wok" | "dimsum" | "minuman" =
    firstItemName.includes("teh") ||
    firstItemName.includes("jeruk") ||
    firstItemName.includes("timun") ||
    firstItemName.includes("air") ||
    firstItemName.includes("es ") ||
    firstItemName.includes("minum")
      ? "minuman"
      : firstItemName.includes("nasi") ||
        firstItemName.includes("sayur") ||
        firstItemName.includes("daun") ||
        firstItemName.includes("perkedel") ||
        firstItemName.includes("sambal") ||
        firstItemName.includes("kerupuk") ||
        firstItemName.includes("nangka") ||
        firstItemName.includes("tahu") ||
        firstItemName.includes("tempe")
      ? "dimsum"
      : "wok";

  try {
    const res = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tableNum: cleanNum,
        items: items.map((item) => ({
          ...item,
          menuItemId: item.menuItemId || item.id,
        })),
        station,
        subtotal,
        tax,
        total,
      }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      options?.onError?.(
        (data && typeof data.error === "string" && data.error) ||
          "Gagal mengirim pesanan. Silakan coba lagi."
      );
      return null;
    }
    notifyOrdersChanged();
    return normalizeOrder(data as Record<string, unknown>);
  } catch {
    options?.onError?.("Tidak dapat menghubungi server. Silakan coba lagi.");
    return null;
  }
}

export async function updateOrderStatus(
  orderId: string,
  nextStatus: OrderStatus
): Promise<boolean> {
  try {
    const res = await fetch("/api/orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId, status: nextStatus }),
    });
    if (!res.ok) return false;
    notifyOrdersChanged();
    return true;
  } catch {
    return false;
  }
}

export async function payOrder(
  orderId: string,
  paymentMethod: "QRIS" | "Tunai" | "Debit / Kartu",
  totals: { subtotal: number; tax: number; total: number },
  cashierInfo?: { name?: string; group?: string }
): Promise<boolean> {
  try {
    const activeStaff = getStoredAuthUser();
    const cashier = cashierInfo?.name || activeStaff?.name || "Kasir";
    const shiftLabel = activeStaff?.badge?.split("•").pop()?.trim();
    const cashierGroup =
      cashierInfo?.group ||
      (activeStaff?.name
        ? shiftLabel
          ? `${activeStaff.name} (${shiftLabel})`
          : activeStaff.name
        : undefined);

    const res = await fetch("/api/orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        orderId,
        paymentStatus: "paid",
        paymentMethod,
        subtotal: totals.subtotal,
        tax: totals.tax,
        total: totals.total,
        cashier,
        ...(cashierGroup && { cashierGroup }),
      }),
    });
    if (!res.ok) return false;
    notifyOrdersChanged();
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("kedaios_transactions_changed"));
    }
    return true;
  } catch {
    return false;
  }
}
