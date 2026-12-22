import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { withBreaks } from "./breaks.tsx";

test("withBreaks adds a break chance after each underscore, and no text", () => {
  expect(renderToStaticMarkup(withBreaks("a_b_c"))).toBe("a_<wbr/>b_<wbr/>c");
  expect(renderToStaticMarkup(withBreaks("abc"))).toBe("abc");
  expect(renderToStaticMarkup(withBreaks("_x"))).toBe("_<wbr/>x");
  expect(renderToStaticMarkup(withBreaks(""))).toBe("");
});
