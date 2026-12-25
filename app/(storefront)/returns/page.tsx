import type { Metadata } from "next";
import { PolicyPage } from "@/components/site/policy-page";

export const metadata: Metadata = { title: "Returns & Exchanges" };

export default function ReturnsPage() {
  return <PolicyPage slug="returns" />;
}
