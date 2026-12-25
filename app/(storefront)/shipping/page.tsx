import type { Metadata } from "next";
import { PolicyPage } from "@/components/site/policy-page";

export const metadata: Metadata = { title: "Shipping Policy" };

export default function ShippingPage() {
  return <PolicyPage slug="shipping" />;
}
