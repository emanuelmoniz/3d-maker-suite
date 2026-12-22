import { Fragment, type ReactNode } from "react";

/**
 * `text` with a break chance (`<wbr>`) after each `_`, so a long file-style name wraps at its
 * parts, not mid-word. Adds no text: searching, copying and tests see the same string
 * (6.7.0 Steps 57 and 59).
 */
export function withBreaks(text: string): ReactNode[] {
  let at = 0;
  return text.split(/(?<=_)/).map((part) => {
    const start = at;
    at += part.length;
    return (
      <Fragment key={start}>
        {start > 0 && <wbr />}
        {part}
      </Fragment>
    );
  });
}
