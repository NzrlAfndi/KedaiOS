export function formatRupiah(amount: number): string {
  return "Rp " + Math.max(0, Math.round(amount)).toLocaleString("id-ID");
}

/* -------------------------------------------------------------------------- */
/* 1. Pelanggan — Menu & Pemesanan Meja                                       */
/* -------------------------------------------------------------------------- */

export type CustomerMenuCategory =
  | "Semua"
  | "Mie & Nasi"
  | "Dimsum & Camilan"
  | "Minuman";

export interface CustomerMenuTag {
  label: string;
  tone: "halal" | "spicy" | "favorite";
  icon?: string;
}

export interface CustomerMenuItem {
  id: string;
  name: string;
  category: Exclude<CustomerMenuCategory, "Semua">;
  price: number;
  stock: number;
  isAvailable: boolean;
  image?: string;
  imageAlt?: string;
  description: string;
  tags: CustomerMenuTag[];
}

export interface CartItem {
  id: string;
  name: string;
  price: number;
  qty: number;
  note: string;
}

export const CUSTOMER_MENU_CATEGORIES: CustomerMenuCategory[] = [
  "Semua",
  "Mie & Nasi",
  "Dimsum & Camilan",
  "Minuman",
];

export const CUSTOMER_MENU_ITEMS: CustomerMenuItem[] = [];

export const INITIAL_CUSTOMER_CART: CartItem[] = [];

/* -------------------------------------------------------------------------- */
/* 2. Pelanggan — Status Antrean & Tracking Pesanan                           */
/* -------------------------------------------------------------------------- */

export interface TrackingDishItem {
  id: string;
  name: string;
  qty: number;
  image?: string;
  imageAlt?: string;
  note: string;
  noteHighlight?: boolean;
  metaIcon: string;
  metaText: string;
  metaHighlight?: "primary" | "tertiary" | "neutral";
  statusLabel: string;
  statusTone: "cooking" | "ready" | "served";
  statusIcon?: string;
}

export interface KitchenActivityLog {
  time: string;
  icon: string;
  iconColorClass: string;
  station: string;
  message: string;
  emphasis?: string;
  emphasisTime?: boolean;
  surfaceOpacity?: string;
}

export interface TrackingReceiptItem {
  qty: string;
  name: string;
  price: number;
}

export const TRACKING_DISHES: TrackingDishItem[] = [];

export const TRACKING_LOGS: KitchenActivityLog[] = [];

export const TRACKING_RECEIPT_ITEMS: TrackingReceiptItem[] = [];

/* -------------------------------------------------------------------------- */
/* 3. Dapur — Kitchen Display System (KDS)                                    */
/* -------------------------------------------------------------------------- */

export type KdsStation = "all" | "wok" | "dimsum" | "minuman";
export type KdsStatus = "pending" | "cooking" | "ready";

export interface KdsTicketItem {
  qty: string;
  name: string;
  note?: string;
}

export interface KdsTicket {
  id: string;
  title: string;
  meta: string;
  station: Exclude<KdsStation, "all">;
  status: KdsStatus;
  seconds: number;
  items: KdsTicketItem[];
}

export const KDS_STATIONS: { id: KdsStation; label: string; icon: string }[] = [
  { id: "all", label: "Semua Stasiun", icon: "restaurant_menu" },
  { id: "wok", label: "Wok & Mie", icon: "skillet" },
  { id: "dimsum", label: "Dimsum & Kukus", icon: "bakery_dining" },
  { id: "minuman", label: "Minuman", icon: "local_cafe" },
];

export const INITIAL_KDS_TICKETS: KdsTicket[] = [];

/* -------------------------------------------------------------------------- */
/* 4. Kasir — POS & Meja                                                      */
/* -------------------------------------------------------------------------- */

export type PosTableStatus = "occupied" | "active" | "ready" | "available";

export interface PosTableItem {
  code: string;
  tableNum: string;
  guests: number;
  capacityLabel: string;
  status: PosTableStatus;
  subLabel: string;
}

export const POS_TABLES: PosTableItem[] = [];

/* -------------------------------------------------------------------------- */
/* 5. Admin — Kelola Menu & Stok Harian                                       */
/* -------------------------------------------------------------------------- */

export type AdminMenuCategory = "all" | "mie" | "nasi" | "dimsum" | "minuman";
export type AdminKitchenStation = "wok" | "kitchen" | "dimsum" | "bar";
export type AdminStockStatus = "ready" | "critical" | "empty";

export interface AdminMenuBadge {
  label: string;
  tone: "spicy" | "halal" | "favorite";
  icon?: string;
}

export interface AdminMenuItem {
  id: string;
  name: string;
  sku: string;
  category: Exclude<AdminMenuCategory, "all">;
  categoryLabel: string;
  price: number;
  stock: number;
  station: "wok" | "kitchen" | "dimsum" | "bar";
  stationLabel: string;
  stationIcon: string;
  image?: string;
  imageAlt?: string;
  note?: string;
  noteTone?: "primary" | "neutral";
  badges?: AdminMenuBadge[];
}

export interface AdjustmentLogItem {
  id: string;
  title: string;
  subtitle: string;
  dotTone: "primary" | "amber" | "tertiary";
}

export const ADMIN_MENU_CATEGORIES: {
  id: AdminMenuCategory;
  label: string;
}[] = [
  { id: "all", label: "Semua Menu" },
  { id: "mie", label: "Mie & Kwetiau" },
  { id: "nasi", label: "Nasi Spesial" },
  { id: "dimsum", label: "Dimsum & Camilan" },
  { id: "minuman", label: "Minuman" },
];

export const INITIAL_ADMIN_MENU_ITEMS: AdminMenuItem[] = [];

export const INITIAL_ADJUSTMENT_LOGS: AdjustmentLogItem[] = [];

/* -------------------------------------------------------------------------- */
/* 6. Admin — Laporan Keuangan & Transaksi Keuangan                           */
/* -------------------------------------------------------------------------- */

export interface HourlyRevenuePoint {
  hour: string;
  valueLabel: string;
  height: number;
  y: number;
  x: number;
  fill: string;
  opacity?: number;
  isProjected?: boolean;
  isPeak?: boolean;
}

export const HOURLY_REVENUE_BARS: HourlyRevenuePoint[] = [];

export interface FinanceTransaction {
  id: string;
  time: string;
  tableLabel: string;
  orderType: "dine-in" | "takeaway";
  itemsSummary: string;
  subtotal: number;
  pb1: number;
  total: number;
  paymentLabel: string;
  paymentCategory: "QRIS" | "Tunai" | "Debit / Kartu";
  paymentIcon: string;
  cashier: string;
  cashierGroup: "Rina S. (Shift Siang)" | "Dimas A. (Shift Pagi)" | string;
  status: "Berhasil";
}

export const FINANCE_TRANSACTIONS: FinanceTransaction[] = [];
