import * as React from "react";
import { ToggleGroup as ToggleGroupPrimitive } from "radix-ui";
import { cn } from "../../lib/utils.js";

export function ToggleGroup({ className, ...props }) {
  return (
    <ToggleGroupPrimitive.Root
      data-slot="toggle-group"
      className={cn("flex gap-2", className)}
      {...props}
    />
  );
}

export const ToggleGroupItem = React.forwardRef(function ToggleGroupItem(
  { className, ...props },
  ref,
) {
  return (
    <ToggleGroupPrimitive.Item
      ref={ref}
      data-slot="toggle-group-item"
      className={cn(
        "hit-area relative inline-flex cursor-pointer items-center justify-center rounded-md border border-input bg-background text-sm transition-colors duration-150 ease-out hover:bg-secondary active:scale-[0.97] motion-safe:transition-[color,background-color,border-color,scale] disabled:pointer-events-none disabled:opacity-50 data-[state=on]:border-ring data-[state=on]:ring-1 data-[state=on]:ring-ring",
        className,
      )}
      {...props}
    />
  );
});
