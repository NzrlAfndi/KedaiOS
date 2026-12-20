export function formatRupiah(amount: number): string {
  return "Rp " + Math.max(0, Math.round(amount)).toLocaleString("id-ID");
}

/* -------------------------------------------------------------------------- */
/* 1. Pelanggan — Menu & Pemesanan Meja                                       */
/* -------------------------------------------------------------------------- */

export type CustomerMenuCategory =
  | "Semua"
  | "Nasi"
  | "Lauk Utama"
  | "Sayur & Pelengkap"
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
  "Nasi",
  "Lauk Utama",
  "Sayur & Pelengkap",
  "Minuman",
];

export const CUSTOMER_MENU_ITEMS: CustomerMenuItem[] = [];

export interface ApiMenuCategoryFallback {
  id: "nasi" | "lauk" | "sayur" | "minuman";
  name: string;
  icon: string;
  sortOrder: number;
}

export interface ApiMenuItemFallback {
  id: string;
  name: string;
  price: number;
  categoryId: ApiMenuCategoryFallback["id"];
  category: ApiMenuCategoryFallback;
  description: string;
  image: string | null;
  badge: string | null;
  badgeTone: "halal" | "spicy" | "favorite" | null;
  station: "wok" | "dimsum" | "minuman";
  isAvailable: boolean;
  stock: number;
}

const PADANG_FALLBACK_CATEGORIES: Record<
  ApiMenuCategoryFallback["id"],
  ApiMenuCategoryFallback
> = {
  nasi: { id: "nasi", name: "Nasi", icon: "rice_bowl", sortOrder: 1 },
  lauk: { id: "lauk", name: "Lauk Utama", icon: "skillet", sortOrder: 2 },
  sayur: { id: "sayur", name: "Sayur & Pelengkap", icon: "eco", sortOrder: 3 },
  minuman: { id: "minuman", name: "Minuman", icon: "local_cafe", sortOrder: 4 },
};

export const DEFAULT_PADANG_MENU_ITEMS: ApiMenuItemFallback[] = [
  // 1. Nasi
  {
    id: "menu-nasi-putih",
    name: "Nasi Putih Hangat",
    price: 6000,
    categoryId: "nasi",
    category: PADANG_FALLBACK_CATEGORIES.nasi,
    description:
      "Nasi beras pera pulen khas rumah makan Padang, disajikan hangat untuk menemani aneka kuah gulai.",
    image: null,
    badge: "Halal",
    badgeTone: "halal",
    station: "dimsum",
    isAvailable: true,
    stock: 50,
  },
  {
    id: "menu-nasi-setengah",
    name: "Nasi Setengah Porsi",
    price: 4000,
    categoryId: "nasi",
    category: PADANG_FALLBACK_CATEGORIES.nasi,
    description:
      "Porsi nasi putih hangat lebih ringkas, pas untuk paduan beberapa lauk prasmanan pilihan Anda.",
    image: null,
    badge: "Halal",
    badgeTone: "halal",
    station: "dimsum",
    isAvailable: true,
    stock: 30,
  },
  // 2. Lauk Utama
  {
    id: "menu-rendang",
    name: "Rendang Daging Sapi",
    price: 22000,
    categoryId: "lauk",
    category: PADANG_FALLBACK_CATEGORIES.lauk,
    description:
      "Potongan daging sapi empuk dimasak perlahan berjam-jam dengan santan kental dan rempah Minang autentik.",
    image: null,
    badge: "Favorit",
    badgeTone: "favorite",
    station: "wok",
    isAvailable: true,
    stock: 25,
  },
  {
    id: "menu-ayam-pop",
    name: "Ayam Pop Khas Minang",
    price: 18000,
    categoryId: "lauk",
    category: PADANG_FALLBACK_CATEGORIES.lauk,
    description:
      "Ayam kampung ungkep air kelapa gurih lembut digoreng singkat, lengkap dengan cocolan sambal merah segar.",
    image: null,
    badge: "Favorit",
    badgeTone: "favorite",
    station: "wok",
    isAvailable: true,
    stock: 25,
  },
  {
    id: "menu-ayam-bakar",
    name: "Ayam Bakar Bumbu Padang",
    price: 18000,
    categoryId: "lauk",
    category: PADANG_FALLBACK_CATEGORIES.lauk,
    description:
      "Ayam berbumbu santan rempah meresap hingga ke tulang, dibakar harum dengan aroma smokey menggoda.",
    image: null,
    badge: "Favorit",
    badgeTone: "favorite",
    station: "wok",
    isAvailable: true,
    stock: 20,
  },
  {
    id: "menu-ayam-gulai",
    name: "Ayam Gulai Santan",
    price: 17000,
    categoryId: "lauk",
    category: PADANG_FALLBACK_CATEGORIES.lauk,
    description:
      "Potongan ayam empuk berkuah gulai kuning santan kental dengan harum serai, daun kunyit, dan kapulaga.",
    image: null,
    badge: "Halal",
    badgeTone: "halal",
    station: "wok",
    isAvailable: true,
    stock: 20,
  },
  {
    id: "menu-ayam-goreng-balado",
    name: "Ayam Goreng Balado",
    price: 18000,
    categoryId: "lauk",
    category: PADANG_FALLBACK_CATEGORIES.lauk,
    description:
      "Ayam goreng renyah berbalut sambal balado cabai merah tumbuk kasar yang pedas gurih.",
    image: null,
    badge: "Pedas",
    badgeTone: "spicy",
    station: "wok",
    isAvailable: true,
    stock: 20,
  },
  {
    id: "menu-dendeng-balado",
    name: "Dendeng Balado Batokok",
    price: 23000,
    categoryId: "lauk",
    category: PADANG_FALLBACK_CATEGORIES.lauk,
    description:
      "Irisan daging sapi tipis yang ditokok empuk lalu digoreng garing dan disiram sambal balado merah harum.",
    image: null,
    badge: "Pedas",
    badgeTone: "spicy",
    station: "wok",
    isAvailable: true,
    stock: 18,
  },
  {
    id: "menu-gulai-tunjang",
    name: "Gulai Kikil / Tunjang",
    price: 22000,
    categoryId: "lauk",
    category: PADANG_FALLBACK_CATEGORIES.lauk,
    description:
      "Kikil tunjang sapi lembut kenyal berkuah gulai kental kaya rempah hangat, favorit pecinta masakan Minang.",
    image: null,
    badge: "Favorit",
    badgeTone: "favorite",
    station: "wok",
    isAvailable: true,
    stock: 15,
  },
  {
    id: "menu-ikan-kembung-balado",
    name: "Ikan Kembung Goreng Balado",
    price: 16000,
    categoryId: "lauk",
    category: PADANG_FALLBACK_CATEGORIES.lauk,
    description:
      "Ikan kembung segar digoreng kering gurih dengan siraman sambal balado cabai merah dan bawang merah.",
    image: null,
    badge: "Pedas",
    badgeTone: "spicy",
    station: "wok",
    isAvailable: true,
    stock: 18,
  },
  {
    id: "menu-ikan-tongkol-asam-padeh",
    name: "Ikan Tongkol Asam Padeh",
    price: 15000,
    categoryId: "lauk",
    category: PADANG_FALLBACK_CATEGORIES.lauk,
    description:
      "Ikan tongkol segar dimasak kuah merah tanpa santan bercita rasa asam segar dari asam kandis dan pedas hangat.",
    image: null,
    badge: "Pedas",
    badgeTone: "spicy",
    station: "wok",
    isAvailable: true,
    stock: 18,
  },
  {
    id: "menu-telur-dadar-padang",
    name: "Telur Dadar Padang Tebal",
    price: 10000,
    categoryId: "lauk",
    category: PADANG_FALLBACK_CATEGORIES.lauk,
    description:
      "Telur dadar khas Padang yang tebal, padat, dan wangi irisan daun bawang, daun kunyit, serta kelapa sangrai.",
    image: null,
    badge: "Favorit",
    badgeTone: "favorite",
    station: "wok",
    isAvailable: true,
    stock: 30,
  },
  {
    id: "menu-telur-bulat-balado",
    name: "Telur Bulat Balado",
    price: 9000,
    categoryId: "lauk",
    category: PADANG_FALLBACK_CATEGORIES.lauk,
    description:
      "Telur rebus goreng berkulit keemasan berbalut tumisan sambal balado merah manis pedas.",
    image: null,
    badge: "Pedas",
    badgeTone: "spicy",
    station: "wok",
    isAvailable: true,
    stock: 25,
  },
  // 3. Sayur & Pelengkap
  {
    id: "menu-gulai-nangka",
    name: "Gulai Nangka (Cubadak)",
    price: 5000,
    categoryId: "sayur",
    category: PADANG_FALLBACK_CATEGORIES.sayur,
    description:
      "Sayur nangka muda empuk dengan kacang panjang dan kuah santan rempah gurih pelengkap wajib nasi Padang.",
    image: null,
    badge: "Halal",
    badgeTone: "halal",
    station: "dimsum",
    isAvailable: true,
    stock: 40,
  },
  {
    id: "menu-daun-singkong",
    name: "Daun Singkong Rebus",
    price: 4000,
    categoryId: "sayur",
    category: PADANG_FALLBACK_CATEGORIES.sayur,
    description:
      "Pucuk daun singkong muda direbus hijau segar, nikmat disiram kuah gulai dan sambal ijo.",
    image: null,
    badge: "Halal",
    badgeTone: "halal",
    station: "dimsum",
    isAvailable: true,
    stock: 40,
  },
  {
    id: "menu-perkedel-kentang",
    name: "Perkedel Kentang",
    price: 5000,
    categoryId: "sayur",
    category: PADANG_FALLBACK_CATEGORIES.sayur,
    description:
      "Perkedel kentang lembut beraroma bawang goreng dan seledri dengan lapisan telur renyah di luar.",
    image: null,
    badge: "Favorit",
    badgeTone: "favorite",
    station: "dimsum",
    isAvailable: true,
    stock: 35,
  },
  {
    id: "menu-tahu-tempe-goreng",
    name: "Tahu / Tempe Goreng",
    price: 4000,
    categoryId: "sayur",
    category: PADANG_FALLBACK_CATEGORIES.sayur,
    description:
      "Potongan tahu dan tempe berbumbu ketumbar kunyit digoreng hangat keemasan.",
    image: null,
    badge: "Halal",
    badgeTone: "halal",
    station: "dimsum",
    isAvailable: true,
    stock: 35,
  },
  {
    id: "menu-sambal-ijo",
    name: "Sambal Ijo Khas Padang",
    price: 3000,
    categoryId: "sayur",
    category: PADANG_FALLBACK_CATEGORIES.sayur,
    description:
      "Sambal lado mudo dari cabai hijau besar, tomat hijau, dan bawang merah ditumis lembut tidak langu.",
    image: null,
    badge: "Pedas",
    badgeTone: "spicy",
    station: "dimsum",
    isAvailable: true,
    stock: 50,
  },
  {
    id: "menu-sambal-merah",
    name: "Sambal Merah Balado",
    price: 3000,
    categoryId: "sayur",
    category: PADANG_FALLBACK_CATEGORIES.sayur,
    description:
      "Sambal cabai merah segar giling kasar bercita rasa pedas gurih untuk penambah selera makan.",
    image: null,
    badge: "Pedas",
    badgeTone: "spicy",
    station: "dimsum",
    isAvailable: true,
    stock: 50,
  },
  {
    id: "menu-kerupuk-kulit",
    name: "Kerupuk Kulit / Jangek",
    price: 6000,
    categoryId: "sayur",
    category: PADANG_FALLBACK_CATEGORIES.sayur,
    description:
      "Kerupuk kulit sapi renyah gurih khas Minang, makin nikmat disiram kuah gulai hangat.",
    image: null,
    badge: "Favorit",
    badgeTone: "favorite",
    station: "dimsum",
    isAvailable: true,
    stock: 30,
  },
  // 4. Minuman
  {
    id: "menu-es-teh-manis",
    name: "Es Teh Manis",
    price: 5000,
    categoryId: "minuman",
    category: PADANG_FALLBACK_CATEGORIES.minuman,
    description:
      "Seduhan teh melati wangi dengan gula pasir murni dan es batu dingin menyegarkan.",
    image: null,
    badge: "Halal",
    badgeTone: "halal",
    station: "minuman",
    isAvailable: true,
    stock: 50,
  },
  {
    id: "menu-teh-tawar-hangat",
    name: "Teh Tawar Hangat",
    price: 3000,
    categoryId: "minuman",
    category: PADANG_FALLBACK_CATEGORIES.minuman,
    description:
      "Teh tawar hangat khas rumah makan Padang untuk menetralkan rasa gurih santan dan rempah.",
    image: null,
    badge: "Halal",
    badgeTone: "halal",
    station: "minuman",
    isAvailable: true,
    stock: 50,
  },
  {
    id: "menu-es-jeruk-peras",
    name: "Es Jeruk Peras",
    price: 8000,
    categoryId: "minuman",
    category: PADANG_FALLBACK_CATEGORIES.minuman,
    description:
      "Perasan jeruk manis segar alami disajikan dingin dengan keseimbangan rasa manis dan asam menyegarkan.",
    image: null,
    badge: "Favorit",
    badgeTone: "favorite",
    station: "minuman",
    isAvailable: true,
    stock: 30,
  },
  {
    id: "menu-teh-talua",
    name: "Teh Talua Khas Padang",
    price: 14000,
    categoryId: "minuman",
    category: PADANG_FALLBACK_CATEGORIES.minuman,
    description:
      "Minuman tradisional Minang dari kocokan kuning telur, susu, teh panas pekat, dan perasan jeruk nipis harum.",
    image: null,
    badge: "Favorit",
    badgeTone: "favorite",
    station: "minuman",
    isAvailable: true,
    stock: 20,
  },
  {
    id: "menu-es-timun-serut",
    name: "Es Timun Serut",
    price: 9000,
    categoryId: "minuman",
    category: PADANG_FALLBACK_CATEGORIES.minuman,
    description:
      "Serutan timun segar dengan perasan jeruk nipis, biji selasih, dan sirup manis ringan yang menyejukkan.",
    image: null,
    badge: "Halal",
    badgeTone: "halal",
    station: "minuman",
    isAvailable: true,
    stock: 25,
  },
  {
    id: "menu-air-mineral",
    name: "Air Mineral",
    price: 4000,
    categoryId: "minuman",
    category: PADANG_FALLBACK_CATEGORIES.minuman,
    description:
      "Air mineral botol dingin atau suhu ruang untuk menemani santapan prasmanan Anda.",
    image: null,
    badge: "Halal",
    badgeTone: "halal",
    station: "minuman",
    isAvailable: true,
    stock: 40,
  },
];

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
  { id: "wok", label: "Lauk & Gulai", icon: "skillet" },
  { id: "dimsum", label: "Nasi & Prasmanan", icon: "rice_bowl" },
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

export type AdminMenuCategory = "all" | "nasi" | "lauk" | "sayur" | "minuman";
export type AdminKitchenStation = "wok" | "dimsum" | "minuman";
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
  station: AdminKitchenStation;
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
  { id: "nasi", label: "Nasi" },
  { id: "lauk", label: "Lauk Utama" },
  { id: "sayur", label: "Sayur & Pelengkap" },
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
  createdAt?: string;
}

export const FINANCE_TRANSACTIONS: FinanceTransaction[] = [];
