import type { Ref, TextareaHTMLAttributes } from "react";
import { cx } from "../lib/cx.ts";

export const textareaClass =
  "w-full rounded-md border border-border-strong bg-surface px-3 py-2 aria-[invalid=true]:border-bad";

const sizes = { md: "h-20", lg: "h-24", xl: "h-40", editor: "h-96" };

/**
 * A styled textarea. `size` is `"md"` (a note), `"lg"` (a longer answer), `"xl"` (a read-only text) or `"editor"` (a full editor); the height comes from
 * `size`, never a stacked class on `className`.
 */
export function Textarea({
  size = "md",
  className,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & {
  ref?: Ref<HTMLTextAreaElement>;
  size?: keyof typeof sizes;
}) {
  return <textarea className={cx(textareaClass, sizes[size], className)} {...props} />;
}
