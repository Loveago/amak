import * as React from "react";
import { cn } from "@/lib/utils";

type Variant =
  | "default"
  | "destructive"
  | "outline"
  | "secondary"
  | "ghost"
  | "link";
type Size = "default" | "sm" | "lg" | "icon";

const variants: Record<Variant, string> = {
  default:
    "bg-[#14634d] text-white hover:bg-[#104c3c] dark:bg-[#50c49a] dark:hover:bg-[#20785e] focus-visible:ring-[#14634d] dark:focus-visible:ring-[#50c49a]",
  destructive:
    "bg-[#DC2626] text-white hover:bg-[#B91C1C] dark:bg-[#EF4444] dark:hover:bg-[#DC2626] focus-visible:ring-[#DC2626] dark:focus-visible:ring-[#EF4444]",
  outline:
    "border border-[#d9e3da] bg-white text-[#12251e] hover:bg-[#e8eee7] dark:border-[#2b4539] dark:bg-[#172821] dark:text-[#f0f7f1] dark:hover:bg-[#1d342a] focus-visible:ring-[#14634d] dark:focus-visible:ring-[#50c49a]",
  secondary:
    "bg-[#e8eee7] text-[#12251e] hover:bg-[#d9e3da] dark:bg-[#1d342a] dark:text-[#f0f7f1] dark:hover:bg-[#2b4539] focus-visible:ring-[#14634d] dark:focus-visible:ring-[#50c49a]",
  ghost:
    "text-[#496056] hover:bg-[#e8eee7] hover:text-[#12251e] dark:text-[#a5bdb0] dark:hover:bg-[#1d342a] dark:hover:text-[#f0f7f1] focus-visible:ring-[#14634d] dark:focus-visible:ring-[#50c49a]",
  link: "text-[#14634d] underline-offset-4 hover:underline dark:text-[#50c49a]",
};

const sizes: Record<Size, string> = {
  default: "h-9 px-4 py-2 text-sm",
  sm: "h-8 px-3 text-xs",
  lg: "h-10 px-6 text-base",
  icon: "h-9 w-9",
};

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "default", size = "default", type, ...props }, ref) => (
    <button
      ref={ref}
      type={type ?? "button"}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-[#f4f7f2] dark:focus-visible:ring-offset-[#101c18] disabled:pointer-events-none disabled:opacity-50",
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    />
  )
);
Button.displayName = "Button";
