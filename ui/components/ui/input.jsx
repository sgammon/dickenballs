import * as React from "react";
import { cn } from "../../lib/utils.js";

export const fieldClasses =
  "w-full min-w-0 rounded-md border border-input bg-background px-3 text-sm text-foreground transition-colors duration-150 ease-out placeholder:text-muted-foreground focus-visible:-outline-offset-1 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:outline-destructive";

export const Input = React.forwardRef(function Input(
  { className, type, ...props },
  ref,
) {
  return (
    <input
      ref={ref}
      type={type}
      data-slot="input"
      className={cn(fieldClasses, "h-9", className)}
      {...props}
    />
  );
});

export const Textarea = React.forwardRef(function Textarea(
  { className, ...props },
  ref,
) {
  return (
    <textarea
      ref={ref}
      data-slot="textarea"
      className={cn(
        fieldClasses,
        // Grows with its text between three and twelve lines, so it needs no resize handle.
        "field-sizing-content max-h-[12lh] min-h-20 resize-none py-2",
        className,
      )}
      {...props}
    />
  );
});
