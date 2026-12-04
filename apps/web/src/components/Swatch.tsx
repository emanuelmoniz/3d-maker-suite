import { cx } from "../lib/cx.ts";

/**
 * A filament color. Decorative: the text beside it says what it is. The mid-gray edge keeps white
 * and black visible on both themes. `lg` is the square of a print setup's slots (6.4.0 Step 23b).
 */
export function Swatch({ hex, size = "sm" }: { hex?: string | null; size?: "sm" | "lg" }) {
  return (
    <span
      aria-hidden="true"
      className={cx(
        "inline-block shrink-0 border border-muted",
        size === "lg" ? "size-6 rounded-md" : "size-4 rounded-full",
      )}
      style={{ backgroundColor: hex ?? "transparent" }}
    />
  );
}
