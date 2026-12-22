import type { InputHTMLAttributes, Ref } from "react";
import { cx } from "../lib/cx.ts";
import { inputClass } from "./FormField.tsx";

/** A styled text input: `inputClass` from FormField, plus whatever a field passes through. */
export function Input({
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { ref?: Ref<HTMLInputElement> }) {
  return <input className={cx(inputClass, className)} {...props} />;
}
