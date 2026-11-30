import type { Metadata } from "next";
import { OrderTrackingView } from "@/components/screens/order-tracking-view";

export const metadata: Metadata = {
  title: "Pelanggan — Status Antrean & Tracking Pesanan",
};

export default function PelangganAntreanPage() {
  return <OrderTrackingView />;
}
