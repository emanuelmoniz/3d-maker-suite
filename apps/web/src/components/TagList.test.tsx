import type { Tag } from "@3d-maker-suite/core";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { TagChip, tagColors } from "./TagList.tsx";

const tag = (color: string): Tag => ({
  id: "t1",
  name: "Gift",
  color,
  entityTypes: ["project"],
  createdAt: "",
  updatedAt: "",
});

test("the pill takes the tag's own color: background, and the readable text on it", () => {
  expect(tagColors("#3b82f6")).toEqual({ backgroundColor: "#3b82f6", color: "#000000" });
  expect(tagColors("#7c3aed")).toEqual({ backgroundColor: "#7c3aed", color: "#ffffff" });
});

test("the chip is a filled pill holding nothing but the name", () => {
  const html = renderToStaticMarkup(<TagChip tag={tag("#3b82f6")} />);
  expect(html).toContain("background-color:#3b82f6");
  expect(html).toContain("color:#000000");
  expect(html.replace(/<[^>]+>/g, "")).toBe("Gift"); // no bullet, no other text
  expect(html).toContain("rounded-full");
  expect(html).toContain("border-border");
});
