import type { Metadata } from "next";
import { AdminMenuStockView } from "@/components/screens/admin-menu-stock-view";
import { StaffGuard } from "@/components/staff-guard";

export const metadata: Metadata = {
  title: "Admin — Kelola Menu & Stok",
};

export default function AdminMenuPage() {
  return (
    <StaffGuard allowedRoles={["admin"]}>
      <AdminMenuStockView />
    </StaffGuard>
  );
}
