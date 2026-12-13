import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  className,
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon?: LucideIcon;
  className?: string;
}) {
  return (
    <div className={cn("surface p-4 sm:p-5", className)}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-[0.8rem] font-medium text-muted-foreground">{label}</p>
        {Icon ? <Icon className="size-4 text-sage" aria-hidden="true" /> : null}
      </div>
      <p className="mt-2 font-heading text-[1.65rem] leading-none font-semibold text-foreground tabular-nums">{value}</p>
      {hint ? <p className="mt-1.5 text-[0.78rem] text-muted-foreground">{hint}</p> : null}
    </div>
  );
}
