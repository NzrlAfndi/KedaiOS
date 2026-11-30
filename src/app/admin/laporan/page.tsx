import type { Metadata } from "next";
import { AdminFinanceView } from "@/components/screens/admin-finance-view";
import { StaffGuard } from "@/components/staff-guard";

export const metadata: Metadata = {
  title: "Admin — Laporan Keuangan",
};

export default function AdminLaporanPage() {
  return (
    <StaffGuard allowedRoles={["admin"]}>
      <AdminFinanceView />
    </StaffGuard>
  );
}
