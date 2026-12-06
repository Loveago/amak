import * as React from "react";
import { cn } from "@/lib/utils";

type Variant = "default" | "success" | "warning" | "danger" | "info" | "muted" | "brand";

const variants: Record<Variant, string> = {
  default:
    "bg-[#e8eee7] text-[#12251e] border-[#d9e3da] dark:bg-[#1d342a] dark:text-[#f0f7f1] dark:border-[#2b4539]",
  success:
    "bg-[#15803D]/10 text-[#15803D] border-[#15803D]/25 dark:text-[#22C55E] dark:bg-[#22C55E]/15 dark:border-[#22C55E]/30",
  warning:
    "bg-[#B45309]/10 text-[#B45309] border-[#B45309]/25 dark:text-[#F59E0B] dark:bg-[#F59E0B]/15 dark:border-[#F59E0B]/30",
  danger:
    "bg-[#DC2626]/10 text-[#DC2626] border-[#DC2626]/25 dark:text-[#EF4444] dark:bg-[#EF4444]/15 dark:border-[#EF4444]/30",
  info:
    "bg-[#14634d]/10 text-[#14634d] border-[#14634d]/25 dark:text-[#50c49a] dark:bg-[#50c49a]/15 dark:border-[#50c49a]/30",
  muted:
    "bg-[#e8eee7] text-[#496056] border-[#d9e3da] dark:bg-[#1d342a] dark:text-[#a5bdb0] dark:border-[#2b4539]",
  brand:
    "bg-[#14634d]/10 text-[#14634d] border-[#14634d]/25 dark:text-[#50c49a] dark:bg-[#50c49a]/15 dark:border-[#50c49a]/30",
};

export function Badge({
  className,
  variant = "default",
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & { variant?: Variant }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-semibold tracking-tight transition-colors",
        variants[variant],
        className
      )}
      {...props}
    />
  );
}
