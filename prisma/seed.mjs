import { PrismaClient } from "@prisma/client";
import { randomBytes, scryptSync } from "node:crypto";

const prisma = new PrismaClient();

function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

const USERS = [
  {
    username: "kasir",
    password: "kasir123",
    name: "Rina Setyowati",
    role: "kasir",
  },
  {
    username: "dapur",
    password: "dapur123",
    name: "Rama Wijaya",
    role: "dapur",
  },
  {
    username: "admin",
    password: "admin123",
    name: "Dimas Suryo, S.E.",
    role: "admin",
  },
];

const CATEGORIES = [
  { id: "nasi", name: "Nasi", icon: "rice_bowl", sortOrder: 1 },
  { id: "lauk", name: "Lauk Utama", icon: "skillet", sortOrder: 2 },
  { id: "sayur", name: "Sayur & Pelengkap", icon: "eco", sortOrder: 3 },
  { id: "minuman", name: "Minuman", icon: "local_cafe", sortOrder: 4 },
];

const TABLES = [
  {
    code: "M01",
    tableNum: "01",
    capacity: 2,
    capacityLabel: "2K",
    status: "available",
    guests: 0,
    subLabel: "Tersedia",
  },
  {
    code: "M02",
    tableNum: "02",
    capacity: 2,
    capacityLabel: "2K",
    status: "available",
    guests: 0,
    subLabel: "Tersedia",
  },
  {
    code: "M03",
    tableNum: "03",
    capacity: 4,
    capacityLabel: "4K",
    status: "available",
    guests: 0,
    subLabel: "Tersedia",
  },
  {
    code: "M04",
    tableNum: "04",
    capacity: 4,
    capacityLabel: "4K",
    status: "available",
    guests: 0,
    subLabel: "Tersedia",
  },
  {
    code: "M05",
    tableNum: "05",
    capacity: 4,
    capacityLabel: "4K",
    status: "available",
    guests: 0,
    subLabel: "Tersedia",
  },
  {
    code: "M06",
    tableNum: "06",
    capacity: 6,
    capacityLabel: "6K",
    status: "available",
    guests: 0,
    subLabel: "Tersedia",
  },
  {
    code: "M07",
    tableNum: "07",
    capacity: 6,
    capacityLabel: "6K",
    status: "available",
    guests: 0,
    subLabel: "Tersedia",
  },
  {
    code: "M08",
    tableNum: "08",
    capacity: 6,
    capacityLabel: "6K",
    status: "available",
    guests: 0,
    subLabel: "Tersedia",
  },
];

const MENU_ITEMS = [
  // 1. Nasi
  {
    id: "menu-nasi-putih",
    name: "Nasi Putih Hangat",
    price: 6000,
    categoryId: "nasi",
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

const ACTIVE_MENU_IDS = new Set(MENU_ITEMS.map((item) => item.id));
const LEGACY_CATEGORY_IDS = ["mie", "dimsum"];
const LEGACY_SEED_MENU_IDS = [
  "menu-mie-qiuqiu-spesial",
  "menu-kwetiau-siram-sapi",
  "menu-mie-kuah-pangsit",
  "menu-nasi-goreng-yangzhou",
  "menu-nasi-ayam-kungpao",
  "menu-nasi-capcay-seafood",
  "menu-siomay-ayam-udang",
  "menu-hakau-udang-kristal",
  "menu-pangsit-goreng-mayo",
  "menu-es-teh-tarik",
  "menu-es-jeruk-kunci",
  "menu-liang-teh-herbal",
];

async function main() {
  for (const category of CATEGORIES) {
    await prisma.category.upsert({
      where: { id: category.id },
      update: {
        name: category.name,
        icon: category.icon,
        sortOrder: category.sortOrder,
      },
      create: category,
    });
  }

  for (const table of TABLES) {
    await prisma.table.upsert({
      where: { code: table.code },
      update: {
        tableNum: table.tableNum,
        capacity: table.capacity,
        capacityLabel: table.capacityLabel,
      },
      create: table,
    });
  }

  for (const item of MENU_ITEMS) {
    await prisma.menuItem.upsert({
      where: { id: item.id },
      update: {
        name: item.name,
        price: item.price,
        categoryId: item.categoryId,
        description: item.description,
        badge: item.badge,
        badgeTone: item.badgeTone,
        station: item.station,
        stock: item.stock,
        isAvailable: item.isAvailable,
      },
      create: item,
    });
  }

  // Safely clean up old legacy menu items (e.g. mie/dimsum/previous seed) that have no order history
  await prisma.menuItem.deleteMany({
    where: {
      id: { notIn: Array.from(ACTIVE_MENU_IDS) },
      OR: [
        { categoryId: { in: LEGACY_CATEGORY_IDS } },
        { id: { in: LEGACY_SEED_MENU_IDS } },
      ],
      orderItems: { none: {} },
    },
  });

  // Safely remove legacy categories if no menu items still reference them
  for (const legacyCatId of LEGACY_CATEGORY_IDS) {
    const remaining = await prisma.menuItem.count({
      where: { categoryId: legacyCatId },
    });
    if (remaining === 0) {
      await prisma.category.deleteMany({ where: { id: legacyCatId } });
    }
  }

  for (const user of USERS) {
    const existing = await prisma.user.findUnique({
      where: { username: user.username },
    });

    if (existing) {
      // Keep the account but refresh name/role/password so seed stays authoritative.
      await prisma.user.update({
        where: { username: user.username },
        data: {
          name: user.name,
          role: user.role,
          password: hashPassword(user.password),
        },
      });
      continue;
    }

    await prisma.user.create({
      data: {
        username: user.username,
        password: hashPassword(user.password),
        name: user.name,
        role: user.role,
      },
    });
  }

  console.log(
    `Seed selesai: ${USERS.length} akun staf, ${CATEGORIES.length} kategori Padang, ${TABLES.length} meja, dan ${MENU_ITEMS.length} menu prasmanan siap digunakan.`
  );
}

main()
  .catch((error) => {
    console.error("Seed gagal:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
