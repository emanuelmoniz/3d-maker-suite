import type {
  Tag,
  TaggableType,
  Tagging,
  TagInput,
  TagPatch,
  TagUsage,
} from "@3d-maker-suite/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createElement, useState } from "react";
import { useTranslation } from "react-i18next";
import type { Column } from "../components/DataTable.tsx";
import { TagCell } from "../components/TagList.tsx";
import { api } from "./api.ts";
import { usePreferences } from "./preferences.ts";

/** The install-wide tags switch. Off only hides tags: no requests, no columns, no pickers. */
export const useTagsEnabled = () => usePreferences().data?.values.tagsEnabled ?? true;

/** The eight taggable types, each with its label key and its count key (6.9.0 Step 5h). */
export const TAG_TYPES = {
  project: { types: "tags:types.project", count: "tags:count.project" },
  print: { types: "tags:types.print", count: "tags:count.print" },
  spool: { types: "tags:types.spool", count: "tags:count.spool" },
  printer: { types: "tags:types.printer", count: "tags:count.printer" },
  accessory: { types: "tags:types.accessory", count: "tags:count.accessory" },
  quote: { types: "tags:types.quote", count: "tags:count.quote" },
  order: { types: "tags:types.order", count: "tags:count.order" },
  user: { types: "tags:types.user", count: "tags:count.user" },
} as const;

/** Tag requests wait for the preferences, so a slow load never fires one while tags are off. */
const useTagsLoaded = () => {
  const prefs = usePreferences().data;
  return !!prefs && prefs.values.tagsEnabled !== false;
};

export const useTags = () =>
  useQuery({
    queryKey: ["tags", "list"],
    queryFn: () => api<Tag[]>("GET", "/api/tags"),
    enabled: useTagsLoaded(),
  });

export const useTaggings = (type: TaggableType) =>
  useQuery({
    queryKey: ["tags", "taggings", type],
    queryFn: () => api<Tagging[]>("GET", `/api/tags/taggings?entityType=${type}`),
    enabled: useTagsLoaded(),
  });

/** `tagsOf(entityId)` -> its tags, for list columns. */
export function useTagsOf(type: TaggableType) {
  const tags = useTags().data ?? [];
  const taggings = useTaggings(type).data ?? [];
  return (entityId: string) =>
    taggings
      .filter((g) => g.entityId === entityId)
      .map((g) => tags.find((t) => t.id === g.tagId))
      .filter((t): t is Tag => !!t);
}

/** The tags allowed for one type (Step 5h): the list column's filter and an item's forms list them. */
export function useTagsFor(type: TaggableType) {
  const tags = useTags().data ?? [];
  return tags.filter((tag) => tag.entityTypes.includes(type));
}

/** The list column (and its filter) for a taggable type: zero columns when tags are off. */
export function useTagColumn<T extends { id: string }>(type: TaggableType): Column<T>[] {
  const t = useTranslation().t;
  const tagsOf = useTagsOf(type);
  const tags = useTagsFor(type);
  if (!useTagsEnabled()) return [];
  return [
    {
      id: "tags",
      header: t("tags:column"),
      cell: (row) => createElement(TagCell, { tags: tagsOf(row.id) }),
      filter: "tagId",
      filterOptions: tags.map((x) => ({ value: x.id, label: x.name })),
      // Client-mode lists filter by the row's tag ids (Step 5k); server mode filters by `tagId`.
      filterValue: (row) => tagsOf(row.id).map((tag) => tag.id),
      // Step 5f: the column asks for no width of its own; its tags never break the line.
      fit: true,
    },
  ];
}

/** How much each tag is used, per type (Step 5h, the Tags tab; `tags.manage` on the server). */
export const useTagUsage = () =>
  useQuery({
    queryKey: ["tags", "usage"],
    queryFn: () => api<TagUsage[]>("GET", "/api/tags/usage"),
    enabled: useTagsLoaded(),
  });

/** Current tag ids of one row (edit forms). `undefined` until loaded. */
export function useTagIds(type: TaggableType, entityId: string | undefined) {
  const { data } = useTaggings(type);
  return data && (entityId ? data.filter((g) => g.entityId === entityId).map((g) => g.tagId) : []);
}

/**
 * Form state for a TagPicker. `persist(id)` saves the picked tags once the row itself is saved
 * (nothing is sent if the picker was never touched); with `copy` it sends the tags on the screen
 * too, so a copy of a row gets them even when nobody touched them (a quote's Save as new).
 */
export function useTagEditor(type: TaggableType, entityId?: string) {
  const saved = useTagIds(type, entityId);
  const [picked, setPicked] = useState<string[] | null>(null);
  const set = useSetTags(type);
  return {
    value: picked ?? saved ?? [],
    onChange: setPicked,
    dirty: picked !== null && JSON.stringify(picked) !== JSON.stringify(saved ?? []),
    persist: async (id: string, copy = false) => {
      if (picked) await set.mutateAsync({ id, tagIds: picked });
      else if (copy) await set.mutateAsync({ id, tagIds: saved ?? [] });
    },
  };
}

export const useCreateTag = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: TagInput) => api<Tag>("POST", "/api/tags", v),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["tags"] }),
  });
};

/**
 * Changes a tag (Step 5h). `detach` takes the tag off the types the change removes, when the
 * server answers 409 `tag_in_use` because they are used.
 */
export const useSaveTag = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { id: string; patch: TagPatch; detach?: boolean }) =>
      api<Tag>("PATCH", `/api/tags/${v.id}${v.detach ? "?detach=true" : ""}`, v.patch),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["tags"] }),
  });
};

/** Deletes tags, one request each; the ids that failed stay, for the bulk bar to keep ticked. */
export const useDeleteTag = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (ids: string[]) => {
      const results = await Promise.allSettled(ids.map((id) => api("DELETE", `/api/tags/${id}`)));
      return ids.filter((_, i) => results[i]?.status === "rejected");
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["tags"] }),
  });
};

/** Replaces the tags of one row. Call it after the row itself is saved. */
export const useSetTags = (type: TaggableType) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { id: string; tagIds: string[] }) =>
      api("PUT", `/api/tags/taggings/${type}/${v.id}`, { tagIds: v.tagIds }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["tags"] }),
  });
};
