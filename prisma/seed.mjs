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
  { id: "mie", name: "Mie & Kwetiau", icon: "skillet", sortOrder: 1 },
  { id: "nasi", name: "Nasi Spesial", icon: "rice_bowl", sortOrder: 2 },
  { id: "dimsum", name: "Dimsum & Camilan", icon: "bakery_dining", sortOrder: 3 },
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
    capacity: 6,
    capacityLabel: "6K",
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
];

const MENU_ITEMS = [
  // Mie & Kwetiau
  {
    id: "menu-mie-qiuqiu-spesial",
    name: "Mie Goreng Qiu-Qiu Spesial",
    price: 34000,
    categoryId: "mie",
    description:
      "Mie telur kenyal dimasak wok api besar dengan ayam charsiu halal, udang, bakso ikan, dan sawi segar.",
    image: null,
    badge: "Favorit",
    badgeTone: "favorite",
    station: "wok",
    isAvailable: true,
    stock: 25,
  },
  {
    id: "menu-kwetiau-siram-sapi",
    name: "Kwetiau Siram Sapi Lada Hitam",
    price: 38000,
    categoryId: "mie",
    description:
      "Kwetiau beras lembut dengan siraman kuah kental irisan daging sapi empuk dan saus lada hitam hangat.",
    image: null,
    badge: "Pedas",
    badgeTone: "spicy",
    station: "wok",
    isAvailable: true,
    stock: 20,
  },
  {
    id: "menu-mie-kuah-pangsit",
    name: "Mie Kuah Pangsit Ayam Jamur",
    price: 30000,
    categoryId: "mie",
    description:
      "Mie kuah kaldu ayam gurih dengan pangsit rebus isi ayam udang, jamur shitake, dan taburan daun bawang.",
    image: null,
    badge: "Halal",
    badgeTone: "halal",
    station: "wok",
    isAvailable: true,
    stock: 18,
  },
  // Nasi Spesial
  {
    id: "menu-nasi-goreng-yangzhou",
    name: "Nasi Goreng Yangzhou Qiu-Qiu",
    price: 35000,
    categoryId: "nasi",
    description:
      "Nasi goreng wangi wok hei dengan telur orak-arik, udang kupas, ayam asap halal, dan kacang polong.",
    image: null,
    badge: "Favorit",
    badgeTone: "favorite",
    station: "wok",
    isAvailable: true,
    stock: 24,
  },
  {
    id: "menu-nasi-ayam-kungpao",
    name: "Nasi Ayam Kungpao Mete",
    price: 36000,
    categoryId: "nasi",
    description:
      "Nasi putih hangat dengan tumisan ayam fillet saus kungpao pedas gurih, cabai kering, dan kacang mete renyah.",
    image: null,
    badge: "Pedas",
    badgeTone: "spicy",
    station: "wok",
    isAvailable: true,
    stock: 15,
  },
  {
    id: "menu-nasi-capcay-seafood",
    name: "Nasi Capcay Seafood Kuah Kental",
    price: 37000,
    categoryId: "nasi",
    description:
      "Aneka sayuran segar dimasak cepat dengan udang, cumi, bakso ikan, dan kuah kaldu kental gurih.",
    image: null,
    badge: "Halal",
    badgeTone: "halal",
    station: "wok",
    isAvailable: true,
    stock: 16,
  },
  // Dimsum & Camilan
  {
    id: "menu-siomay-ayam-udang",
    name: "Siomay Ayam Udang (Isi 4)",
    price: 24000,
    categoryId: "dimsum",
    description:
      "Dimsum kukus lembut berisi campuran daging ayam dan udang segar dengan topping wortel dan saus chili oil.",
    image: null,
    badge: "Favorit",
    badgeTone: "favorite",
    station: "dimsum",
    isAvailable: true,
    stock: 30,
  },
  {
    id: "menu-hakau-udang-kristal",
    name: "Hakau Udang Kristal (Isi 4)",
    price: 28000,
    categoryId: "dimsum",
    description:
      "Kulit hakau transparan kenyal berisi udang utuh manis dan rebung halus, dikukus hangat saat dipesan.",
    image: null,
    badge: "Halal",
    badgeTone: "halal",
    station: "dimsum",
    isAvailable: true,
    stock: 20,
  },
  {
    id: "menu-pangsit-goreng-mayo",
    name: "Pangsit Goreng Udang Mayo",
    price: 22000,
    categoryId: "dimsum",
    description:
      "Pangsit goreng renyah isi udang cincang berbumbu, disajikan hangat dengan saus mayones wijen sangrai.",
    image: null,
    badge: "Halal",
    badgeTone: "halal",
    station: "dimsum",
    isAvailable: true,
    stock: 18,
  },
  // Minuman
  {
    id: "menu-es-teh-tarik",
    name: "Es Teh Tarik Qiu-Qiu",
    price: 16000,
    categoryId: "minuman",
    description:
      "Racikan teh hitam pekat dengan susu creamy yang ditarik hingga berbusa lembut, disajikan dingin menyegarkan.",
    image: null,
    badge: "Favorit",
    badgeTone: "favorite",
    station: "minuman",
    isAvailable: true,
    stock: 40,
  },
  {
    id: "menu-es-jeruk-kunci",
    name: "Es Jeruk Kunci Segar",
    price: 15000,
    categoryId: "minuman",
    description:
      "Perasan jeruk kunci asli dengan keseimbangan rasa asam-manis alami untuk menemani hidangan hangat.",
    image: null,
    badge: "Halal",
    badgeTone: "halal",
    station: "minuman",
    isAvailable: true,
    stock: 35,
  },
  {
    id: "menu-liang-teh-herbal",
    name: "Liang Teh Herbal Dingin",
    price: 14000,
    categoryId: "minuman",
    description:
      "Minuman seduhan herbal tradisional khas kedai yang menyejukkan tenggorokan dan tidak terlalu manis.",
    image: null,
    badge: "Halal",
    badgeTone: "halal",
    station: "minuman",
    isAvailable: true,
    stock: 30,
  },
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
    `Seed selesai: ${USERS.length} akun staf, ${CATEGORIES.length} kategori, ${TABLES.length} meja, dan ${MENU_ITEMS.length} menu siap digunakan.`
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
