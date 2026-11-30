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

  console.log("Seed selesai: akun staf & kategori siap digunakan.");
}

main()
  .catch((error) => {
    console.error("Seed gagal:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
