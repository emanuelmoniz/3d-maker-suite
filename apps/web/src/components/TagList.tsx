import type { Tag } from "@3d-maker-suite/core";
import { textOn } from "@3d-maker-suite/core";
import { useTagsEnabled } from "../lib/tags.ts";

/** The pill's colors: the tag's own background, and the readable text on it (`textOn`). */
export function tagColors(hex: string): { backgroundColor: string; color: string } {
  return { backgroundColor: hex, color: textOn(hex) };
}

export function TagChip({ tag }: { tag: Tag }) {
  return (
    <span
      className="inline-flex max-w-full whitespace-nowrap rounded-full border border-border px-2 py-0.5 text-xs"
      style={tagColors(tag.color)}
    >
      <span className="truncate">{tag.name}</span>
    </span>
  );
}

export function TagList({ tags }: { tags: Tag[] }) {
  if (!useTagsEnabled()) return null;
  return (
    <span className="flex flex-wrap gap-1">
      {tags.map((t) => (
        <TagChip key={t.id} tag={t} />
      ))}
    </span>
  );
}
