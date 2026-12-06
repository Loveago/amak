import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, type, ...props }, ref) => (
  <input
    ref={ref}
    type={type}
    className={cn(
      "flex h-9 w-full rounded-lg border border-[#d9e3da] bg-white px-3 py-1 text-sm text-[#12251e] transition-colors placeholder:text-[#8A909B] caret-[#14634d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14634d] disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#2b4539] dark:bg-[#172821] dark:text-[#f0f7f1] dark:placeholder:text-[#6B7280] dark:caret-[#50c49a] dark:focus-visible:ring-[#50c49a]",
      className
    )}
    {...props}
  />
));
Input.displayName = "Input";

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      "flex min-h-[70px] w-full rounded-lg border border-[#d9e3da] bg-white px-3 py-2 text-sm text-[#12251e] transition-colors placeholder:text-[#8A909B] caret-[#14634d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14634d] disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#2b4539] dark:bg-[#172821] dark:text-[#f0f7f1] dark:placeholder:text-[#6B7280] dark:caret-[#50c49a] dark:focus-visible:ring-[#50c49a]",
      className
    )}
    {...props}
  />
));
Textarea.displayName = "Textarea";

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, children, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      "flex h-9 w-full appearance-none rounded-lg border border-[#d9e3da] bg-white px-3 py-1 text-sm text-[#12251e] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14634d] disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#2b4539] dark:bg-[#172821] dark:text-[#f0f7f1] dark:focus-visible:ring-[#50c49a] [&>option]:bg-white [&>option]:text-[#12251e] dark:[&>option]:bg-[#172821] dark:[&>option]:text-[#f0f7f1]",
      className
    )}
    {...props}
  >
    {children}
  </select>
));
Select.displayName = "Select";

export const Label = React.forwardRef<
  HTMLLabelElement,
  React.LabelHTMLAttributes<HTMLLabelElement>
>(({ className, ...props }, ref) => (
  <label
    ref={ref}
    className={cn(
      "text-sm font-medium leading-none text-[#12251e] dark:text-[#f0f7f1]",
      className
    )}
    {...props}
  />
));
Label.displayName = "Label";
