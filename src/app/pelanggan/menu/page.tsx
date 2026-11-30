import type { Metadata } from "next";
import { CustomerMenuView } from "@/components/screens/customer-menu-view";

export const metadata: Metadata = {
  title: "Pelanggan — Menu & Pemesanan Meja",
};

export default function PelangganMenuPage() {
  return <CustomerMenuView />;
}
