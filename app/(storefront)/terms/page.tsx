import type { Metadata } from "next";
import { PolicyPage } from "@/components/site/policy-page";

export const metadata: Metadata = { title: "Terms of Service" };

export default function TermsPage() {
  return <PolicyPage slug="terms" />;
}
