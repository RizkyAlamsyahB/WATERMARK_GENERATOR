import { Slot } from "@radix-ui/react-slot";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export function Button({ className, variant = "outline", asChild = false, type = "button", ...props }:
  ComponentProps<"button"> & { variant?: "primary" | "outline" | "ghost"; asChild?: boolean }) {
  const Component = asChild ? Slot : "button";
  return <Component data-slot="button" type={asChild ? undefined : type} className={cn("ui-button", `ui-button-${variant}`, className)} {...props} />;
}
