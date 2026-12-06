import * as React from "react";
import { Slot } from "radix-ui";
import { cn } from "../../lib/utils.js";
import { buttonVariants } from "../../lib/variants.mjs";

export const Button = React.forwardRef(function Button(
  { className, variant, size, asChild = false, ...props },
  ref,
) {
  const Comp = asChild ? Slot.Root : "button";
  return (
    <Comp
      ref={ref}
      data-slot="button"
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
});
