import type { Metadata } from "next";
import { KitchenKdsView } from "@/components/screens/kitchen-kds-view";
import { StaffGuard } from "@/components/staff-guard";

export const metadata: Metadata = {
  title: "Dapur — Kitchen Display System (KDS)",
};

export default function DapurPage() {
  return (
    <StaffGuard allowedRoles={["dapur"]}>
      <KitchenKdsView />
    </StaffGuard>
  );
}
