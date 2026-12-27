import type { Tag, TaggableType, Tagging, TagInput } from "@3d-maker-suite/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createElement, useState } from "react";
import { useTranslation } from "react-i18next";
import type { Column } from "../components/DataTable.tsx";
import { TagCell } from "../components/TagList.tsx";
import { api } from "./api.ts";
import { usePreferences } from "./preferences.ts";

/** The install-wide tags switch. Off only hides tags: no requests, no columns, no pickers. */
export const useTagsEnabled = () => usePreferences().data?.values.tagsEnabled ?? true;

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

/** The list column (and its filter) for a taggable type: zero columns when tags are off. */
export function useTagColumn<T extends { id: string }>(type: TaggableType): Column<T>[] {
  const t = useTranslation().t;
  const tagsOf = useTagsOf(type);
  const tags = useTags().data ?? [];
  if (!useTagsEnabled()) return [];
  return [
    {
      id: "tags",
      header: t("tags:column"),
      cell: (row) => createElement(TagCell, { tags: tagsOf(row.id) }),
      filter: "tagId",
      filterOptions: tags.map((x) => ({ value: x.id, label: x.name })),
      // Step 5f: the column asks for no width of its own; its tags never break the line.
      fit: true,
    },
  ];
}

/** Current tag ids of one row (edit forms). `undefined` until loaded. */
export function useTagIds(type: TaggableType, entityId: string | undefined) {
  const { data } = useTaggings(type);
  return data && (entityId ? data.filter((g) => g.entityId === entityId).map((g) => g.tagId) : []);
}

/**
 * Form state for a TagPicker. `persist(id)` saves the picked tags once the row itself is saved
 * (nothing is sent if the picker was never touched).
 */
export function useTagEditor(type: TaggableType, entityId?: string) {
  const saved = useTagIds(type, entityId);
  const [picked, setPicked] = useState<string[] | null>(null);
  const set = useSetTags(type);
  return {
    value: picked ?? saved ?? [],
    onChange: setPicked,
    dirty: picked !== null && JSON.stringify(picked) !== JSON.stringify(saved ?? []),
    persist: async (id: string) => {
      if (picked) await set.mutateAsync({ id, tagIds: picked });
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

/** Replaces the tags of one row. Call it after the row itself is saved. */
export const useSetTags = (type: TaggableType) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { id: string; tagIds: string[] }) =>
      api("PUT", `/api/tags/taggings/${type}/${v.id}`, { tagIds: v.tagIds }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["tags"] }),
  });
};
