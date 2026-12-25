import { cn } from "@/lib/utils";
import { Check } from "lucide-react";

const STEPS = ["Bag", "Details", "Payment", "Done"] as const;

export function CheckoutProgress({ current }: { current: 0 | 1 | 2 | 3 }) {
  return (
    <nav aria-label="Checkout progress" className="mb-6">
      <ol className="flex items-center gap-1.5 sm:gap-3">
        {STEPS.map((label, index) => {
          const done = index < current;
          const active = index === current;
          const last = index === STEPS.length - 1;
          return (
            <li key={label} className={cn("flex items-center gap-1.5 sm:gap-3", !last && "flex-1")}>
              <span className="flex items-center gap-1.5 sm:gap-2">
                <span
                  className={cn(
                    "flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 text-[11px] font-extrabold transition",
                    done && "border-plum bg-plum text-cream",
                    active && "border-plum bg-plum/10 text-plum",
                    !done && !active && "border-border bg-card text-muted",
                  )}
                >
                  {done ? <Check className="h-3.5 w-3.5" /> : index + 1}
                </span>
                <span
                  className={cn(
                    "text-[11px] font-bold uppercase tracking-wide sm:text-xs",
                    active ? "text-fg" : "text-muted",
                  )}
                >
                  {label}
                </span>
              </span>
              {!last ? (
                <span
                  className={cn(
                    "h-0.5 flex-1 rounded-full transition",
                    done ? "bg-plum" : "bg-border",
                  )}
                />
              ) : null}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
