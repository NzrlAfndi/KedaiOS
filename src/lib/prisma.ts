import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

// Interactive transaction (`prisma.$transaction(async (tx) => ...)`) tidak
// kompatibel dengan Transaction Pooler Supabase (port 6543 / pgbouncer),
// gejalanya: "Transaction API error: Transaction not found".
// Karena itu runtime memakai DIRECT_URL (Session Pooler port 5432) yang
// mendukung transaksi interaktif. Fallback ke DATABASE_URL bila tidak diisi.
const runtimeUrl =
  process.env.DIRECT_URL?.trim() || process.env.DATABASE_URL;

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    ...(runtimeUrl ? { datasourceUrl: runtimeUrl } : {}),
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

export default prisma;
