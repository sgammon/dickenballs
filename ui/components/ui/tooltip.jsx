import * as React from "react";
import { Tooltip as TooltipPrimitive } from "radix-ui";
import { cn } from "../../lib/utils.js";

export const TooltipProvider = TooltipPrimitive.Provider;

export function Tooltip({ label, children, ...props }) {
  return (
    <TooltipPrimitive.Root>
      <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content
          data-slot="tooltip-content"
          sideOffset={6}
          className={cn(
            "z-50 rounded-md bg-primary px-2.5 py-1.5 text-xs text-primary-foreground animate-in fade-in-0 motion-safe:zoom-in-95",
          )}
          {...props}
        >
          {label}
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  );
}
