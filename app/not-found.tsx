import { Button } from "@/components/ui";
import { ArrowRight, Home, Search, ShoppingBag } from "lucide-react";
import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-[80vh] items-center justify-center px-4 py-16">
      <div className="relative w-full max-w-xl overflow-hidden rounded-brand border border-border bg-card p-7 text-center shadow-soft sm:p-10">
        <div className="relative">
          <p className="font-display text-8xl font-medium leading-none tracking-tight text-link sm:text-9xl">404</p>
          <h1 className="mt-3 font-display text-3xl font-medium tracking-tight text-fg sm:text-4xl">Oops — this page wandered off.</h1>
          <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-muted">
            The page you’re looking for doesn’t exist or may have moved. Let’s get you back to something comfy.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
            <Button asChild variant="plum" size="lg"><Link href="/"><Home className="h-4 w-4" /> Back to home</Link></Button>
            <Button asChild variant="outline" size="lg"><Link href="/shop"><ShoppingBag className="h-4 w-4" /> Shop all styles</Link></Button>
          </div>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 border-t border-border pt-5 text-xs font-semibold text-muted">
            <Link href="/track-order" className="inline-flex items-center gap-1 hover:text-link"><Search className="h-3.5 w-3.5" /> Track an order</Link>
            <Link href="/collections" className="inline-flex items-center gap-1 hover:text-link">Browse collections <ArrowRight className="h-3.5 w-3.5" /></Link>
            <Link href="/contact" className="inline-flex items-center gap-1 hover:text-link">Contact support <ArrowRight className="h-3.5 w-3.5" /></Link>
          </div>
        </div>
      </div>
    </div>
  );
}
