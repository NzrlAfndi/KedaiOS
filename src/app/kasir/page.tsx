import type { Metadata } from "next";
import { CashierPosView } from "@/components/screens/cashier-pos-view";
import { StaffGuard } from "@/components/staff-guard";

export const metadata: Metadata = {
  title: "Kasir — Point of Sale (POS)",
};

export default function KasirPage() {
  return (
    <StaffGuard allowedRoles={["kasir"]}>
      <CashierPosView />
    </StaffGuard>
  );
}
